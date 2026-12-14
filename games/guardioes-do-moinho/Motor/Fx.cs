using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>número que sobe e some (dano, farinha ganha)</summary>
public class Numero
{
    public string Txt;
    public Vector2 Pos;
    public Color Cor;
    public float T, Vida = 0.8f;
    public float Vy = -26f;
    public bool Icone;
}

/// <summary>animação de efeito que toca uma vez (splat, poeira, estalo, fumaça)</summary>
public class EfeitoSprite
{
    public Folha F;
    public Anim A;
    public Vector2 Pos;
    public float T, Escala = 1f, Rot;
    public Color Cor = Color.White;
    public Vector2 Vel;
}

/// <summary>saco de farinha que voa do inimigo derrotado até o contador do HUD</summary>
public class SacoVoando
{
    public Vector2 De, Ate;
    public float T, Dur = 0.55f;
    public int Valor;
}

/// <summary>"juice": tremor de tela, clarão, números, efeitos e sacos de farinha</summary>
public static class Fx
{
    public static float Tremor;
    public static Vector2 Deslocamento;
    public static float Clarao;
    public static Color ClaraoCor = Color.White;
    public static List<Numero> Numeros = new List<Numero>();
    public static List<EfeitoSprite> Efeitos = new List<EfeitoSprite>();
    public static List<SacoVoando> Sacos = new List<SacoVoando>();
    static Random r = new Random(11);

    public static float R(float a, float b) { return a + (float)r.NextDouble() * (b - a); }

    public static void Limpar() { Numeros.Clear(); Efeitos.Clear(); Sacos.Clear(); Tremor = 0; Clarao = 0; }

    public static void Tremer(float f) { Tremor = Math.Max(Tremor, f); }
    public static void Piscar(Color c, float f) { ClaraoCor = c; Clarao = Math.Max(Clarao, f); }

    public static void Num(string txt, Vector2 pos, Color cor, bool grande = false)
    {
        var n = new Numero();
        n.Txt = txt; n.Pos = pos + new Vector2(R(-3, 3), 0); n.Cor = cor;
        if (grande) { n.Vida = 1.1f; n.Vy = -20; }
        if (Numeros.Count > 40) Numeros.RemoveAt(0);
        Numeros.Add(n);
    }

    public static void Efeito(string folha, string anim, Vector2 pos, float escala = 1f, float rot = 0f)
    {
        var e = new EfeitoSprite();
        e.F = Arte.F(folha); e.A = e.F.A(anim); e.Pos = pos; e.Escala = escala; e.Rot = rot;
        if (e.A == null) return;
        Efeitos.Add(e);
    }

    public static void Saco(Vector2 de, Vector2 ate, int valor)
    {
        var s = new SacoVoando();
        s.De = de; s.Ate = ate; s.Valor = valor;
        Sacos.Add(s);
    }

    public static void Atualizar(float dt, Action<int> chegouSaco)
    {
        if (Tremor > 0)
        {
            Tremor = Math.Max(0, Tremor - dt * 18f);
            Deslocamento = new Vector2((float)Math.Round(R(-Tremor, Tremor)), (float)Math.Round(R(-Tremor, Tremor)));
        }
        else Deslocamento = Vector2.Zero;
        Clarao = Math.Max(0, Clarao - dt * 3f);
        for (int i = Numeros.Count - 1; i >= 0; i--)
        {
            var n = Numeros[i];
            n.T += dt;
            n.Pos = new Vector2(n.Pos.X, n.Pos.Y + n.Vy * dt);
            n.Vy *= 1f - Math.Min(1f, dt * 3f);
            if (n.T > n.Vida) Numeros.RemoveAt(i);
        }
        for (int i = Efeitos.Count - 1; i >= 0; i--)
        {
            var e = Efeitos[i];
            e.T += dt;
            e.Pos += e.Vel * dt;
            if (e.T >= e.A.Duracao) Efeitos.RemoveAt(i);
        }
        for (int i = Sacos.Count - 1; i >= 0; i--)
        {
            var s = Sacos[i];
            s.T += dt;
            if (s.T >= s.Dur) { if (chegouSaco != null) chegouSaco(s.Valor); Sacos.RemoveAt(i); }
        }
    }

    public static void DesenharEfeitos(SpriteBatch sb)
    {
        foreach (var e in Efeitos) Arte.Quadro(sb, e.F, e.A.QuadroEm(e.T), e.Pos, e.Cor, false, e.Escala, e.Rot);
    }

    public static void DesenharNumeros(SpriteBatch sb)
    {
        // números flutuantes são efeitos passageiros em coordenadas do mundo: fora da auditoria de layout
        var auditar = Texto.Auditar;
        Texto.Auditar = null;
        foreach (var n in Numeros)
        {
            float a = n.T < n.Vida * 0.6f ? 1f : 1f - (n.T - n.Vida * 0.6f) / (n.Vida * 0.4f);
            Texto.Desenhar(sb, n.Txt, n.Pos.X, n.Pos.Y, n.Cor, 1, 1, 2, MathHelper.Clamp(a, 0f, 1f));
        }
        Texto.Auditar = auditar;
    }

    public static void DesenharSacos(SpriteBatch sb)
    {
        foreach (var s in Sacos)
        {
            float t = MathHelper.Clamp(s.T / s.Dur, 0f, 1f);
            float e = t * t * (3 - 2 * t);
            var p = Vector2.Lerp(s.De, s.Ate, e) + new Vector2(0, -(float)Math.Sin(t * Math.PI) * 26f);
            Arte.RegiaoC(sb, "ui", "ic_farinha", p, Color.White, 1f + (float)Math.Sin(t * Math.PI) * 0.3f);
        }
    }
}
