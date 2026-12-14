using System;
using System.IO;
using System.Reflection;

namespace GameIde.Runner;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        var dir = AppContext.BaseDirectory;
        Directory.SetCurrentDirectory(dir);
        try
        {
            var cfg = Path.Combine(dir, "game.json");
            var json = File.Exists(cfg) ? File.ReadAllText(cfg) : "";
            var dll = Path.Combine(dir, "game.dll");
            if (!File.Exists(dll)) throw new FileNotFoundException("game.dll não encontrado ao lado do executável. Este é o runner da GameIDE: exporte o jogo pelo painel Build.");
            var asm = Assembly.LoadFrom(dll);
            // Program.Main do jogo costuma guardar os argumentos em Game1.Args
            asm.GetType(Host.ReadType(json), false)?.GetField("Args", BindingFlags.Public | BindingFlags.Static)?.SetValue(null, args);
            using var game = Host.Create(asm, Host.ReadType(json));
            game.Run();
            return 0;
        }
        catch (Exception e)
        {
            File.WriteAllText(Path.Combine(dir, "erro.txt"), e.ToString());
            Console.Error.WriteLine(e);
            return 1;
        }
    }
}
