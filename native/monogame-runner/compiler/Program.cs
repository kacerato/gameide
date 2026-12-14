// Compilador C# da GameIDE (Roslyn em WebAssembly). A IDE chama Compiler.Compile(json) via [JSExport].
using System.Collections.Immutable;
using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Emit;

Console.WriteLine("GameIDE C#: compilador pronto");

public record SourceFile(string Path, string Text);
public record CompileRequest(string AssemblyName, List<SourceFile> Files, bool Debug, bool AllowUnsafe, string? LangVersion);
public record Diag(string Severity, string Id, string Message, string File, int Line, int Col, int EndLine, int EndCol);
public record CompileResult(bool Ok, string? Dll, string? Pdb, List<Diag> Diagnostics, long Ms, int References);

[JsonSerializable(typeof(CompileRequest))]
[JsonSerializable(typeof(CompileResult))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
internal partial class Json : JsonSerializerContext { }

public static partial class Compiler
{
    static ImmutableArray<MetadataReference> _refs;

    static ImmutableArray<MetadataReference> References()
    {
        if (!_refs.IsDefault) return _refs;
        var asm = typeof(Compiler).Assembly;
        var list = ImmutableArray.CreateBuilder<MetadataReference>();
        foreach (var name in asm.GetManifestResourceNames())
        {
            if (!name.StartsWith("ref/") || !name.EndsWith(".dll")) continue;
            using var s = asm.GetManifestResourceStream(name)!;
            using var ms = new MemoryStream();
            s.CopyTo(ms);
            list.Add(MetadataReference.CreateFromImage(ms.ToArray(), filePath: name.Substring(4)));
        }
        return _refs = list.ToImmutable();
    }

    /// <summary>Compila e devolve JSON com a DLL (base64) e os diagnósticos.</summary>
    [JSExport]
    public static string Compile(string requestJson)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        var req = JsonSerializer.Deserialize(requestJson, Json.Default.CompileRequest)!;
        var version = LanguageVersion.Latest;
        if (req.LangVersion is { } lv && LanguageVersionFacts.TryParse(lv, out var parsed)) version = parsed;
        var parse = new CSharpParseOptions(version, DocumentationMode.None);
        var trees = req.Files.Select(f => CSharpSyntaxTree.ParseText(f.Text, parse, path: f.Path, encoding: System.Text.Encoding.UTF8)).ToList();
        var options = new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary,
            optimizationLevel: req.Debug ? OptimizationLevel.Debug : OptimizationLevel.Release,
            allowUnsafe: req.AllowUnsafe, nullableContextOptions: NullableContextOptions.Disable,
            concurrentBuild: false, deterministic: true);
        var refs = References();
        var comp = CSharpCompilation.Create(req.AssemblyName, trees, refs, options);
        using var dll = new MemoryStream();
        using var pdb = new MemoryStream();
        var emit = comp.Emit(dll, req.Debug ? pdb : null, options: new EmitOptions(debugInformationFormat: DebugInformationFormat.PortablePdb));
        var diags = emit.Diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning).Take(500).Select(d =>
        {
            var span = d.Location.GetLineSpan();
            return new Diag(d.Severity == DiagnosticSeverity.Error ? "error" : "warning", d.Id, d.GetMessage(),
                span.Path ?? "", span.StartLinePosition.Line + 1, span.StartLinePosition.Character + 1,
                span.EndLinePosition.Line + 1, span.EndLinePosition.Character + 1);
        }).ToList();
        var result = new CompileResult(emit.Success, emit.Success ? Convert.ToBase64String(dll.ToArray()) : null,
            emit.Success && req.Debug ? Convert.ToBase64String(pdb.ToArray()) : null, diags, sw.ElapsedMilliseconds, refs.Length);
        return JsonSerializer.Serialize(result, Json.Default.CompileResult);
    }
}
