using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>
/// Fonte de pixel 5x7 própria (maiúsculas, acentos do português, números), gerada por tools/gerar-arte.mjs.
/// (x, y) é o topo das maiúsculas. Contorno escuro opcional para ler sobre o cenário.
/// </summary>
public static class Texto
{
    /// <summary>teste de layout: recebe cada linha desenhada e o retângulo ocupado</summary>
    public static Action<string, Rectangle> Auditar;
    static Folha f;
    static string chars;
    static int[] larguras;
    static int topo;
    static Texture2D contornoTex;
    public const int Altura = 7;
    public static readonly Color Contorno = new Color(43, 29, 20);

    static void Garantir()
    {
        if (f != null) return;
        f = Arte.F("fonte");
        chars = f.Dados["chars"].S(" ");
        var w = f.Dados["widths"];
        larguras = new int[w.Qtd];
        for (int i = 0; i < w.Qtd; i++) larguras[i] = w.Em(i).Int(6);
        topo = f.Dados["topo"].Int(2);
        string ct = f.Dados["contorno"].S("");
        if (ct != "") contornoTex = Arte.Tex("assets/" + ct);
    }

    static int Largura(int k) { return k < 0 ? 6 : larguras[k]; }

    public static int Medir(string texto, int esc = 1)
    {
        Garantir();
        var t = texto.ToUpperInvariant();
        int w = 0, maior = 0;
        for (int i = 0; i < t.Length; i++)
        {
            if (t[i] == '\n') { if (w > maior) maior = w; w = 0; continue; }
            w += Largura(chars.IndexOf(t[i])) * esc;
        }
        if (w > maior) maior = w;
        return Math.Max(0, maior - esc);
    }

    /// <summary>alinhar: 0 esquerda, 1 centro, 2 direita. contorno: 0 nenhum, 1 sombra, 2 contorno</summary>
    public static void Desenhar(SpriteBatch sb, string texto, float x, float y, Color cor, int alinhar = 0, int esc = 1, int contorno = 2, float alfa = 1f)
    {
        Garantir();
        var t = texto.ToUpperInvariant();
        string[] linhas = t.Split('\n');
        float ly = y;
        for (int l = 0; l < linhas.Length; l++)
        {
            var linha = linhas[l];
            int w = Medir(linha, esc);
            float lx = x;
            if (alinhar == 1) lx = x - w / 2;
            else if (alinhar == 2) lx = x - w;
            lx = (float)Math.Round(lx);
            if (Auditar != null) Auditar(linha, new Rectangle((int)lx - 1, (int)ly - 3 * esc, w + 2, (Altura + 4) * esc));
            float aq = (float)Math.Round(alfa * 8f) / 8f;
            var cc = Contorno * aq;
            var cf = cor * aq;
            for (int i = 0; i < linha.Length; i++)
            {
                int k = chars.IndexOf(linha[i]);
                if (k < 0) { lx += 6 * esc; continue; }
                if (k > 0)
                {
                    var src = new Rectangle(k * f.W, 0, f.W, f.H);
                    var pos = new Vector2(lx, ly - topo * esc);
                    if (contorno == 2 && contornoTex != null)
                        sb.Draw(contornoTex, pos + new Vector2(-esc, -esc), new Rectangle(k * 8, 0, 8, f.H + 2), Color.White * aq, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                    else if (contorno == 2)
                    {
                        sb.Draw(f.Tex, pos + new Vector2(-esc, 0), src, cc, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                        sb.Draw(f.Tex, pos + new Vector2(esc, 0), src, cc, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                        sb.Draw(f.Tex, pos + new Vector2(0, -esc), src, cc, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                        sb.Draw(f.Tex, pos + new Vector2(0, esc), src, cc, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                        sb.Draw(f.Tex, pos + new Vector2(esc, esc), src, cc, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                    }
                    else if (contorno == 1)
                        sb.Draw(f.Tex, pos + new Vector2(esc, esc), src, cc, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                    sb.Draw(f.Tex, pos, src, cf, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                }
                lx += Largura(k) * esc;
            }
            ly += 11 * esc;
        }
    }
}
