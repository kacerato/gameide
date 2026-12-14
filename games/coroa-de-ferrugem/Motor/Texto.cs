using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>fonte pixel 5x7 (maiúsculas com acentos) desenhada a partir de fonte.png</summary>
public static class Texto
{
    internal static System.Action<string, Rectangle> Auditar;
    static Folha f;
    static string chars;
    static int[] larguras;
    public const int Altura = 7;

    static void Garantir()
    {
        if (f != null) return;
        f = Arte.F("fonte");
        chars = f.Dados.Get("chars").AsString(" ");
        var w = f.Dados.Get("widths");
        larguras = new int[w.Count];
        for (int i = 0; i < w.Count; i++) larguras[i] = w.At(i).AsInt(6);
    }

    static int Indice(string t, int i)
    {
        int k = chars.IndexOf(t[i]);
        return k;
    }

    public static int Medir(string texto, int escala = 1)
    {
        Garantir();
        var t = texto.ToUpperInvariant();
        int w = 0, maior = 0;
        for (int i = 0; i < t.Length; i++)
        {
            if (t[i] == '\n') { if (w > maior) maior = w; w = 0; continue; }
            int k = Indice(t, i);
            w += (k < 0 ? 6 : larguras[k]) * escala;
        }
        if (w > maior) maior = w;
        return maior;
    }

    public static int Linhas(string texto)
    {
        int n = 1;
        for (int i = 0; i < texto.Length; i++) if (texto[i] == '\n') n++;
        return n;
    }

    /// <summary>desenha com (x, y) no topo das maiúsculas. alinhar: 0 esquerda, 1 centro, 2 direita</summary>
    public static void Desenhar(SpriteBatch sb, string texto, float x, float y, Color cor, int escala = 1, int alinhar = 0, bool sombra = true)
    {
        Garantir();
        var t = texto.ToUpperInvariant();
        string[] linhas = t.Split('\n');
        float ly = y;
        for (int l = 0; l < linhas.Length; l++)
        {
            var linha = linhas[l];
            float lx = x;
            int w = Medir(linha, escala);
            if (alinhar == 1) lx = x - w / 2;
            else if (alinhar == 2) lx = x - w;
            lx = (float)System.Math.Round(lx);
            Auditar?.Invoke(linha, new Rectangle((int)lx, (int)ly - 3 * escala, w, (Altura + 4) * escala));
            for (int i = 0; i < linha.Length; i++)
            {
                int k = Indice(linha, i);
                if (k < 0) { lx += 6 * escala; continue; }
                if (k > 0)
                {
                    var src = new Rectangle(k * f.W, 0, f.W, f.H);
                    var pos = new Vector2(lx, ly - 3 * escala);
                    if (sombra) sb.Draw(f.Tex, pos + new Vector2(escala, escala), src, new Color(27, 20, 36), 0f, Vector2.Zero, escala, SpriteEffects.None, 0f);
                    sb.Draw(f.Tex, pos, src, cor, 0f, Vector2.Zero, escala, SpriteEffects.None, 0f);
                }
                lx += larguras[k] * escala;
            }
            ly += 11 * escala;
        }
    }
}
