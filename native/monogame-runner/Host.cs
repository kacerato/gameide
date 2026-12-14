// Host comum dos runners MonoGame: carrega o game.dll gerado pela IDE e roda a classe que herda de Game.
// game.json (gerado pela IDE): { "assembly": "game.dll", "type": "Namespace.Game1" }
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;
using Microsoft.Xna.Framework;

namespace GameIde.Runner;

public static class Host
{
    public static string ReadType(string json)
    {
        var m = Regex.Match(json ?? "", "\"type\"\\s*:\\s*\"([^\"]*)\"");
        return m.Success ? m.Groups[1].Value : "";
    }

    public static Game Create(Assembly asm, string typeName)
    {
        Type t = null;
        if (!string.IsNullOrEmpty(typeName)) t = asm.GetType(typeName, false);
        t ??= asm.GetTypes().Where(x => typeof(Game).IsAssignableFrom(x) && !x.IsAbstract)
            .OrderBy(x => x.Name == "Game1" ? 0 : 1).FirstOrDefault();
        if (t == null) throw new InvalidOperationException("game.dll não tem nenhuma classe que herde de Microsoft.Xna.Framework.Game");
        var game = (Game)Activator.CreateInstance(t);
        // conteúdo sem MGCB: carrega PNG/WAV/OGG e fontes geradas pela IDE quando não há .xnb
        game.Content = new RawContentManager(game.Services, game.Content.RootDirectory);
        return game;
    }
}
