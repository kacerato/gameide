using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

public enum Tile { Vazio, Solido, Plataforma, Escada, EscadaTopo, Espinho, EspinhoTeto, Rachado, Caixa }

/// <summary>objeto da cena (editor de cena da IDE): tipo, posição dos pés e propriedades</summary>
public class ObjDef
{
    public string Id = "";
    public string Nome = "";
    public string Tipo = "";
    public float X, Y, W, H;
    public JsonValue Props = JsonValue.Obj();

    public string P(string k, string def = "") { return Props.Get(k).AsString(def); }
    public int PInt(string k, int def = 0) { return Props.Get(k).AsInt(def); }
    public float PFloat(string k, float def = 0f) { return Props.Get(k).AsFloat(def); }
    public bool PBool(string k, bool def = false) { return Props.Get(k).AsBool(def); }
}

/// <summary>
/// Uma sala do castelo: rooms/&lt;id&gt;.tilemap.json (editor de tilemap: camadas "Fundo" e "Sólido")
/// + rooms/&lt;id&gt;.scene.json (editor de cena: entidades, portas, checkpoints, falas).
/// O tipo de cada tile da camada "Sólido" vem do índice dele no tileset (tabela TIPOS).
/// </summary>
public class Sala
{
    public const int T = 16;
    // índice local no tiles.png -> tipo (ver tools/README.md)
    static readonly Tile[] TIPOS = {
        Tile.Vazio, Tile.Solido, Tile.Solido, Tile.Solido, Tile.Plataforma, Tile.Escada, Tile.Espinho, Tile.Rachado,
        Tile.Caixa, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio,
        Tile.Solido, Tile.EspinhoTeto, Tile.EscadaTopo, Tile.Plataforma, Tile.Plataforma, Tile.Vazio, Tile.Solido, Tile.Vazio,
        Tile.Plataforma, Tile.Solido, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio, Tile.Vazio };

    public string Id;
    public string Nome = "";
    public int L, A; // largura e altura em tiles
    public int[] Fundo;
    public int[] Solid;
    public List<ObjDef> Objetos = new List<ObjDef>();
    public Color CorFundo = new Color(27, 20, 36);
    public string Fala = "";
    Tile[] tipos = TIPOS;
    bool sujo = true;
    RenderTarget2D alvo;
    Texture2D tiles;
    int colunasTileset = 8;

    public int LarguraPx => L * T;
    public int AlturaPx => A * T;

    public static Sala Carregar(string id)
    {
        var s = new Sala();
        s.Id = id;
        var mapa = Arte.LerJson("rooms/" + id + ".tilemap.json");
        if (mapa == null) throw new Exception("Sala não encontrada: rooms/" + id + ".tilemap.json");
        s.L = mapa.Get("width").AsInt(20);
        s.A = mapa.Get("height").AsInt(12);
        int first = 1;
        var tss = mapa.Get("tilesets");
        if (tss.Count > 0)
        {
            first = tss.At(0).Get("firstGid").AsInt(1);
            s.colunasTileset = tss.At(0).Get("columns").AsInt(8);
            s.LerPropriedades(tss.At(0));
        }
        s.Fundo = new int[s.L * s.A];
        s.Solid = new int[s.L * s.A];
        for (int i = 0; i < s.Fundo.Length; i++) { s.Fundo[i] = -1; s.Solid[i] = -1; }
        var camadas = mapa.Get("layers");
        for (int c = 0; c < camadas.Count; c++)
        {
            var cam = camadas.At(c);
            if (cam.Get("type").AsString() != "tile") continue;
            var dados = cam.Get("data");
            bool colisao = cam.Get("collision").AsBool();
            var destino = colisao ? s.Solid : s.Fundo;
            int n = Math.Min(dados.Count, destino.Length);
            for (int i = 0; i < n; i++)
            {
                int gid = dados.At(i).AsInt();
                if (gid > 0) destino[i] = gid - first;
            }
        }
        var props = mapa.Get("properties");
        s.Nome = props.Get("nome").AsString(id);
        s.Fala = props.Get("fala").AsString("");

        var cena = Arte.LerJson("rooms/" + id + ".scene.json");
        if (cena != null)
        {
            var layers = cena.Get("layers");
            for (int c = 0; c < layers.Count; c++)
            {
                var objs = layers.At(c).Get("objects");
                for (int i = 0; i < objs.Count; i++) s.LerObjeto(objs.At(i));
            }
        }
        return s;
    }

    /// <summary>
    /// Propriedades por tile do editor de tilemap (tileset.tileProperties: solid, platform, ladder, spike)
    /// + as do jogo (breakable: "explosao" | "martelo", ceiling: true). Sem elas vale a tabela TIPOS.
    /// </summary>
    void LerPropriedades(JsonValue ts)
    {
        var tp = ts.Get("tileProperties");
        if (tp.Kind != JsonKind.Object || tp.Count == 0) return;
        int n = Math.Max(ts.Get("tileCount").AsInt(TIPOS.Length), TIPOS.Length);
        tipos = new Tile[n];
        for (int i = 0; i < n; i++) tipos[i] = Tile.Vazio;
        foreach (var k in tp.Keys)
        {
            int idx;
            if (!int.TryParse(k, out idx) || idx < 0 || idx >= n) continue;
            var p = tp.Get(k);
            string quebra = p.Get("breakable").AsString("");
            Tile t = Tile.Vazio;
            if (p.Get("solid").AsBool()) t = Tile.Solido;
            if (p.Get("platform").AsBool()) t = Tile.Plataforma;
            if (p.Get("ladder").AsBool()) t = p.Get("platform").AsBool() ? Tile.EscadaTopo : Tile.Escada;
            if (p.Get("spike").AsBool()) t = p.Get("ceiling").AsBool() ? Tile.EspinhoTeto : Tile.Espinho;
            if (quebra == "explosao") t = Tile.Rachado;
            if (quebra == "martelo") t = Tile.Caixa;
            tipos[idx] = t;
        }
    }

    /// <summary>põe um tile na camada sólida (grade do chefe, por exemplo)</summary>
    public void Colocar(int tx, int ty, int local)
    {
        if (tx < 0 || ty < 0 || tx >= L || ty >= A) return;
        Solid[ty * L + tx] = local;
        sujo = true;
    }

    void LerObjeto(JsonValue o)
    {
        var props = o.Get("props");
        string tipo = props.Get("tipo").AsString("");
        if (tipo == "") return;
        var d = new ObjDef();
        d.Id = o.Get("id").AsString("");
        d.Nome = o.Get("name").AsString("");
        d.Tipo = tipo;
        d.X = o.Get("x").AsFloat();
        d.Y = o.Get("y").AsFloat();
        d.W = o.Get("width").AsFloat(16) * o.Get("scaleX").AsFloat(1);
        d.H = o.Get("height").AsFloat(16) * o.Get("scaleY").AsFloat(1);
        d.Props = props;
        Objetos.Add(d);
    }

    public Tile TipoEm(int tx, int ty)
    {
        if (tx < 0 || tx >= L) return Tile.Solido;
        if (ty < 0 || ty >= A) return Tile.Vazio;
        int v = Solid[ty * L + tx];
        if (v < 0 || v >= tipos.Length) return v < 0 ? Tile.Vazio : Tile.Solido;
        return tipos[v];
    }

    public static bool Bloqueia(Tile t) { return t == Tile.Solido || t == Tile.Rachado || t == Tile.Caixa; }

    /// <summary>ponto em pixels dentro de tile sólido (partículas, linhas de visão)</summary>
    public bool Solido(float x, float y)
    {
        int tx = (int)Math.Floor(x / T), ty = (int)Math.Floor(y / T);
        return Bloqueia(TipoEm(tx, ty));
    }

    public bool Quebrar(int tx, int ty)
    {
        if (tx < 0 || ty < 0 || tx >= L || ty >= A) return false;
        var t = TipoEm(tx, ty);
        if (t != Tile.Rachado && t != Tile.Caixa) return false;
        Solid[ty * L + tx] = -1;
        sujo = true;
        return true;
    }

    public void Remover(int idx) { if (idx >= 0 && idx < Solid.Length) { Solid[idx] = -1; sujo = true; } }

    /// <summary>linha de visão livre entre dois pontos (passos de meio tile)</summary>
    public bool Visao(Vector2 a, Vector2 b)
    {
        float d = Vector2.Distance(a, b);
        int n = (int)(d / 8f) + 1;
        for (int i = 1; i < n; i++)
        {
            var p = Vector2.Lerp(a, b, i / (float)n);
            if (Solido(p.X, p.Y)) return false;
        }
        return true;
    }

    /// <summary>desenha os tiles num render target (refeito só quando um bloco quebra)</summary>
    public void Preparar(SpriteBatch sb)
    {
        if (!sujo && alvo != null) return;
        if (tiles == null) tiles = Arte.Tex("castelo");
        if (alvo == null) alvo = new RenderTarget2D(Arte.Gd, Math.Max(1, LarguraPx), Math.Max(1, AlturaPx));
        var gd = Arte.Gd;
        gd.SetRenderTarget(alvo);
        gd.Clear(Color.Transparent);
        sb.Begin(samplerState: SamplerState.PointClamp);
        DesenharCamada(sb, Fundo, new Color(170, 160, 185));
        DesenharCamada(sb, Solid, Color.White);
        sb.End();
        gd.SetRenderTarget(null);
        sujo = false;
    }

    void DesenharCamada(SpriteBatch sb, int[] dados, Color cor)
    {
        int cols = colunasTileset;
        for (int ty = 0; ty < A; ty++)
            for (int tx = 0; tx < L; tx++)
            {
                int v = dados[ty * L + tx];
                if (v < 0) continue;
                sb.Draw(tiles, new Vector2(tx * T, ty * T), new Rectangle((v % cols) * T, (v / cols) * T, T, T), cor);
            }
    }

    public void Desenhar(SpriteBatch sb)
    {
        if (alvo != null) sb.Draw(alvo, Vector2.Zero, Color.White);
    }

    public void Liberar()
    {
        if (alvo != null) alvo.Dispose();
        alvo = null;
    }
}
