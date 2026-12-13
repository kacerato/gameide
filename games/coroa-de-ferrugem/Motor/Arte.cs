using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>uma animação: lista de quadros da folha, velocidade e se repete</summary>
public class Anim
{
    public int[] Frames;
    public float Fps = 8f;
    public bool Loop = true;
}

/// <summary>folha de sprites horizontal (quadros W x H lado a lado) descrita no manifesto</summary>
public class Folha
{
    public string Nome;
    public Texture2D Tex;
    public int W, H;
    public Vector2 Origem;
    public Dictionary<string, Anim> Anims = new Dictionary<string, Anim>();
    public Dictionary<string, Rectangle> Regioes = new Dictionary<string, Rectangle>();
    public JsonValue Dados;

    public Rectangle Quadro(int i)
    {
        int cols = Math.Max(1, Tex.Width / W);
        return new Rectangle((i % cols) * W, (i / cols) * H, W, H);
    }

    public Anim Pega(string nome)
    {
        Anim a;
        if (Anims.TryGetValue(nome, out a)) return a;
        return null;
    }
}

/// <summary>
/// Todos os assets do jogo passam por um MANIFESTO único: nome lógico (rei, castelo, bomba, canhao,
/// porco, parallax-1...) -> arquivo + (se for folha) tamanho do quadro, origem e animações.
/// Ordem de mesclagem (o último vence, entrada por entrada):
///   assets/tmp/manifest.json (arte temporária, gerada por tools/gerar-arte-tmp.mjs)
///   assets/sprites.json      (formato anterior, mantido por compatibilidade)
///   assets/manifest.json     (arte final: adaptar só este arquivo quando a arte nova chegar)
/// "image" pode ser um nome ("rei": procura assets/rei.png e depois assets/tmp/rei.png) ou um caminho
/// com extensão relativo a assets/ ("mundo/inimigos/porco.png").
/// Usa TitleContainer + Texture2D.FromStream, que funciona no desktop, no Android e no preview web.
/// </summary>
public static class Arte
{
    public static GraphicsDevice Gd;
    public static Texture2D Pixel;
    static Dictionary<string, Texture2D> texturas = new Dictionary<string, Texture2D>();
    static Dictionary<string, Folha> folhas = new Dictionary<string, Folha>();
    static JsonValue manifesto;

    public static void Iniciar(GraphicsDevice gd)
    {
        Gd = gd;
        Pixel = new Texture2D(gd, 1, 1);
        Pixel.SetData(new[] { Color.White });
        manifesto = JsonValue.Obj();
        var tmp = LerJson("assets/tmp/manifest.json");
        Mesclar(tmp != null ? tmp : LerJson("assets/tmp/sprites.json"));
        Mesclar(LerJson("assets/sprites.json"));
        Mesclar(LerJson("assets/manifest.json"));
    }

    static void Mesclar(JsonValue j)
    {
        if (j == null || j.Kind != JsonKind.Object) return;
        foreach (var k in j.Keys) if (!k.StartsWith("_")) manifesto.Set(k, j.Get(k));
    }

    /// <summary>o manifesto tem este nome lógico?</summary>
    public static bool Tem(string nome) { return manifesto.Has(nome); }

    /// <summary>entrada crua do manifesto (JsonValue.Null se não houver)</summary>
    public static JsonValue Info(string nome) { return manifesto.Get(nome); }

    public static bool Existe(string caminho)
    {
        try
        {
            using var s = TitleContainer.OpenStream(caminho);
            return true;
        }
        catch (Exception)
        {
            return false;
        }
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

    public static JsonValue LerJson(string caminho)
    {
        var t = LerTexto(caminho);
        if (t == null) return null;
        return Json.Parse(t);
    }

    /// <summary>textura pelo nome lógico do manifesto (ou, sem entrada, pelo nome do arquivo)</summary>
    public static Texture2D Tex(string nome)
    {
        Texture2D t;
        if (texturas.TryGetValue(nome, out t)) return t;
        var e = manifesto.Get(nome);
        string img = e.IsNull ? nome : e.Get("image").AsString(nome);
        if (img.EndsWith(".png"))
        {
            t = Abrir(img.StartsWith("assets/") ? img : "assets/" + img);
        }
        else
        {
            t = Abrir("assets/" + img + ".png");
            if (t == null) t = Abrir("assets/tmp/" + img + ".png");
        }
        if (t == null)
        {
            Console.WriteLine("Imagem não encontrada: " + nome + " (" + img + ")");
            t = Pixel;
        }
        texturas[nome] = t;
        return t;
    }

    static Texture2D Abrir(string caminho)
    {
        try
        {
            using var s = TitleContainer.OpenStream(caminho);
            return Texture2D.FromStream(Gd, s);
        }
        catch (Exception)
        {
            return null;
        }
    }

    public static Folha F(string nome)
    {
        Folha f;
        if (folhas.TryGetValue(nome, out f)) return f;
        f = new Folha();
        f.Nome = nome;
        var d = manifesto.Get(nome);
        f.Dados = d;
        f.Tex = Tex(nome);
        f.W = d.Get("w").AsInt(f.Tex.Width);
        f.H = d.Get("h").AsInt(f.Tex.Height);
        f.Origem = new Vector2(d.Get("ox").AsFloat(f.W / 2), d.Get("oy").AsFloat(f.H - 1));
        var anims = d.Get("anims");
        if (anims.Kind == JsonKind.Object)
        {
            foreach (var k in anims.Keys)
            {
                var a = anims.Get(k);
                var fr = a.Get("frames");
                var an = new Anim();
                an.Frames = new int[fr.Count];
                for (int i = 0; i < fr.Count; i++) an.Frames[i] = fr.At(i).AsInt();
                an.Fps = a.Get("fps").AsFloat(8f);
                an.Loop = a.Get("loop").AsBool(true);
                f.Anims[k] = an;
            }
        }
        var reg = d.Get("regions");
        if (reg.Kind == JsonKind.Object)
            foreach (var k in reg.Keys)
            {
                var r = reg.Get(k);
                f.Regioes[k] = new Rectangle(r.At(0).AsInt(), r.At(1).AsInt(), r.At(2).AsInt(), r.At(3).AsInt());
            }
        folhas[nome] = f;
        return f;
    }

    public static void Ret(SpriteBatch sb, Rectangle r, Color c) { sb.Draw(Pixel, r, c); }
    public static void Ret(SpriteBatch sb, float x, float y, float w, float h, Color c) { sb.Draw(Pixel, new Rectangle((int)x, (int)y, (int)w, (int)h), c); }

    public static void Regiao(SpriteBatch sb, string folha, string regiao, Vector2 pos, Color c)
    {
        var f = F(folha);
        Rectangle r;
        if (f.Regioes.TryGetValue(regiao, out r)) sb.Draw(f.Tex, pos, r, c);
    }
}

/// <summary>toca animações de uma folha</summary>
public class Animador
{
    public Folha Folha;
    public string Nome = "";
    Anim atual;
    public float T;
    public float Velocidade = 1f;

    public Animador(string folha, string inicial)
    {
        Folha = Arte.F(folha);
        Tocar(inicial);
    }

    public void Tocar(string nome, bool reiniciar = false)
    {
        if (nome == Nome && !reiniciar) return;
        var a = Folha.Pega(nome);
        if (a == null) return;
        Nome = nome;
        atual = a;
        T = 0;
    }

    public void Atualizar(float dt) { T += dt * Velocidade; }

    public bool Acabou
    {
        get { return atual != null && !atual.Loop && T * atual.Fps >= atual.Frames.Length; }
    }

    public int Indice
    {
        get
        {
            if (atual == null) return 0;
            int n = (int)(T * atual.Fps);
            if (atual.Loop) n = n % atual.Frames.Length;
            else if (n >= atual.Frames.Length) n = atual.Frames.Length - 1;
            return n;
        }
    }

    public int Quadro { get { return atual == null ? 0 : atual.Frames[Indice]; } }

    public void Desenhar(SpriteBatch sb, Vector2 pos, bool espelhar, Color cor, float escalaX = 1f, float escalaY = 1f, float rot = 0f)
    {
        var fx = espelhar ? SpriteEffects.FlipHorizontally : SpriteEffects.None;
        var o = Folha.Origem;
        if (espelhar) o = new Vector2(Folha.W - 1 - o.X, o.Y);
        sb.Draw(Folha.Tex, new Vector2((float)Math.Round(pos.X), (float)Math.Round(pos.Y)), Folha.Quadro(Quadro), cor, rot, o, new Vector2(escalaX, escalaY), fx, 0f);
    }
}
