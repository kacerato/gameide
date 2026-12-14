using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>animação de uma folha: quadros, velocidade e repetição</summary>
public class Anim
{
    public int[] Quadros;
    public float Fps = 8f;
    public bool Repete = true;

    public int QuadroEm(float t)
    {
        int i = (int)(t * Fps);
        if (Repete) return Quadros[i % Quadros.Length];
        return Quadros[Math.Min(i, Quadros.Length - 1)];
    }
    public float Duracao { get { return Quadros.Length / Fps; } }
}

/// <summary>folha de sprites em grade ou com regiões nomeadas, descrita em assets/manifest.json</summary>
public class Folha
{
    public string Nome;
    public Texture2D Tex;
    public int W, H;
    public Vector2 Origem;
    public Dictionary<string, Anim> Anims = new Dictionary<string, Anim>();
    public Dictionary<string, Rectangle> Regioes = new Dictionary<string, Rectangle>();
    public Dictionary<string, int> Nove = new Dictionary<string, int>();
    public Jv Dados;

    public Rectangle Quadro(int i)
    {
        int cols = Math.Max(1, Tex.Width / W);
        return new Rectangle((i % cols) * W, (i / cols) * H, W, H);
    }

    public Anim A(string nome)
    {
        Anim a;
        if (Anims.TryGetValue(nome, out a)) return a;
        return null;
    }

    public Rectangle R(string nome)
    {
        Rectangle r;
        if (Regioes.TryGetValue(nome, out r)) return r;
        return Rectangle.Empty;
    }
}

/// <summary>
/// Todos os assets passam pelo manifesto assets/manifest.json (gerado por tools/gerar-arte.mjs):
/// nome lógico -> arquivo + quadro + origem + animações. Usa TitleContainer + Texture2D.FromStream,
/// que funciona igual no desktop, no Android e no preview web da IDE.
/// </summary>
public static class Arte
{
    public static GraphicsDevice Gd;
    public static Texture2D Pixel;
    static Dictionary<string, Texture2D> texturas = new Dictionary<string, Texture2D>();
    static Dictionary<string, Folha> folhas = new Dictionary<string, Folha>();
    static Jv manifesto = Jv.Obj();

    public static void Iniciar(GraphicsDevice gd)
    {
        Gd = gd;
        Pixel = new Texture2D(gd, 1, 1);
        Pixel.SetData(new[] { Color.White });
        manifesto = LerJson("assets/manifest.json");
    }

    public static string LerTexto(string caminho)
    {
        try
        {
            using var s = TitleContainer.OpenStream(caminho);
            using var r = new StreamReader(s);
            return r.ReadToEnd();
        }
        catch (Exception)
        {
            return null;
        }
    }

    public static Jv LerJson(string caminho)
    {
        var t = LerTexto(caminho);
        if (t == null) return Jv.Nulo;
        return Json.Ler(t);
    }

    public static Texture2D Tex(string arquivo)
    {
        Texture2D t;
        if (texturas.TryGetValue(arquivo, out t)) return t;
        try
        {
            using var s = TitleContainer.OpenStream(arquivo);
            t = Texture2D.FromStream(Gd, s);
        }
        catch (Exception)
        {
            Console.WriteLine("[arte] imagem não encontrada: " + arquivo);
            t = Pixel;
        }
        texturas[arquivo] = t;
        return t;
    }

    public static Folha F(string nome)
    {
        Folha f;
        if (folhas.TryGetValue(nome, out f)) return f;
        var d = manifesto[nome];
        f = new Folha();
        f.Nome = nome;
        f.Dados = d;
        f.Tex = Tex("assets/" + d["image"].S(nome + ".png"));
        f.W = d["w"].Int(f.Tex.Width);
        f.H = d["h"].Int(f.Tex.Height);
        f.Origem = new Vector2(d["ox"].F(0), d["oy"].F(0));
        var anims = d["anims"];
        if (!anims.EhNulo)
            foreach (var k in anims.Chaves)
            {
                var a = anims[k];
                var q = a["frames"];
                var an = new Anim();
                an.Quadros = new int[q.Qtd];
                for (int i = 0; i < q.Qtd; i++) an.Quadros[i] = q.Em(i).Int();
                an.Fps = a["fps"].F(8);
                an.Repete = a["loop"].Bool(true);
                f.Anims[k] = an;
            }
        var reg = d["regions"];
        if (!reg.EhNulo)
            foreach (var k in reg.Chaves)
            {
                var r = reg[k];
                f.Regioes[k] = new Rectangle(r.Em(0).Int(), r.Em(1).Int(), r.Em(2).Int(), r.Em(3).Int());
            }
        var nove = d["nine"];
        if (!nove.EhNulo) foreach (var k in nove.Chaves) f.Nove[k] = nove[k].Int();
        folhas[nome] = f;
        return f;
    }

    public static Jv Manifesto(string nome) { return manifesto[nome]; }

    // ------------------------------------------------------------------ desenho
    public static void Ret(SpriteBatch sb, Rectangle r, Color c) { sb.Draw(Pixel, r, c); }
    public static void Ret(SpriteBatch sb, float x, float y, float w, float h, Color c) { sb.Draw(Pixel, new Rectangle((int)x, (int)y, (int)w, (int)h), c); }

    /// <summary>quadro i de uma folha com a origem do manifesto em (x, y)</summary>
    public static void Quadro(SpriteBatch sb, Folha f, int i, Vector2 pos, Color cor, bool espelhar = false, float escala = 1f, float rot = 0f)
    {
        var o = f.Origem;
        if (espelhar) o = new Vector2(f.W - o.X, o.Y);
        sb.Draw(f.Tex, pos, f.Quadro(i), cor, rot, o, escala, espelhar ? SpriteEffects.FlipHorizontally : SpriteEffects.None, 0f);
    }

    public static void Regiao(SpriteBatch sb, string folha, string nome, Vector2 pos, Color cor, float escala = 1f)
    {
        var f = F(folha);
        sb.Draw(f.Tex, pos, f.R(nome), cor, 0f, Vector2.Zero, escala, SpriteEffects.None, 0f);
    }

    /// <summary>região centrada em (x, y)</summary>
    public static void RegiaoC(SpriteBatch sb, string folha, string nome, Vector2 c, Color cor, float escala = 1f, float rot = 0f)
    {
        var f = F(folha);
        var r = f.R(nome);
        sb.Draw(f.Tex, c, r, cor, rot, new Vector2(r.Width / 2f, r.Height / 2f), escala, SpriteEffects.None, 0f);
    }

    /// <summary>painel de 9 fatias (bordas fixas, miolo esticado)</summary>
    public static void Nove(SpriteBatch sb, string nome, Rectangle dst, Color cor)
    {
        var f = F("ui");
        var r = f.R(nome);
        int k;
        if (!f.Nove.TryGetValue(nome, out k)) k = 6;
        int kw = Math.Min(k, dst.Width / 2), kh = Math.Min(k, dst.Height / 2);
        int[] sx = { r.X, r.X + k, r.Right - k };
        int[] sw = { k, r.Width - 2 * k, k };
        int[] sy = { r.Y, r.Y + k, r.Bottom - k };
        int[] sh = { k, r.Height - 2 * k, k };
        int[] dx = { dst.X, dst.X + kw, dst.Right - kw };
        int[] dw = { kw, dst.Width - 2 * kw, kw };
        int[] dy = { dst.Y, dst.Y + kh, dst.Bottom - kh };
        int[] dh = { kh, dst.Height - 2 * kh, kh };
        for (int j = 0; j < 3; j++)
            for (int i = 0; i < 3; i++)
            {
                if (dw[i] <= 0 || dh[j] <= 0) continue;
                int srcW = i == 1 ? sw[1] : Math.Min(sw[i], dw[i]);
                int srcH = j == 1 ? sh[1] : Math.Min(sh[j], dh[j]);
                int srcX = i == 2 ? sx[2] + sw[2] - srcW : sx[i];
                int srcY = j == 2 ? sy[2] + sh[2] - srcH : sy[j];
                sb.Draw(f.Tex, new Rectangle(dx[i], dy[j], dw[i], dh[j]), new Rectangle(srcX, srcY, srcW, srcH), cor);
            }
    }

    /// <summary>círculo pontilhado de 1 px (alcance)</summary>
    public static void Circulo(SpriteBatch sb, Vector2 c, float r, Color cor, float fase = 0f)
    {
        int n = Math.Max(12, (int)(r * 0.9f));
        for (int i = 0; i < n; i++)
        {
            double a = fase + i * Math.PI * 2 / n;
            sb.Draw(Pixel, new Rectangle((int)Math.Round(c.X + Math.Cos(a) * r), (int)Math.Round(c.Y + Math.Sin(a) * r), 1, 1), cor);
        }
    }

    /// <summary>alcance: anel tracejado claro sobre contorno escuro, legível no trigo claro e na neve</summary>
    public static void Alcance(SpriteBatch sb, Vector2 c, float r, Color cor, float fase)
    {
        Disco(sb, c, r, cor * 0.16f);
        // tracejado: 2 de cada 3 pontos, cada ponto com sombra escura embaixo (menos desenhos no preview web)
        int n = Math.Max(24, (int)(r * 1.4f));
        var escuro = new Color(43, 29, 20) * 0.75f;
        int desl = (int)(fase * 4f);
        for (int i = 0; i < n; i++)
        {
            if ((i + desl) % 3 == 0) continue;
            double a = i * Math.PI * 2 / n;
            int x = (int)Math.Round(c.X + Math.Cos(a) * r), y = (int)Math.Round(c.Y + Math.Sin(a) * r);
            sb.Draw(Pixel, new Rectangle(x, y + 1, 2, 1), escuro);
            sb.Draw(Pixel, new Rectangle(x, y, 2, 1), cor);
        }
    }

    /// <summary>disco cheio a partir da região "disco" (64x64)</summary>
    public static void Disco(SpriteBatch sb, Vector2 c, float r, Color cor)
    {
        var f = F("ui");
        var reg = f.R("disco");
        sb.Draw(f.Tex, c, reg, cor, 0f, new Vector2(32, 32), r / 32f, SpriteEffects.None, 0f);
    }

    public static void Linha(SpriteBatch sb, Vector2 a, Vector2 b, Color cor, int esp = 1)
    {
        var d = b - a;
        float len = d.Length();
        if (len < 0.5f) return;
        sb.Draw(Pixel, a, null, cor, (float)Math.Atan2(d.Y, d.X), new Vector2(0, 0.5f), new Vector2(len, esp), SpriteEffects.None, 0f);
    }
}
