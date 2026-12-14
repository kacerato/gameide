// ContentManager dos runners: quando não há .xnb, carrega o arquivo original (como o MGCB o receberia).
//   Texture2D  <- .png .jpg .jpeg .bmp .gif   (color key magenta e alfa pré-multiplicado, como o TextureProcessor)
//   SoundEffect<- .wav
//   Song       <- .ogg .mp3 .wav
//   SpriteFont <- .gamefont.json + .gamefont.png (atlas gerado pela IDE a partir do .spritefont)
// Qualquer outro tipo (Effect, Model, processadores próprios) continua exigindo o .xnb.
using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Media;

namespace GameIde.Runner;

public class RawContentManager : ContentManager
{
    private readonly Dictionary<string, object> _raw = new();

    public RawContentManager(IServiceProvider services, string root) : base(services, root) { }

    private GraphicsDevice Device => ((IGraphicsDeviceService)ServiceProvider.GetService(typeof(IGraphicsDeviceService))).GraphicsDevice;

    private static bool Exists(string path)
    {
        try { using var s = TitleContainer.OpenStream(path); return true; } catch { return false; }
    }

    private static string Find(string basePath, params string[] exts)
    {
        foreach (var e in exts) if (Exists(basePath + e)) return basePath + e;
        return null;
    }

    public override T Load<T>(string assetName)
    {
        var basePath = Path.Combine(RootDirectory ?? "", assetName).Replace('\\', '/');
        if (_raw.TryGetValue(basePath + "|" + typeof(T).Name, out var cached)) return (T)cached;
        if (Exists(basePath + ".xnb")) return base.Load<T>(assetName);
        object result = null;
        if (typeof(T) == typeof(Texture2D))
        {
            var f = Find(basePath, ".png", ".jpg", ".jpeg", ".bmp", ".gif");
            if (f != null) result = LoadTexture(f);
        }
        else if (typeof(T) == typeof(SoundEffect))
        {
            var f = Find(basePath, ".wav");
            if (f != null) { using var s = TitleContainer.OpenStream(f); result = SoundEffect.FromStream(s); }
        }
        else if (typeof(T) == typeof(Song))
        {
            var f = Find(basePath, ".ogg", ".mp3", ".wav");
            if (f != null) result = Song.FromUri(assetName, new Uri(f, UriKind.Relative));
        }
        else if (typeof(T) == typeof(SpriteFont))
        {
            if (Exists(basePath + ".gamefont.json")) result = LoadFont(basePath);
        }
        if (result == null) return base.Load<T>(assetName); // mensagem de erro original do MonoGame
        _raw[basePath + "|" + typeof(T).Name] = result;
        return (T)result;
    }

    private Texture2D LoadTexture(string path)
    {
        using var s = TitleContainer.OpenStream(path);
        return Texture2D.FromStream(Device, s, ColorKeyPremultiply);
    }

    private static void ColorKeyPremultiply(byte[] rgba)
    {
        for (var i = 0; i + 3 < rgba.Length; i += 4)
        {
            if (rgba[i] == 255 && rgba[i + 1] == 0 && rgba[i + 2] == 255 && rgba[i + 3] == 255) { rgba[i] = rgba[i + 1] = rgba[i + 2] = rgba[i + 3] = 0; continue; }
            var a = rgba[i + 3];
            if (a == 255) continue;
            rgba[i] = (byte)(rgba[i] * a / 255); rgba[i + 1] = (byte)(rgba[i + 1] * a / 255); rgba[i + 2] = (byte)(rgba[i + 2] * a / 255);
        }
    }

    private SpriteFont LoadFont(string basePath)
    {
        string json;
        using (var r = new StreamReader(TitleContainer.OpenStream(basePath + ".gamefont.json"))) json = r.ReadToEnd();
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        var tex = LoadTexture(basePath + ".gamefont.png");
        var bounds = new List<Rectangle>(); var crop = new List<Rectangle>(); var chars = new List<char>(); var kern = new List<Vector3>();
        foreach (var g in root.GetProperty("glyphs").EnumerateArray())
        {
            int v(int i) => g[i].GetInt32();
            chars.Add((char)v(0));
            bounds.Add(new Rectangle(v(1), v(2), v(3), v(4)));
            crop.Add(new Rectangle(v(5), v(6), v(7), v(8)));
            kern.Add(new Vector3((float)g[9].GetDouble(), (float)g[10].GetDouble(), (float)g[11].GetDouble()));
        }
        char? def = root.TryGetProperty("defaultCharacter", out var d) && d.ValueKind == JsonValueKind.Number ? (char)d.GetInt32() : null;
        return new SpriteFont(tex, bounds, crop, chars, root.GetProperty("lineSpacing").GetInt32(), (float)root.GetProperty("spacing").GetDouble(), kern, def);
    }
}
