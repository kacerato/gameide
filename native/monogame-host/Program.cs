// GameIDE — host nativo de preview MonoGame.
//
// Uso:
//   gameide-monogame-host --project <pasta-do-projeto> [--config Debug|Release] [--watch] [--no-run]
//
// Protocolo (stdout, uma linha JSON por evento; mesmo formato de RuntimeEvent em src/core/types.ts):
//   {"type":"log","level":"info|log|warn|error","message":"...","file":"Game1.cs","line":12}
//   {"type":"error","message":"...","file":"Game1.cs","line":42,"stack":[{"id":0,"name":"Game1.Update","file":"Game1.cs","line":42}],"fatal":true}
//   {"type":"started"} / {"type":"stopped","reason":"..."}
// Eventos extras do host (não fazem parte de RuntimeEvent):
//   {"type":"build","phase":"start|done|failed","ms":1234}
//   {"type":"diagnostic","severity":"error|warning","code":"CS1002","message":"; expected","file":"Game1.cs","line":10,"col":5}
// Comandos (stdin, uma linha JSON por comando):
//   {"type":"stop"}  {"type":"restart"}  {"type":"rebuild"}
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace GameIde.MonoGameHost;

internal static partial class Program
{
    private static readonly object OutLock = new();
    private static string _projectDir = "";
    private static string _config = "Debug";
    private static Process? _game;
    private static readonly SemaphoreSlim Cycle = new(1, 1);
    private static readonly CancellationTokenSource Quit = new();

    private static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;
        var watch = false;
        var run = true;
        for (var i = 0; i < args.Length; i++)
        {
            switch (args[i])
            {
                case "--project": _projectDir = Path.GetFullPath(args[++i]); break;
                case "--config": _config = args[++i]; break;
                case "--watch": watch = true; break;
                case "--no-run": run = false; break;
            }
        }
        if (_projectDir == "" || !Directory.Exists(_projectDir))
        {
            Emit(new { type = "error", message = $"Pasta do projeto não encontrada: '{_projectDir}'. Use --project <pasta>.", fatal = true });
            return 2;
        }

        _ = Task.Run(ReadCommands);
        if (watch) StartWatcher();

        var ok = await BuildAndRun(run);
        if (!watch && !ok) return 1;
        try { await Task.Delay(Timeout.Infinite, Quit.Token); } catch (TaskCanceledException) { }
        return 0;
    }

    /* ------------------------------------------------------------ build */

    private static async Task<bool> BuildAndRun(bool run)
    {
        await Cycle.WaitAsync();
        try
        {
            StopGame("rebuild");
            var csproj = FindCsproj();
            if (csproj == null)
            {
                Emit(new { type = "error", message = "Nenhum .csproj DesktopGL na raiz do projeto.", fatal = true });
                return false;
            }
            var sw = Stopwatch.StartNew();
            Emit(new { type = "build", phase = "start" });
            var errors = 0;
            var code = await RunProcess("dotnet", new[] { "build", csproj, "-c", _config, "-nologo", "-v", "q", "-clp:NoSummary" }, _projectDir, line =>
            {
                var d = ParseDiagnostic(line);
                if (d != null) { if (d.Value.severity == "error") errors++; Emit(new { type = "diagnostic", d.Value.severity, d.Value.code, d.Value.message, d.Value.file, d.Value.line, d.Value.col }); }
                else if (!string.IsNullOrWhiteSpace(line) && !IsSdkNoise(line)) Emit(new { type = "log", level = "log", message = line.TrimEnd() });
            });
            if (code != 0)
            {
                Emit(new { type = "build", phase = "failed", ms = sw.ElapsedMilliseconds });
                Emit(new { type = "error", message = $"Build falhou ({errors} erro(s)). Veja os diagnósticos.", fatal = true });
                return false;
            }
            Emit(new { type = "build", phase = "done", ms = sw.ElapsedMilliseconds });
            if (!run) return true;

            var target = await GetTargetPath(csproj);
            if (target == null || !File.Exists(target))
            {
                Emit(new { type = "error", message = "Não foi possível localizar a DLL gerada (TargetPath).", fatal = true });
                return false;
            }
            StartGame(target);
            return true;
        }
        finally { Cycle.Release(); }
    }

    /// <summary>avisos do SDK que não interessam ao jogo (ex.: atualizações de workload)</summary>
    private static bool IsSdkNoise(string line) => line.Contains("dotnet workload list", StringComparison.Ordinal);

    private static string? FindCsproj()
    {
        var all = Directory.GetFiles(_projectDir, "*.csproj", SearchOption.TopDirectoryOnly);
        return all.FirstOrDefault(f => !Regex.IsMatch(Path.GetFileName(f), "android|ios", RegexOptions.IgnoreCase)) ?? all.FirstOrDefault();
    }

    private static async Task<string?> GetTargetPath(string csproj)
    {
        var sb = new StringBuilder();
        var code = await RunProcess("dotnet", new[] { "msbuild", csproj, "-nologo", "-getProperty:TargetPath", $"-p:Configuration={_config}" }, _projectDir, l => sb.AppendLine(l));
        return code == 0 ? sb.ToString().Trim().Split('\n').LastOrDefault()?.Trim() : null;
    }

    // C:\proj\Game1.cs(10,5): error CS1002: ; expected [C:\proj\MeuJogo.csproj]
    [GeneratedRegex(@"^\s*(?<file>.+?)\((?<line>\d+),(?<col>\d+)\):\s*(?<sev>error|warning)\s+(?<code>\w+):\s*(?<msg>.*?)(?:\s+\[[^\]]+\])?$")]
    private static partial Regex DiagRe();

    private static (string severity, string code, string message, string file, int line, int col)? ParseDiagnostic(string line)
    {
        var m = DiagRe().Match(line);
        if (!m.Success) return null;
        return (m.Groups["sev"].Value, m.Groups["code"].Value, m.Groups["msg"].Value, Rel(m.Groups["file"].Value), int.Parse(m.Groups["line"].Value), int.Parse(m.Groups["col"].Value));
    }

    private static string Rel(string path)
    {
        try
        {
            var full = Path.GetFullPath(path);
            return full.StartsWith(_projectDir, StringComparison.OrdinalIgnoreCase) ? Path.GetRelativePath(_projectDir, full).Replace('\\', '/') : path;
        }
        catch { return path; }
    }

    /* ------------------------------------------------------------- game */

    private static void StartGame(string dll)
    {
        var psi = new ProcessStartInfo("dotnet") { WorkingDirectory = Path.GetDirectoryName(dll)!, RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = false, UseShellExecute = false };
        psi.ArgumentList.Add(dll);
        psi.Environment["GAMEIDE_HOST"] = "1";
        var p = new Process { StartInfo = psi, EnableRaisingEvents = true };
        var errBuf = new List<string>();
        p.OutputDataReceived += (_, e) => { if (e.Data != null) Emit(new { type = "log", level = "log", message = e.Data }); };
        p.ErrorDataReceived += (_, e) => { if (e.Data != null) lock (errBuf) errBuf.Add(e.Data); };
        p.Exited += (_, _) =>
        {
            List<string> err;
            lock (errBuf) err = errBuf.ToList();
            var crash = ParseException(err);
            if (crash != null) Emit(crash);
            else foreach (var l in err) Emit(new { type = "log", level = "error", message = l });
            if (ReferenceEquals(_game, p)) { _game = null; Emit(new { type = "stopped", reason = $"processo terminou (código {p.ExitCode})" }); }
        };
        p.Start();
        p.BeginOutputReadLine();
        p.BeginErrorReadLine();
        _game = p;
        Emit(new { type = "started" });
    }

    private static void StopGame(string reason)
    {
        var p = _game;
        _game = null;
        if (p == null || p.HasExited) return;
        try { p.Kill(entireProcessTree: true); p.WaitForExit(3000); } catch { /* já terminou */ }
        Emit(new { type = "stopped", reason });
    }

    //    at MeuJogo.Game1.Update(GameTime gameTime) in C:\proj\Game1.cs:line 42
    [GeneratedRegex(@"^\s*at (?<name>.+?)(?: in (?<file>.+):line (?<line>\d+))?\s*$")]
    private static partial Regex FrameRe();

    /// <summary>"Unhandled exception. System.X: msg" + frames -> evento error</summary>
    private static object? ParseException(List<string> lines)
    {
        var i = lines.FindIndex(l => l.StartsWith("Unhandled exception.", StringComparison.Ordinal));
        if (i < 0) return null;
        var message = lines[i]["Unhandled exception.".Length..].Trim();
        var stack = new List<object>();
        string? file = null; int? line = null;
        foreach (var l in lines.Skip(i + 1))
        {
            var m = FrameRe().Match(l);
            if (!m.Success) { if (stack.Count == 0) message += "\n" + l.Trim(); continue; }
            var f = m.Groups["file"].Success ? Rel(m.Groups["file"].Value) : "";
            var ln = m.Groups["line"].Success ? int.Parse(m.Groups["line"].Value) : 0;
            // primeiro frame dentro do projeto do usuário
            if (file == null && f != "" && !f.Contains(':') && !f.StartsWith('/')) { file = f; line = ln; }
            stack.Add(new { id = stack.Count, name = m.Groups["name"].Value, file = f, line = ln });
        }
        return new { type = "error", message, file, line, stack, fatal = true };
    }

    /* ---------------------------------------------------------- commands */

    private static async Task ReadCommands()
    {
        var stdin = Console.In;
        string? line;
        while ((line = await stdin.ReadLineAsync()) != null)
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            try
            {
                using var doc = JsonDocument.Parse(line);
                switch (doc.RootElement.GetProperty("type").GetString())
                {
                    case "stop": StopGame("parado pela IDE"); Quit.Cancel(); return;
                    case "restart": case "rebuild": _ = BuildAndRun(true); break;
                    default: Emit(new { type = "log", level = "warn", message = $"comando não suportado pelo host nativo: {line}" }); break;
                }
            }
            catch (Exception e) { Emit(new { type = "log", level = "warn", message = "comando inválido: " + e.Message }); }
        }
        // stdin fechado = IDE encerrou
        StopGame("IDE desconectada");
        Quit.Cancel();
    }

    private static void StartWatcher()
    {
        var w = new FileSystemWatcher(_projectDir) { IncludeSubdirectories = true, EnableRaisingEvents = true, NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName };
        var debounce = new Timer(_ => { Emit(new { type = "log", level = "info", message = "Arquivos alterados: recompilando…" }); _ = BuildAndRun(true); });
        void Changed(object _, FileSystemEventArgs e)
        {
            var rel = Rel(e.FullPath);
            if (rel.StartsWith("bin/") || rel.StartsWith("obj/")) return;
            if (!rel.EndsWith(".cs") && !rel.EndsWith(".mgcb") && !rel.StartsWith("Content/")) return;
            debounce.Change(400, Timeout.Infinite);
        }
        w.Changed += Changed; w.Created += Changed; w.Renamed += Changed; w.Deleted += Changed;
    }

    /* ------------------------------------------------------------ utils */

    private static async Task<int> RunProcess(string exe, string[] args, string cwd, Action<string> onLine)
    {
        var psi = new ProcessStartInfo(exe) { WorkingDirectory = cwd, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var a in args) psi.ArgumentList.Add(a);
        psi.Environment["DOTNET_CLI_TELEMETRY_OPTOUT"] = "1";
        psi.Environment["DOTNET_NOLOGO"] = "1";
        using var p = new Process { StartInfo = psi };
        p.OutputDataReceived += (_, e) => { if (e.Data != null) onLine(e.Data); };
        p.ErrorDataReceived += (_, e) => { if (e.Data != null) onLine(e.Data); };
        try { p.Start(); }
        catch (Exception e)
        {
            Emit(new { type = "error", message = $"Não foi possível executar '{exe}': {e.Message}. Instale o .NET SDK 8.", fatal = true });
            return -1;
        }
        p.BeginOutputReadLine();
        p.BeginErrorReadLine();
        await p.WaitForExitAsync();
        return p.ExitCode;
    }

    private static readonly JsonSerializerOptions Json = new()
    {
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private static void Emit(object ev)
    {
        var s = JsonSerializer.Serialize(ev, Json);
        lock (OutLock) { Console.Out.WriteLine(s); Console.Out.Flush(); }
    }
}
