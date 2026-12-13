using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

public class Particula
{
    public float X, Y, Vx, Vy;
    public float Vida, VidaMax;
    public float Grav;
    public float Atrito = 1f;
    public float Tam = 1f;
    public Color Cor;
    public Color CorFim;
    public bool Colide;
}

public class TextoFlutuante
{
    public string Texto;
    public float X, Y, Vida;
    public Color Cor;
}

/// <summary>partículas, tremor de tela, hit-stop e textos flutuantes</summary>
public static class Fx
{
    public static List<Particula> Particulas = new List<Particula>();
    public static List<TextoFlutuante> Textos = new List<TextoFlutuante>();
    public static Random Rnd = new Random(7);
    public static float Tremor, TremorT;
    public static float HitStop;
    public static float Flash;
    public static Color FlashCor = Color.White;

    public static float R(float a, float b) { return a + (float)Rnd.NextDouble() * (b - a); }

    public static void Limpar() { Particulas.Clear(); Textos.Clear(); Tremor = 0; TremorT = 0; HitStop = 0; Flash = 0; }

    public static void Tremer(float forca, float tempo)
    {
        if (forca > Tremor) Tremor = forca;
        if (tempo > TremorT) TremorT = tempo;
    }

    public static void Parar(float t) { if (t > HitStop) HitStop = t; }

    public static void Piscar(Color c, float t) { FlashCor = c; Flash = t; }

    public static Particula Nova(float x, float y, float vx, float vy, Color cor, float vida, float grav = 0f, float tam = 1f)
    {
        if (Particulas.Count > 260) Particulas.RemoveAt(0);
        var p = new Particula();
        p.X = x; p.Y = y; p.Vx = vx; p.Vy = vy; p.Cor = cor; p.CorFim = cor; p.Vida = vida; p.VidaMax = vida; p.Grav = grav; p.Tam = tam;
        Particulas.Add(p);
        return p;
    }

    public static void Poeira(float x, float y, int n, float forca = 40f)
    {
        for (int i = 0; i < n; i++)
        {
            var p = Nova(x + R(-4, 4), y - R(0, 2), R(-forca, forca), R(-forca * 0.6f, -5f), new Color(200, 190, 210), R(0.25f, 0.5f), 60f, R(1f, 2.5f));
            p.CorFim = new Color(110, 97, 133, 0);
            p.Atrito = 0.9f;
        }
    }

    public static void Faiscas(float x, float y, int n, Color c, float forca = 120f)
    {
        for (int i = 0; i < n; i++)
        {
            float a = R(0, 6.283f);
            float v = R(forca * 0.4f, forca);
            var p = Nova(x, y, (float)Math.Cos(a) * v, (float)Math.Sin(a) * v, c, R(0.15f, 0.4f), 300f, 1f);
            p.CorFim = new Color(255, 120, 40, 0);
        }
    }

    public static void Destrocos(float x, float y, int n, Color c)
    {
        for (int i = 0; i < n; i++)
        {
            var p = Nova(x + R(-6, 6), y + R(-6, 6), R(-110, 110), R(-200, -40), c, R(0.5f, 1.0f), 520f, R(1.5f, 3f));
            p.Colide = true;
            p.CorFim = c;
        }
    }

    public static void Fumaca(float x, float y, int n)
    {
        for (int i = 0; i < n; i++)
        {
            var p = Nova(x + R(-10, 10), y + R(-10, 10), R(-25, 25), R(-50, -10), new Color(94, 86, 106, 220), R(0.5f, 1.0f), -20f, R(2f, 5f));
            p.CorFim = new Color(60, 51, 68, 0);
            p.Atrito = 0.95f;
        }
    }

    public static void Flutuar(string t, float x, float y, Color c)
    {
        var f = new TextoFlutuante();
        f.Texto = t; f.X = x; f.Y = y; f.Vida = 0.9f; f.Cor = c;
        Textos.Add(f);
    }

    public static void Atualizar(float dt, Sala sala)
    {
        if (TremorT > 0) { TremorT -= dt; if (TremorT <= 0) Tremor = 0; }
        if (Flash > 0) Flash -= dt;
        for (int i = Particulas.Count - 1; i >= 0; i--)
        {
            var p = Particulas[i];
            p.Vida -= dt;
            if (p.Vida <= 0) { Particulas.RemoveAt(i); continue; }
            p.Vy += p.Grav * dt;
            p.Vx *= p.Atrito;
            float nx = p.X + p.Vx * dt, ny = p.Y + p.Vy * dt;
            if (p.Colide && sala != null && sala.Solido(nx, ny))
            {
                if (sala.Solido(p.X, ny)) { p.Vy *= -0.35f; p.Vx *= 0.7f; ny = p.Y; }
                if (sala.Solido(nx, p.Y)) { p.Vx *= -0.4f; nx = p.X; }
            }
            p.X = nx; p.Y = ny;
        }
        for (int i = Textos.Count - 1; i >= 0; i--)
        {
            var t = Textos[i];
            t.Vida -= dt;
            t.Y -= 20f * dt;
            if (t.Vida <= 0) Textos.RemoveAt(i);
        }
    }

    public static Vector2 Deslocamento()
    {
        if (Tremor <= 0) return Vector2.Zero;
        return new Vector2((float)Math.Round(R(-Tremor, Tremor)), (float)Math.Round(R(-Tremor, Tremor)));
    }

    public static void Desenhar(SpriteBatch sb)
    {
        foreach (var p in Particulas)
        {
            float k = 1f - p.Vida / p.VidaMax;
            var c = Color.Lerp(p.Cor, p.CorFim, k);
            int s = Math.Max(1, (int)Math.Round(p.Tam));
            sb.Draw(Arte.Pixel, new Rectangle((int)Math.Round(p.X) - s / 2, (int)Math.Round(p.Y) - s / 2, s, s), c);
        }
        foreach (var t in Textos)
        {
            var c = t.Cor * Math.Min(1f, t.Vida * 3f);
            Texto.Desenhar(sb, t.Texto, t.X, t.Y, c, 1, 1, true);
        }
    }
}
