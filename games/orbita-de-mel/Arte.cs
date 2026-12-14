using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace OrbitaDeMel;

// Lê os dois formatos editados pelos painéis Atlas e Animação da GameIDE.
public class Folha
{
    public Texture2D Textura;
    Dictionary<string, Rectangle[]> quadros = new Dictionary<string, Rectangle[]>();
    Dictionary<string, float> ritmos = new Dictionary<string, float>();
    Dictionary<string, string> modos = new Dictionary<string, string>();

    static JsonValue Ler(string caminho)
    {
        using var arquivo = TitleContainer.OpenStream(caminho);
        using var leitor = new StreamReader(arquivo);
        return Json.Parse(leitor.ReadToEnd());
    }

    public Folha(GraphicsDevice gpu, string nome)
    {
        var anim = Ler("Content/" + nome + ".anim.json");
        var atlas = Ler(anim.Get("atlas").Text);
        using var arquivo = TitleContainer.OpenStream(atlas.Get("image").Text);
        Textura = Texture2D.FromStream(gpu, arquivo);
        var caixas = new Dictionary<string, Rectangle>();
        foreach (var q in atlas.Get("frames").Items)
        {
            caixas[q.Get("name").Text] = new Rectangle(q.Get("x").AsInt(), q.Get("y").AsInt(),
                                                       q.Get("w").AsInt(), q.Get("h").AsInt());
        }
        foreach (var c in anim.Get("clips").Items)
        {
            string id = c.Get("name").Text;
            var lista = c.Get("frames");
            var ciclo = new Rectangle[lista.Count];
            for (int i = 0; i < ciclo.Length; i++) ciclo[i] = caixas[lista.At(i).Text];
            if (ciclo.Length == 0) throw new InvalidDataException("Clipe sem quadros em " + nome + ".anim.json");
            quadros[id] = ciclo;
            ritmos[id] = c.Get("fps").AsFloat();
            modos[id] = c.Get("mode").Text;
        }
    }

    public static int Indice(int quadro, int total, string modo)
    {
        if (total < 2) return 0;
        if (modo == "once") return Math.Min(quadro, total - 1);
        if (modo == "pingpong")
        {
            int periodo = 2 * total - 2;
            int passo = quadro % periodo;
            return passo < total ? passo : periodo - passo;
        }
        return quadro % total;
    }

    public Rectangle Quadro(string id, float t)
    {
        var ciclo = quadros[id];
        return ciclo[Indice((int)(t * ritmos[id]), ciclo.Length, modos[id])];
    }
}

public class Arte
{
    const string Letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?+-.,:/<> ÁÉÍÓÚÊÂÃÕÇÀ";
    public static readonly Color Tinta = new Color(32,16,57);
    public static readonly Color Papel = new Color(255,247,213);
    public static readonly Color Ouro = new Color(255,205,53);
    public static readonly Color Doce = new Color(253,119,69);
    public static readonly Color Agua = new Color(98,255,217);
    public static readonly Color Rosa = new Color(255,133,150);
    public static readonly Color Ameixa = new Color(64,34,96);
    public static readonly Color Lilas = new Color(179,131,219);
    public SpriteBatch Lote;
    public Texture2D Logo, Folhas;
    public Texture2D[] Ceu = new Texture2D[3];
    public Folha Abelha, Flores;
    Texture2D pixel, fonte, icones;
    GraphicsDevice gpu;

    Texture2D Imagem(string nome)
    {
        using var fluxo = TitleContainer.OpenStream("Content/" + nome + ".png");
        return Texture2D.FromStream(gpu, fluxo);
    }

    public Arte(GraphicsDevice dispositivo)
    {
        gpu = dispositivo;
        Lote = new SpriteBatch(gpu);
        pixel = new Texture2D(gpu,1,1);
        pixel.SetData(new[] { Color.White });
        Logo = Imagem("logo");
        Ceu[0] = Imagem("estrelas");
        Ceu[1] = Imagem("oceano");
        Ceu[2] = Imagem("aurora");
        Folhas = Imagem("folhas");
        fonte = Imagem("fonte");
        icones = Imagem("icones");
        Abelha = new Folha(gpu, "abelha");
        Flores = new Folha(gpu, "flores");
    }

    public void Ret(int x, int y, int w, int h, Color c)
    {
        Lote.Draw(pixel, new Rectangle(x,y,w,h), c);
    }

    public void Marca(int id, int x, int y, float k = 1f)
    {
        Lote.Draw(icones, new Vector2(x,y), new Rectangle(id*24,0,24,24), Color.White,
                  0f, new Vector2(12,12), k, SpriteEffects.None, 0f);
    }

    public void Sprite(Folha folha, string id, float t, Vector2 centro, float k, float angulo=0f, bool inverter=false)
    {
        var q = folha.Quadro(id, t);
        var origem = new Vector2(q.Width/2f,q.Height/2f);
        Lote.Draw(folha.Textura, centro, q, Color.White, angulo, origem, k,
                  inverter ? SpriteEffects.FlipHorizontally : SpriteEffects.None, 0f);
    }

    public void Texto(string s, int x, int y, int k, Color cor, bool centro = true)
    {
        if (centro) x -= (s.Length * 6 - 1) * k / 2;
        for (int i=0; i<s.Length; i++)
        {
            int q = Letras.IndexOf(s[i]);
            if (q>=0 && s[i]!=' ')
                Lote.Draw(fonte, new Rectangle(x,y-3*k,5*k,12*k), new Rectangle(q*6,0,5,12), cor);
            x += k * 6;
        }
    }

    public void Brilho(int x,int y,int r,Color cor)
    {
        Ret(x-r,y,r*2+1,1,cor);
        Ret(x,y-r-1,1,r*2+3,cor);
        if (r>2) Ret(x-1,y-1,3,3,cor);
    }

    public void Caixa(int x,int y,int w,int h,Color cor,Color contorno)
    {
        Ret(x+4,y,w-8,h+2,Tinta);
        Ret(x,y+4,w,h-6,Tinta);
        Ret(x+5,y+1,w-10,h-2,contorno);
        Ret(x+1,y+5,w-2,h-10,contorno);
        Ret(x+6,y+3,w-12,h-6,cor);
        Ret(x+3,y+6,w-6,h-12,cor);
    }

    public void Botao(string rotulo, int x, int y, int largura, bool pressionado)
    {
        int p = pressionado ? 3 : 0;
        Caixa(x-largura/2, y-21+4, largura,44,Tinta, Tinta);
        Caixa(x-largura/2, y-21+p, largura,44, Doce, Tinta);
        int l = x-largura/2+4;
        Ret(l+3,y-17+p,largura-14,29,Ouro);
        Ret(l,y-14+p,largura-8,25,Ouro);
        Ret(l+4,y-16+p,largura-16,2,Papel);
        Ret(l+6,y-13+p,7,2,Papel);
        Texto(rotulo,x+7,y-8+p,2,Tinta);
        Ret(l+13,y-9+p,3,14,Tinta);
        Ret(l+16,y-7+p,3,10,Tinta);
        Ret(l+19,y-5+p,3,6,Tinta);
        Ret(l+22,y-3+p,2,2,Tinta);
    }
}
