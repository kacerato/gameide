using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>base dos inimigos: vida, atordoamento, morte e dano por contato</summary>
public class Inimigo : Entidade
{
    public float Atordoado;
    public float TempoMorto;
    public int DanoContato = 1;
    public bool Contato = true;
    public string Nome = "inimigo";

    public override bool EhInimigo => !Morto;

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (Morto || Invuln > 0) return false;
        if (tipo == "contato") return false;
        Vida -= dano;
        Brilho = 0.12f;
        Invuln = 0.25f;
        Atordoado = 0.35f;
        Vx = dirX * (tipo == "explosao" ? 170f : 120f);
        Vy = UsaTiles ? -120f : Vy;
        Fx.Faiscas(Centro.X, Centro.Y, 5, new Color(255, 240, 200), 90f);
        Som.Tocar("inimigo_dano");
        if (Vida <= 0) Morrer(dirX);
        else AoLevarDano();
        return true;
    }

    protected virtual void AoLevarDano() { Anim.Tocar("hurt", true); }

    protected virtual void Morrer(float dirX)
    {
        Morto = true;
        TempoMorto = 0;
        Anim.Tocar("dead", true);
        Fx.Parar(0.07f);
        Fx.Tremer(2f, 0.15f);
        Fx.Poeira(X, Y, 6, 50f);
        Som.Tocar("inimigo_morre");
        Mundo.M.InimigoDerrotado(this);
    }

    /// <summary>morto: cai, pisca e some</summary>
    protected bool AtualizarMorto(float dt)
    {
        if (!Morto) return false;
        TempoMorto += dt;
        if (UsaTiles) { Vx *= 0.9f; Fisica(dt); }
        else { Vy += 500f * dt; Y += Vy * dt; X += Vx * dt; }
        Anim.Atualizar(dt);
        if (TempoMorto > 1.2f) Removido = true;
        return true;
    }

    protected void TemporizadoresBase(float dt)
    {
        if (Invuln > 0) Invuln -= dt;
        if (Brilho > 0) Brilho -= dt;
        if (Atordoado > 0) Atordoado -= dt;
    }

    protected void ChecarContato()
    {
        if (!Contato || Morto || Atordoado > 0) return;
        var r = Mundo.M.Rei;
        if (r.Morto) return;
        var a = Caixa;
        a.Inflate(-2, -2);
        if (Sobrepoe(a, r.Caixa)) r.Machucar(DanoContato, Math.Sign(r.X - X) == 0 ? 1 : Math.Sign(r.X - X));
    }

    public override void Desenhar(SpriteBatch sb)
    {
        if (Morto && TempoMorto > 0.8f && ((int)(TempoMorto * 20) % 2 == 0)) return;
        Anim.Desenhar(sb, new Vector2(X, Y), Dir < 0, CorDano());
    }
}

/// <summary>Porco de elmo: patrulha, avista o rei, se alerta e corre para dar uma porretada</summary>
public class Porco : Inimigo
{
    enum EstPorco { Patrulha, Alerta, Caca, Golpe, Volta }
    EstPorco estado = EstPorco.Patrulha;
    float t;
    bool bateu;
    float paraEm;

    public Porco(float x, float y, int dir)
    {
        X = x; Y = y; Dir = dir == 0 ? -1 : dir;
        CaixaDe("porco", 14, 14);
        Vida = 3;
        Nome = "porco";
        Anim = new Animador("porco", "walk");
    }

    public override void Atualizar(float dt)
    {
        TemporizadoresBase(dt);
        if (AtualizarMorto(dt)) return;
        t += dt;
        var rei = Mundo.M.Rei;
        float dx = rei.X - X, dy = rei.Y - Y;
        bool ve = !rei.Morto && Math.Abs(dx) < 120f && Math.Abs(dy) < 28f && (Math.Sign(dx) == Dir || Math.Abs(dx) < 40f) && S.Visao(Centro, rei.Centro);

        if (Atordoado > 0)
        {
            Fisica(dt);
            Anim.Atualizar(dt);
            return;
        }
        switch (estado)
        {
            case EstPorco.Patrulha:
                Vx = Dir * 28f;
                if (ParedeEm(X + Dir * (Lw / 2f + 2), Y - 6) || !ChaoEm(X + Dir * (Lw / 2f + 2), Y)) { Dir = -Dir; Vx = 0; }
                Anim.Tocar("walk");
                if (ve) { estado = EstPorco.Alerta; t = 0; Dir = Math.Sign(dx) == 0 ? Dir : Math.Sign(dx); Vy = -110f; Vx = 0; Mundo.M.Falar(this, "!", 0.6f); Som.Tocar("alerta"); }
                break;
            case EstPorco.Alerta:
                Vx = 0;
                Anim.Tocar("alert");
                if (t > 0.4f) { estado = EstPorco.Caca; t = 0; }
                break;
            case EstPorco.Caca:
                Dir = dx > 0 ? 1 : -1;
                Vx = Dir * 68f;
                Anim.Tocar("walk");
                Anim.Velocidade = 1.8f;
                if (ParedeEm(X + Dir * (Lw / 2f + 2), Y - 6) || !ChaoEm(X + Dir * (Lw / 2f + 2), Y)) Vx = 0;
                if (Math.Abs(dx) < 22f && Math.Abs(dy) < 20f) { estado = EstPorco.Golpe; t = 0; bateu = false; Vx = 0; Anim.Tocar("attack", true); }
                if (!ve && t > 1.5f) { estado = EstPorco.Volta; t = 0; paraEm = 0.8f; }
                if (ve) t = 0;
                break;
            case EstPorco.Golpe:
                Vx = 0;
                Anim.Velocidade = 1f;
                if (t > 0.28f && t < 0.42f && !bateu)
                {
                    var area = new Rectangle((int)(X + (Dir > 0 ? 4 : -22)), (int)(Y - 16), 18, 16);
                    if (Sobrepoe(area, rei.Caixa)) { rei.Machucar(1, Dir); bateu = true; }
                    if (t > 0.3f && !bateu) { Fx.Poeira(X + Dir * 14, Y, 2, 20f); bateu = true; }
                }
                if (t > 0.75f) { estado = ve ? EstPorco.Caca : EstPorco.Patrulha; t = 0; }
                break;
            case EstPorco.Volta:
                Vx = 0;
                Anim.Tocar("idle");
                Anim.Velocidade = 1f;
                if (t > paraEm) { estado = EstPorco.Patrulha; t = 0; }
                if (ve) { estado = EstPorco.Caca; t = 0; }
                break;
        }
        Fisica(dt);
        Anim.Atualizar(dt);
        ChecarContato();
    }
}

/// <summary>Porco bombardeiro: mantém distância e arremessa bombas acesas em arco (que o rei pode devolver)</summary>
public class PorcoBomba : Inimigo
{
    float recarga = 1.2f;
    float t;
    bool lancando;
    Bomba ultima;

    public PorcoBomba(float x, float y, int dir)
    {
        X = x; Y = y; Dir = dir == 0 ? -1 : dir;
        CaixaDe("porco_bomba", 14, 14);
        Vida = 2;
        Nome = "bombardeiro";
        Anim = new Animador("porco_bomba", "idle");
    }

    public override void Atualizar(float dt)
    {
        TemporizadoresBase(dt);
        if (AtualizarMorto(dt)) return;
        var rei = Mundo.M.Rei;
        float dx = rei.X - X, dy = rei.Y - Y;
        float dist = Math.Abs(dx);
        bool ve = !rei.Morto && dist < 180f && Math.Abs(dy) < 90f;
        if (Atordoado > 0) { Fisica(dt); Anim.Atualizar(dt); return; }
        recarga -= dt;
        Vx = 0;
        if (ve)
        {
            Dir = dx > 0 ? 1 : -1;
            // recua se o rei chega muito perto
            if (dist < 48f && !lancando)
            {
                float fuga = -Dir * 40f;
                if (!ParedeEm(X - Dir * (Lw / 2f + 2), Y - 6) && ChaoEm(X - Dir * (Lw / 2f + 2), Y)) Vx = fuga;
            }
        }
        if (lancando)
        {
            t += dt;
            if (t > 0.35f && ultima == null) Arremessar(rei);
            if (t > 0.6f) { lancando = false; Anim.Tocar("idle"); }
        }
        else if (ve && recarga <= 0 && (ultima == null || ultima.Removido) && dist > 28f)
        {
            lancando = true; t = 0; ultima = null;
            Anim.Tocar("attack", true);
        }
        if (!lancando) Anim.Tocar(Math.Abs(Vx) > 1 ? "walk" : "idle");
        Fisica(dt);
        Anim.Atualizar(dt);
        ChecarContato();
    }

    void Arremessar(Rei rei)
    {
        float tempo = 0.85f;
        float g = 700f;
        float ax = rei.X + rei.Vx * 0.2f - Dir * 12f - X;
        float ay = (rei.Y - 6) - (Y - 22);
        float vx = MathHelper.Clamp(ax / tempo, -170f, 170f);
        float vy = (ay - 0.5f * g * tempo * tempo) / tempo;
        vy = MathHelper.Clamp(vy, -330f, 50f);
        var b = new Bomba(X + Dir * 4, Y - 18, true, 3.2f);
        b.Lancar(vx, vy, false);
        b.Dono = this;
        Mundo.M.Adicionar(b);
        ultima = b;
        recarga = 2.6f;
        Som.Tocar("arremesso");
    }
}

/// <summary>Canhão: atira balas na direção em que aponta. Só é destruído por explosão ou bala rebatida</summary>
public class Canhao : Inimigo
{
    float recarga;
    public float Intervalo = 2.4f;
    public bool Sempre;
    float tAnim;

    public Canhao(float x, float y, int dir, float intervalo, bool sempre)
    {
        X = x; Y = y; Dir = dir == 0 ? -1 : dir;
        CaixaDe("canhao", 22, 16);
        Vida = 2;
        Intervalo = intervalo <= 0 ? 2.4f : intervalo;
        Sempre = sempre;
        recarga = Intervalo * 0.5f;
        Nome = "canhao";
        Contato = false;
        Anim = new Animador("canhao", "idle");
    }

    public override bool Solida => !Morto;

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (tipo == "martelo")
        {
            Brilho = 0.08f;
            Fx.Faiscas(X + Dir * 8, Y - 10, 4, new Color(200, 210, 230), 80f);
            return true; // o martelo só faz faísca: ferro demais
        }
        if (Morto || Invuln > 0) return false;
        Vida -= dano;
        Brilho = 0.15f;
        Invuln = 0.3f;
        Fx.Destrocos(X, Y - 10, 6, new Color(93, 99, 120));
        if (Vida <= 0)
        {
            Morto = true;
            Anim.Tocar("dead", true);
            Fx.Fumaca(X, Y - 10, 8);
            Fx.Tremer(3f, 0.2f);
            Som.Tocar("inimigo_morre");
            Mundo.M.InimigoDerrotado(this);
        }
        return true;
    }

    public override void Atualizar(float dt)
    {
        TemporizadoresBase(dt);
        if (Morto) { TempoMorto += dt; if ((int)(TempoMorto * 3) % 2 == 0 && Fx.Rnd.Next(8) == 0) Fx.Fumaca(X, Y - 12, 1); return; }
        var rei = Mundo.M.Rei;
        float dx = rei.X - X;
        bool alvo = Sempre || (!rei.Morto && Math.Sign(dx) == Dir && Math.Abs(dx) < 260f && Math.Abs(rei.Y - Y) < 70f);
        recarga -= dt;
        tAnim += dt;
        if (recarga <= 0 && alvo)
        {
            recarga = Intervalo;
            Anim.Tocar("fire", true);
            var b = new Bala(X + Dir * 17, Y - 10 + 4, Dir);
            Mundo.M.Adicionar(b);
            Fx.Fumaca(X + Dir * 18, Y - 10, 4);
            Fx.Tremer(1f, 0.08f);
            Som.Tocar("canhao");
        }
        if (Anim.Nome == "fire" && Anim.Acabou) Anim.Tocar("idle");
        Anim.Atualizar(dt);
    }

    public override void Desenhar(SpriteBatch sb)
    {
        Anim.Desenhar(sb, new Vector2(X, Y), Dir < 0, CorDano());
    }
}

/// <summary>Corvo de lata: voa em onda em volta do ninho e dá rasantes no rei</summary>
public class Corvo : Inimigo
{
    Vector2 casa;
    float t;
    bool rasante;
    Vector2 alvo;
    float tRasante;
    float raio;

    public Corvo(float x, float y, float raio)
    {
        X = x; Y = y;
        casa = new Vector2(x, y);
        this.raio = raio <= 0 ? 40f : raio;
        CaixaDe("corvo", 12, 10);
        Vida = 1;
        UsaTiles = false;
        Nome = "corvo";
        Anim = new Animador("corvo", "fly");
        t = Fx.R(0, 6);
    }

    public override void Atualizar(float dt)
    {
        TemporizadoresBase(dt);
        if (AtualizarMorto(dt)) return;
        t += dt;
        var rei = Mundo.M.Rei;
        if (Atordoado > 0) { X += Vx * dt; Vx *= 0.9f; Anim.Atualizar(dt); return; }
        if (!rasante)
        {
            var p = casa + new Vector2((float)Math.Sin(t * 1.3f) * raio, (float)Math.Sin(t * 2.6f) * 8f);
            Dir = p.X > X ? 1 : -1;
            X = MathHelper.Lerp(X, p.X, 4f * dt);
            Y = MathHelper.Lerp(Y, p.Y, 4f * dt);
            tRasante -= dt;
            float d = Vector2.Distance(Centro, rei.Centro);
            if (!rei.Morto && d < 100f && tRasante <= 0 && rei.Y > Y)
            {
                rasante = true;
                alvo = rei.Centro;
                tRasante = 0;
                Som.Tocar("corvo");
            }
        }
        else
        {
            tRasante += dt;
            var dirv = alvo - Centro;
            float len = dirv.Length();
            if (len > 2f && tRasante < 0.9f)
            {
                dirv.Normalize();
                X += dirv.X * 150f * dt;
                Y += dirv.Y * 150f * dt;
                Dir = dirv.X > 0 ? 1 : -1;
            }
            else
            {
                // volta para o ninho
                var v = casa - Centro;
                if (v.Length() < 6f) { rasante = false; tRasante = 1.8f; }
                else { v.Normalize(); X += v.X * 80f * dt; Y += v.Y * 80f * dt; }
            }
        }
        Anim.Atualizar(dt);
        ChecarContato();
    }

    protected override void AoLevarDano() { Anim.Tocar("hurt", true); }

    protected override void Morrer(float dirX)
    {
        base.Morrer(dirX);
        Vy = -60f;
        Fx.Destrocos(X, Y - 5, 5, new Color(138, 146, 168));
    }

    public override void Desenhar(SpriteBatch sb)
    {
        if (Morto && TempoMorto > 0.8f && ((int)(TempoMorto * 20) % 2 == 0)) return;
        Anim.Desenhar(sb, new Vector2(X, Y - 5), Dir < 0, CorDano());
    }
}
