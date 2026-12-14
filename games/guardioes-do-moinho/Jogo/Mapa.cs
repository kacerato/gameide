using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>uma rota: polilinha do spawn até a porta do celeiro, com distâncias acumuladas</summary>
public class Rota
{
    public string Nome;
    public List<Vector2> Pts = new List<Vector2>();
    public float[] Acum;
    public float Comprimento;

    public void Fechar()
    {
        Acum = new float[Pts.Count];
        float s = 0;
        for (int i = 1; i < Pts.Count; i++) { s += Vector2.Distance(Pts[i - 1], Pts[i]); Acum[i] = s; }
        Comprimento = s;
    }

    public Vector2 PosEm(float d)
    {
        if (d <= 0) return Pts[0];
        for (int i = 1; i < Pts.Count; i++)
            if (d <= Acum[i])
            {
                float seg = Acum[i] - Acum[i - 1];
                float t = seg > 0 ? (d - Acum[i - 1]) / seg : 0;
                return Vector2.Lerp(Pts[i - 1], Pts[i], t);
            }
        return Pts[Pts.Count - 1];
    }

    /// <summary>amostras a cada 2 px (posição e ângulo), para desenhar as setas sem recalcular a rota</summary>
    public Vector2[] Amostras;
    public float[] Angulos;

    public void Amostrar()
    {
        int n = (int)(Comprimento / 2f) + 1;
        Amostras = new Vector2[n];
        Angulos = new float[n];
        for (int i = 0; i < n; i++)
        {
            Amostras[i] = PosEm(i * 2f);
            var d = DirEm(i * 2f);
            Angulos[i] = (float)Math.Atan2(d.Y, d.X);
        }
    }

    public Vector2 DirEm(float d)
    {
        for (int i = 1; i < Pts.Count; i++)
            if (d <= Acum[i] || i == Pts.Count - 1)
            {
                var v = Pts[i] - Pts[i - 1];
                if (v.LengthSquared() > 0) v.Normalize();
                return v;
            }
        return new Vector2(1, 0);
    }
}

public class Spawn
{
    public Vector2 Pos;
    public string[] Rotas;
    public int Prox;
}

public class Decor
{
    public string Sprite;
    public Vector2 Pos;
    public float Fase;
}

/// <summary>
/// Mapa lido de maps/&lt;id&gt;.tilemap.json (editor de tilemap da IDE):
/// camada "Chão" com propriedades por tile (caminho, construivel, bloqueado),
/// camada de objetos "Rotas" (spawn, ponto, celeiro) e "Decoração".
/// </summary>
public class Mapa
{
    public const int T = 16;
    public const int Ext = 160, ExtBaixo = 80;
    public string Id, Nome, Estacao;
    public int L = 26, A = 14;
    public int[] Tiles;
    /// <summary>0 bloqueado, 1 caminho, 2 construível</summary>
    public int[] Tipo;
    public Torre[] Ocupado;
    public bool[] Trigo;
    public Texture2D Tileset;
    public Dictionary<string, Rota> Rotas = new Dictionary<string, Rota>();
    public List<Spawn> Spawns = new List<Spawn>();
    public Vector2 Celeiro;
    public string CeleiroSprite = "celeiro";
    public List<Decor> Decoracao = new List<Decor>();
    public RenderTarget2D Chao;
    public int Largura { get { return L * T; } }
    public int Altura { get { return A * T; } }

    public static Mapa Carregar(string id)
    {
        var m = new Mapa();
        m.Id = id;
        var j = Arte.LerJson("maps/" + id + ".tilemap.json");
        m.L = j["width"].Int(26); m.A = j["height"].Int(14);
        m.Nome = j["properties"]["nome"].S(Dados.NomeMapa(id));
        m.Estacao = j["properties"]["estacao"].S(id);
        var ts = j["tilesets"].Em(0);
        m.Tileset = Arte.Tex(ts["image"].S("assets/tiles-" + id + ".png"));
        int first = ts["firstGid"].Int(1);
        var props = ts["tileProperties"];
        int n = m.L * m.A;
        m.Tiles = new int[n]; m.Tipo = new int[n]; m.Ocupado = new Torre[n]; m.Trigo = new bool[n];
        var camadas = j["layers"];
        for (int c = 0; c < camadas.Qtd; c++)
        {
            var cam = camadas.Em(c);
            string tipo = cam["type"].S();
            if (tipo == "tile")
            {
                var d = cam["data"];
                for (int i = 0; i < n && i < d.Qtd; i++)
                {
                    int local = d.Em(i).Int() - first;
                    if (local < 0) continue;
                    m.Tiles[i] = local;
                    var p = props[local.ToString()];
                    if (p["caminho"].Bool()) m.Tipo[i] = 1;
                    else if (p["construivel"].Bool()) m.Tipo[i] = 2;
                    else m.Tipo[i] = 0;
                    m.Trigo[i] = local >= 20 && local < 24;
                }
            }
            else if (tipo == "object") m.LerObjetos(cam["objects"]);
        }
        return m;
    }

    void LerObjetos(Jv objs)
    {
        var pontos = new Dictionary<string, List<Jv>>();
        for (int i = 0; i < objs.Qtd; i++)
        {
            var o = objs.Em(i);
            var pos = new Vector2(o["x"].F(), o["y"].F());
            string tipo = o["type"].S();
            var pr = o["properties"];
            if (tipo == "spawn")
            {
                var s = new Spawn();
                s.Pos = pos;
                s.Rotas = pr["rotas"].S("A").Split(',');
                for (int k = 0; k < s.Rotas.Length; k++) s.Rotas[k] = s.Rotas[k].Trim();
                Spawns.Add(s);
            }
            else if (tipo == "ponto")
            {
                string r = pr["rota"].S("A");
                if (!pontos.ContainsKey(r)) pontos[r] = new List<Jv>();
                pontos[r].Add(o);
            }
            else if (tipo == "celeiro")
            {
                Celeiro = pos;
                CeleiroSprite = pr["sprite"].S("decor#celeiro").Replace("decor#", "");
            }
            else if (tipo == "decor")
            {
                var d = new Decor();
                d.Sprite = pr["sprite"].S("").Replace("decor#", "");
                d.Pos = pos;
                d.Fase = (pos.X * 0.37f + pos.Y * 0.11f) % 6.28f;
                Decoracao.Add(d);
            }
        }
        foreach (var k in pontos.Keys)
        {
            var lista = pontos[k];
            lista.Sort((a, b) => a["properties"]["ordem"].Int().CompareTo(b["properties"]["ordem"].Int()));
            var r = new Rota();
            r.Nome = k;
            foreach (var s in Spawns)
                if (Array.IndexOf(s.Rotas, k) >= 0)
                {
                    // entra andando de fora da tela, pelo campo estendido
                    if (s.Pos.X <= T) r.Pts.Add(new Vector2(-40, s.Pos.Y));
                    else if (s.Pos.Y <= T) r.Pts.Add(new Vector2(s.Pos.X, -18));
                    else if (s.Pos.X >= Largura - T) r.Pts.Add(new Vector2(Largura + 40, s.Pos.Y));
                    r.Pts.Add(s.Pos);
                    break;
                }
            foreach (var o in lista) r.Pts.Add(new Vector2(o["x"].F(), o["y"].F()));
            r.Pts.Add(Celeiro);
            r.Fechar();
            r.Amostrar();
            Rotas[k] = r;
        }
    }

    /// <summary>rota que um inimigo voador segue: reta do spawn ao celeiro</summary>
    public Rota RotaAerea(Spawn s)
    {
        var r = new Rota();
        r.Nome = "ar";
        var ini = s.Pos;
        if (ini.X <= T) ini = new Vector2(-40, ini.Y);
        else if (ini.Y <= T) ini = new Vector2(ini.X, -18);
        r.Pts.Add(ini);
        r.Pts.Add(Celeiro + new Vector2(0, -14));
        r.Fechar();
        return r;
    }

    public bool Dentro(int cx, int cy) { return cx >= 0 && cy >= 0 && cx < L && cy < A; }
    public int Idx(int cx, int cy) { return cy * L + cx; }
    public Rectangle Fonte(int local) { return new Rectangle((local % 8) * T, (local / 8) * T, T, T); }
    public Vector2 CentroCelula(int cx, int cy) { return new Vector2(cx * T + T / 2, cy * T + T / 2); }

    /// <summary>desenha o chão uma vez num render target, já com o campo estendido para além das bordas</summary>
    public void PrepararChao(GraphicsDevice gd, SpriteBatch sb)
    {
        if (Chao != null) return;
        int w = Largura + Ext * 2, h = Altura + ExtBaixo;
        Chao = new RenderTarget2D(gd, w, h);
        gd.SetRenderTarget(Chao);
        gd.Clear(Color.Transparent);
        sb.Begin(samplerState: SamplerState.PointClamp);
        int cols = w / T, lins = h / T;
        int extCols = Ext / T;
        for (int y = 0; y < lins; y++)
            for (int x = 0; x < cols; x++)
            {
                int mx = x - extCols, my = y;
                int cx = Math.Max(0, Math.Min(L - 1, mx)), cy = Math.Max(0, Math.Min(A - 1, my));
                int local = Tiles[Idx(cx, cy)];
                bool fora = mx != cx || my != cy;
                // fora do mapa: construível vira trigal, para não parecer jogável
                if (fora && local >= 16 && local < 20) local = 20 + ((x * 7 + y * 3) % 4);
                if (fora && local >= 24) local = 20 + ((x * 5 + y) % 4);
                if (fora && local < 16)
                {
                    // caminho que sai pela borda continua só no eixo da saída
                    bool horiz = mx != cx && my == cy, vert = my != cy && mx == cx;
                    if (!(horiz && (local & 10) != 0) && !(vert && (local & 5) != 0)) local = 20 + ((x * 5 + y) % 4);
                    else if (horiz) local = 10;
                    else local = 5;
                }
                else if (fora && local >= 20 && local < 24) local = 20 + ((x * 7 + y * 3) % 4);
                sb.Draw(Tileset, new Vector2(x * T, y * T), Fonte(local), Color.White);
            }
        sb.End();
        gd.SetRenderTarget(null);
    }

    /// <summary>miniatura de 2 px por célula (seleção de campos), ampliada sem borrar</summary>
    public RenderTarget2D Mini;

    public void PrepararMini(GraphicsDevice gd, SpriteBatch sb)
    {
        if (Mini != null) return;
        Color caminho, lote, trigo, relva, agua;
        if (Estacao == "inverno") { caminho = new Color(184, 164, 144); lote = new Color(216, 208, 192); trigo = new Color(214, 224, 236); relva = new Color(236, 242, 248); agua = new Color(160, 206, 232); }
        else if (Estacao == "outono") { caminho = new Color(180, 128, 88); lote = new Color(236, 200, 136); trigo = new Color(226, 152, 52); relva = new Color(176, 166, 72); agua = new Color(90, 162, 200); }
        else { caminho = new Color(200, 154, 104); lote = new Color(239, 216, 152); trigo = new Color(236, 184, 72); relva = new Color(124, 188, 72); agua = new Color(95, 182, 232); }
        Mini = new RenderTarget2D(gd, L * 2, A * 2);
        gd.SetRenderTarget(Mini);
        gd.Clear(trigo);
        sb.Begin(samplerState: SamplerState.PointClamp);
        for (int i = 0; i < Tiles.Length; i++)
        {
            int t = Tiles[i];
            Color c = t < 16 ? caminho : t < 20 ? lote : t < 24 ? trigo : t == 28 ? agua : relva;
            if (t >= 20 && t < 24 && ((i % L) + (i / L)) % 2 == 0) c = Color.Lerp(c, Color.Black, 0.06f);
            Arte.Ret(sb, (i % L) * 2, (i / L) * 2, 2, 2, c);
        }
        Arte.Ret(sb, (int)(Celeiro.X / 8) - 3, (int)(Celeiro.Y / 8) - 5, 6, 5, new Color(208, 72, 58));
        foreach (var d in Decoracao)
            if (d.Sprite.StartsWith("moinho")) Arte.Ret(sb, (int)(d.Pos.X / 8) - 1, (int)(d.Pos.Y / 8) - 6, 2, 6, new Color(241, 232, 214));
        foreach (var sp in Spawns) Arte.Ret(sb, (int)(sp.Pos.X / 8) - 1, (int)(sp.Pos.Y / 8) - 1, 2, 2, new Color(255, 80, 64));
        sb.End();
        gd.SetRenderTarget(null);
    }

    public void Descartar()
    {
        if (Chao != null) { Chao.Dispose(); Chao = null; }
    }
}
