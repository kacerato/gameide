using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>
/// Base de tudo que se move na sala. (X, Y) = meio dos pés. Caixa de colisão Lw x Lh.
/// Colisão com tiles por eixo: primeiro X, depois Y; plataformas atravessáveis só por cima.
/// </summary>
public class Entidade
{
    public float X, Y, Vx, Vy;
    public int Lw = 12, Lh = 12;
    public int Dir = 1;
    public bool NoChao;
    public bool Removido;
    public bool Morto;
    public bool UsaTiles = true;
    public bool Atravessar; // ignora plataformas (descer por elas)
    public float Gravidade = 900f;
    public float QuedaMax = 320f;
    public float Invuln;
    public float Brilho; // pisca branco ao levar dano
    public Animador Anim;
    public ObjDef Def;
    public int Vida = 1;

    public float Esq => X - Lw / 2f;
    public float Dir2 => X + Lw / 2f;
    public float Topo => Y - Lh;
    public Vector2 Centro => new Vector2(X, Y - Lh / 2f);
    public Rectangle Caixa => new Rectangle((int)Math.Round(X - Lw / 2f), (int)Math.Round(Y - Lh), Lw, Lh);

    /// <summary>caixa de colisão: "caixa": [w, h] no manifesto da folha, senão o padrão do código</summary>
    protected void CaixaDe(string folha, int w, int h)
    {
        var c = Arte.Info(folha).Get("caixa");
        Lw = c.Count >= 2 ? c.At(0).AsInt(w) : w;
        Lh = c.Count >= 2 ? c.At(1).AsInt(h) : h;
    }

    public virtual bool EhInimigo => false;
    public virtual bool Solida => false;

    public virtual void Atualizar(float dt) { }
    public virtual void Desenhar(SpriteBatch sb) { }

    /// <summary>levou golpe: tipo = "martelo", "explosao", "bala", "espinho", "contato"</summary>
    public virtual bool Atingir(int dano, float dirX, string tipo) { return false; }

    public static bool Sobrepoe(Rectangle a, Rectangle b) { return a.Intersects(b); }

    public float Distancia(Entidade o) { return Vector2.Distance(Centro, o.Centro); }

    protected Sala S => Mundo.M.Sala;

    /// <summary>gravidade + movimento com colisão</summary>
    public void Fisica(float dt)
    {
        Vy += Gravidade * dt;
        if (Vy > QuedaMax) Vy = QuedaMax;
        MoverX(Vx * dt);
        MoverY(Vy * dt);
    }

    public bool MoverX(float dx)
    {
        if (dx == 0) return false;
        X += dx;
        if (!UsaTiles) return false;
        var s = S;
        int t0 = (int)Math.Floor((Y - Lh + 0.5f) / Sala.T);
        int t1 = (int)Math.Floor((Y - 0.5f) / Sala.T);
        if (dx > 0)
        {
            float borda = X + Lw / 2f;
            int tx = (int)Math.Floor((borda - 0.01f) / Sala.T);
            for (int ty = t0; ty <= t1; ty++)
                if (Sala.Bloqueia(s.TipoEm(tx, ty))) { X = tx * Sala.T - Lw / 2f; Vx = 0; return true; }
        }
        else
        {
            float borda = X - Lw / 2f;
            int tx = (int)Math.Floor(borda / Sala.T);
            for (int ty = t0; ty <= t1; ty++)
                if (Sala.Bloqueia(s.TipoEm(tx, ty))) { X = (tx + 1) * Sala.T + Lw / 2f; Vx = 0; return true; }
        }
        return false;
    }

    public bool MoverY(float dy)
    {
        NoChao = false;
        if (!UsaTiles) { Y += dy; return false; }
        var s = S;
        float antes = Y;
        Y += dy;
        int t0 = (int)Math.Floor((X - Lw / 2f + 0.5f) / Sala.T);
        int t1 = (int)Math.Floor((X + Lw / 2f - 0.5f) / Sala.T);
        if (dy >= 0)
        {
            int ty = (int)Math.Floor(Y / Sala.T);
            int tyAntes = (int)Math.Floor((antes - 0.01f) / Sala.T);
            for (int tx = t0; tx <= t1; tx++)
            {
                var t = s.TipoEm(tx, ty);
                bool bloqueia = Sala.Bloqueia(t);
                if (!bloqueia && !Atravessar && (t == Tile.Plataforma || t == Tile.EscadaTopo) && tyAntes < ty) bloqueia = true;
                if (bloqueia) { Y = ty * Sala.T; Vy = 0; NoChao = true; return true; }
            }
        }
        else
        {
            int ty = (int)Math.Floor((Y - Lh) / Sala.T);
            for (int tx = t0; tx <= t1; tx++)
                if (Sala.Bloqueia(s.TipoEm(tx, ty))) { Y = (ty + 1) * Sala.T + Lh; Vy = 0; return true; }
        }
        return false;
    }

    /// <summary>tem chão logo abaixo de um ponto (para inimigos não caírem de beiradas)</summary>
    public bool ChaoEm(float x, float y)
    {
        var t = S.TipoEm((int)Math.Floor(x / Sala.T), (int)Math.Floor((y + 1) / Sala.T));
        return Sala.Bloqueia(t) || t == Tile.Plataforma || t == Tile.EscadaTopo;
    }

    public bool ParedeEm(float x, float y)
    {
        return Sala.Bloqueia(S.TipoEm((int)Math.Floor(x / Sala.T), (int)Math.Floor(y / Sala.T)));
    }

    protected Color CorDano()
    {
        if (Brilho > 0) return new Color(255, 120, 120);
        return Color.White;
    }

    protected bool PiscarInvisivel()
    {
        return Invuln > 0 && ((int)(Invuln * 20) % 2 == 0);
    }
}
