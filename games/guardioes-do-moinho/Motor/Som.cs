using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;

namespace GuardioesDoMoinho;

/// <summary>
/// Efeitos (assets/sfx/&lt;nome&gt;.wav, feitos no gerador de efeitos da IDE) e música em laço
/// (assets/musica/&lt;nome&gt;.wav, gerada por tools/gerar-musica.mjs).
/// </summary>
public static class Som
{
    static Dictionary<string, SoundEffect> cache = new Dictionary<string, SoundEffect>();
    static HashSet<string> faltando = new HashSet<string>();
    static Dictionary<string, float> ultimo = new Dictionary<string, float>();
    public static bool Efeitos = true;
    public static bool Musica = true;
    public static float VolEfeitos = 0.7f;
    public static float VolMusica = 0.45f;
    public static float Relogio;
    static SoundEffectInstance faixa;
    static string faixaNome = "";
    static Random rnd = new Random(7);

    static SoundEffect Abrir(string caminho)
    {
        SoundEffect s;
        if (cache.TryGetValue(caminho, out s)) return s;
        if (faltando.Contains(caminho)) return null;
        try
        {
            using var st = TitleContainer.OpenStream(caminho);
            s = SoundEffect.FromStream(st);
            cache[caminho] = s;
            return s;
        }
        catch (Exception)
        {
            faltando.Add(caminho);
            Console.WriteLine("[som] não encontrado: " + caminho);
            return null;
        }
    }

    /// <summary>toca um efeito; o mesmo som não repete em menos de 'intervalo' segundos (evita metralhadora)</summary>
    public static void Tocar(string nome, float vol = 1f, float tom = 0f, float intervalo = 0.04f)
    {
        if (!Efeitos) return;
        float u;
        if (ultimo.TryGetValue(nome, out u) && Relogio - u < intervalo) return;
        ultimo[nome] = Relogio;
        var s = Abrir("assets/sfx/" + nome + ".wav");
        if (s == null) return;
        float var = (float)(rnd.NextDouble() * 0.12 - 0.06);
        try { s.Play(MathHelper.Clamp(VolEfeitos * vol, 0f, 1f), MathHelper.Clamp(tom + var, -1f, 1f), 0f); } catch (Exception) { }
    }

    public static void TocarMusica(string nome)
    {
        if (faixaNome == nome && faixa != null) { AjustarMusica(); return; }
        PararMusica();
        faixaNome = nome;
        var s = Abrir("assets/musica/" + nome + ".wav");
        if (s == null) return;
        try
        {
            faixa = s.CreateInstance();
            faixa.IsLooped = true;
            faixa.Volume = VolMusica;
            if (Musica) faixa.Play();
        }
        catch (Exception) { faixa = null; }
    }

    public static void AjustarMusica()
    {
        if (faixa == null) return;
        try
        {
            faixa.Volume = VolMusica;
            if (Musica && faixa.State != SoundState.Playing) faixa.Play();
            if (!Musica && faixa.State == SoundState.Playing) faixa.Pause();
        }
        catch (Exception) { }
    }

    public static void PausarMusica(bool pausar)
    {
        if (faixa == null) return;
        try
        {
            if (pausar && faixa.State == SoundState.Playing) faixa.Pause();
            else if (!pausar && Musica && faixa.State != SoundState.Playing) faixa.Resume();
        }
        catch (Exception) { }
    }

    public static void PararMusica()
    {
        if (faixa != null) { try { faixa.Stop(); faixa.Dispose(); } catch (Exception) { } }
        faixa = null;
        faixaNome = "";
    }
}
