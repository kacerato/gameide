using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;

namespace CoroaDeFerrugem;

/// <summary>efeitos sonoros por nome: assets/sfx/&lt;nome&gt;.wav (final) ou assets/tmp/sfx/&lt;nome&gt;.wav</summary>
public static class Som
{
    static Dictionary<string, SoundEffect> cache = new Dictionary<string, SoundEffect>();
    static HashSet<string> faltando = new HashSet<string>();
    public static float Volume = 0.6f;
    public static bool Mudo;
    public static int Carregados => cache.Count;
    public static int Faltando => faltando.Count;

    static SoundEffect Abrir(string caminho)
    {
        try
        {
            using var s = TitleContainer.OpenStream(caminho);
            return SoundEffect.FromStream(s);
        }
        catch (Exception)
        {
            return null;
        }
    }

    public static void Tocar(string nome, float vol = 1f)
    {
        if (Mudo || faltando.Contains(nome)) return;
        SoundEffect sfx;
        if (!cache.TryGetValue(nome, out sfx))
        {
            sfx = Abrir("assets/sfx/" + nome + ".wav");
            if (sfx == null) sfx = Abrir("assets/tmp/sfx/" + nome + ".wav");
            if (sfx == null) { faltando.Add(nome); return; }
            cache[nome] = sfx;
        }
        try { sfx.Play(Volume * vol, Fx.R(-0.08f, 0.08f), 0f); }
        catch (Exception) { }
    }
}
