using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>
/// Bomba com pavio. Apagada ela é só um objeto que pode ser carregado; arremessada (pelo rei
/// ou por um porco) o pavio acende. O martelo rebate a bomba. A explosão quebra blocos rachados,
/// caixas, canhões e atinge todos por perto (inclusive o rei e outras bombas: reação em cadeia).
/// </summary>
public class Bomba : Entidade
{
    public bool Acesa;
    public float Pavio = 2.2f;
    public bool Carregada;
    public bool Explodindo;
    public Entidade Dono;
    float tChiado;
    float giro;

    public Bomba(float x, float y, bool acesa, float pavio = 2.2f)
    {
        X = x; Y = y;
        Lw = 10; Lh = 10;
        Acesa = acesa;
        Pavio = pavio;
        Anim = new Animador("bomba", acesa ? "lit" : "idle");
        Gravidade = 700f;
        QuedaMax = 360f;
    }

    public void Lancar(float vx, float vy, bool acender)
    {
        Vx = vx; Vy = vy;
        if (acender && !Acesa) { Acesa = true; Pavio = 1.7f; }
        giro = vx * 0.05f;
    }

    public override void Atualizar(float dt)
    {
        if (Acesa)
        {
            Pavio -= dt;
            Anim.Tocar(Pavio < 0.7f ? "fast" : "lit");
            tChiado -= dt;
            if (tChiado <= 0)
            {
                tChiado = 0.06f;
                var p = Fx.Nova(X + 3, Y - 11, Fx.R(-20, 20), Fx.R(-40, -10), new Color(255, 220, 120), 0.25f, 100f, 1f);
                p.CorFim = new Color(255, 80, 30, 0);
            }
            if (Pavio <= 0) { Mundo.M.Explodir(X, Y - 5, 34f, this); return; }
        }
        if (!Carregada)
        {
            float vyAntes = Vy;
            bool batX = false;
            Vy += Gravidade * dt;
            if (Vy > QuedaMax) Vy = QuedaMax;
            if (MoverX(Vx * dt)) batX = true;
            MoverY(Vy * dt);
            if (batX) Vx = -LastVx * 0.3f;
            if (NoChao)
            {
                if (vyAntes > 90f) { Vy = -vyAntes * 0.3f; Vx *= 0.45f; NoChao = false; Fx.Poeira(X, Y, 2, 20f); }
                Vx *= (float)Math.Pow(0.02, dt);
                if (Math.Abs(Vx) < 4f) Vx = 0;
            }
            LastVx = Vx;
            giro += Vx * dt * 0.08f;
        }
        Anim.Atualizar(dt);
    }

    float LastVx;

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (Carregada || Explodindo) return false;
        if (tipo == "martelo")
        {
            // rebatida: sai voando e acende
            Lancar(dirX * 230f, -130f, true);
            if (Pavio < 0.5f) Pavio = 0.5f;
            Dono = Mundo.M.Rei;
            return true;
        }
        if (tipo == "explosao") { if (!Acesa || Pavio > 0.12f) { Acesa = true; Pavio = 0.12f; } return true; }
        if (tipo == "bala") { Lancar(dirX * 160f, -120f, true); return true; }
        return false;
    }

    public override void Desenhar(SpriteBatch sb)
    {
        var cor = Color.White;
        Anim.Desenhar(sb, new Vector2(X, Y - 5), false, cor, 1f, 1f, Carregada ? 0f : giro);
    }
}

/// <summary>bala de canhão: voa reto; rebatida pelo martelo, volta e quebra blocos rachados</summary>
public class Bala : Entidade
{
    public bool Rebatida;
    float vida = 4f;

    public Bala(float x, float y, int dir)
    {
        X = x; Y = y;
        Lw = 8; Lh = 8;
        Dir = dir;
        Vx = dir * 135f;
        UsaTiles = false;
        Anim = new Animador("bala", "idle");
    }

    public override void Atualizar(float dt)
    {
        vida -= dt;
        X += Vx * dt;
        var c = Centro;
        if (Fx.Rnd.Next(3) == 0)
        {
            var p = Fx.Nova(c.X - Math.Sign(Vx) * 4, c.Y, 0, 0, Rebatida ? new Color(255, 160, 60) : new Color(130, 125, 145), 0.25f, 0f, 2f);
            p.CorFim = new Color(60, 50, 70, 0);
        }
        int tx = (int)Math.Floor((c.X + Math.Sign(Vx) * 4) / Sala.T), ty = (int)Math.Floor(c.Y / Sala.T);
        var t = S.TipoEm(tx, ty);
        if (Sala.Bloqueia(t) || vida <= 0)
        {
            if (t == Tile.Caixa || (Rebatida && t == Tile.Rachado)) Mundo.M.QuebrarTile(tx, ty);
            Estourar();
            return;
        }
        foreach (var e in Mundo.M.Entidades)
        {
            if (e == this || e.Removido || e.Morto) continue;
            if (e is Bala || e is Canhao && !Rebatida) continue;
            if (e == Mundo.M.Rei && Rebatida) continue;
            if (!Sobrepoe(Caixa, e.Caixa)) continue;
            if (e == Mundo.M.Rei) { Mundo.M.Rei.Machucar(1, Math.Sign(Vx)); Estourar(); return; }
            if (e is Bomba) { e.Atingir(1, Math.Sign(Vx), "bala"); Estourar(); return; }
            if (Rebatida && e.EhInimigo) { e.Atingir(2, Math.Sign(Vx), "bala"); Estourar(); return; }
        }
        Anim.Tocar(Rebatida ? "reflected" : "idle");
    }

    void Estourar()
    {
        Removido = true;
        var c = Centro;
        Fx.Faiscas(c.X, c.Y, 8, new Color(255, 200, 120), 90f);
        Fx.Fumaca(c.X, c.Y, 3);
        Fx.Tremer(1.5f, 0.1f);
        Som.Tocar("estouro");
    }

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (tipo != "martelo" || Rebatida) return false;
        Rebatida = true;
        Vx = dirX * 190f;
        vida = 4f;
        Fx.Parar(0.08f);
        Mundo.M.Falar(Mundo.M.Rei, "DE VOLTA!", 0.8f);
        return true;
    }

    public override void Desenhar(SpriteBatch sb)
    {
        Anim.Desenhar(sb, Centro, false, Color.White);
    }
}
