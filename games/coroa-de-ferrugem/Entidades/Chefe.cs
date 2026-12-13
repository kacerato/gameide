using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>onda de brasa que corre pelo chão depois do salto do chefe (pule por cima)</summary>
public class Onda : Entidade
{
    float vida = 1.6f;

    public Onda(float x, float y, int dir)
    {
        X = x; Y = y; Dir = dir;
        Lw = 10; Lh = 10;
        UsaTiles = false;
        Vx = dir * 150f;
    }

    public override void Atualizar(float dt)
    {
        vida -= dt;
        X += Vx * dt;
        if (vida <= 0 || ParedeEm(X + Dir * 6, Y - 4)) { Removido = true; Fx.Fumaca(X, Y - 4, 2); return; }
        if (Fx.Rnd.Next(2) == 0)
        {
            var p = Fx.Nova(X + Fx.R(-4, 4), Y - Fx.R(0, 6), Fx.R(-10, 10), Fx.R(-60, -20), new Color(255, 200, 90), 0.35f, 0f, Fx.R(1f, 2.5f));
            p.CorFim = new Color(200, 40, 30, 0);
        }
        var r = Mundo.M.Rei;
        if (!r.Morto && Sobrepoe(Caixa, r.Caixa)) r.Machucar(1, Dir);
    }

    public override void Desenhar(SpriteBatch sb)
    {
        float k = Math.Min(1f, vida * 2f);
        Arte.Ret(sb, X - 5, Y - 8, 10, 8, new Color(255, 120, 40) * (0.7f * k));
        Arte.Ret(sb, X - 3, Y - 11, 6, 11, new Color(255, 220, 120) * (0.8f * k));
    }
}

/// <summary>
/// Regente da Fornalha: o usurpador que tomou a coroa. Três fases pela vida:
///  1) investida pela sala; bate na parede e fica tonto (só aí o martelo fere);
///  2) + salto que solta ondas de brasa pelo chão (pule por cima) e fica tonto ao cair;
///  3) + chuva de bombas acesas (devolva as bombas nele!). Explosões sempre ferem.
/// </summary>
public class Chefe : Inimigo
{
    public enum EstChefe { Dormindo, Intro, Andar, Aviso, Investida, Tonto, Salto, Bombas, Morrendo }
    public EstChefe Estado = EstChefe.Dormindo;
    public int VidaMax = 16;
    float t;
    int proximo; // alterna golpes
    float alvoX;
    float tExplosao;
    public string NomeExibido = "REGENTE DA FORNALHA";

    public Chefe(float x, float y, int dir)
    {
        X = x; Y = y; Dir = dir == 0 ? -1 : dir;
        CaixaDe("chefe", 34, 40);
        Vida = VidaMax;
        Nome = "chefe";
        Contato = true;
        Anim = new Animador("chefe", "idle");
        QuedaMax = 500f;
    }

    public int Fase => Vida > 10 ? 1 : Vida > 5 ? 2 : 3;
    public bool Ativo => Estado != EstChefe.Dormindo && !Morto;
    bool Vulneravel => Estado == EstChefe.Tonto;

    public override bool EhInimigo => !Morto && Estado != EstChefe.Morrendo;

    public void Acordar()
    {
        if (Estado != EstChefe.Dormindo) return;
        Estado = EstChefe.Intro;
        t = 0;
        Mundo.M.Falar(this, "ESSA COROA FICA MELHOR EM MIM, VELHOTE.", 2.2f);
        Som.Tocar("chefe_risada");
    }

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (Morto || Estado == EstChefe.Morrendo || Estado == EstChefe.Dormindo || Estado == EstChefe.Intro) return false;
        if (Invuln > 0) return false;
        if (tipo == "martelo" && !Vulneravel)
        {
            Fx.Faiscas(X - Dir * 4, Y - 24, 8, new Color(255, 200, 120), 120f);
            Som.Tocar("blindado");
            var r = Mundo.M.Rei;
            r.Vx = Math.Sign(r.X - X) * 140f;
            return true;
        }
        if (tipo == "contato") return false;
        int faseAntes = Fase;
        Vida -= tipo == "martelo" ? 1 : dano;
        Brilho = 0.15f;
        Invuln = 0.35f;
        Fx.Parar(0.08f);
        Fx.Tremer(3f, 0.2f);
        Fx.Faiscas(Centro.X, Centro.Y, 12, new Color(255, 230, 160), 140f);
        Som.Tocar("chefe_dano");
        if (Vida <= 0) { Vida = 0; Morrer(dirX); return true; }
        if (Fase != faseAntes)
        {
            Mundo.M.Falar(this, Fase == 2 ? "AGORA EU FICO BRAVO!" : "QUEIME, REI DE LATA!", 1.6f);
            Fx.Piscar(new Color(255, 120, 40), 0.15f);
            Estado = EstChefe.Salto; t = 0; IniciarSalto();
        }
        return true;
    }

    protected override void Morrer(float dirX)
    {
        Estado = EstChefe.Morrendo;
        t = 0;
        Vx = 0;
        Contato = false;
        Anim.Tocar("hurt", true);
        Mundo.M.Falar(this, "NÃO... A FORNALHA... APAGA...", 2.4f);
        Som.Tocar("chefe_morre");
    }

    void IniciarSalto()
    {
        var r = Mundo.M.Rei;
        alvoX = MathHelper.Clamp(r.X, 40, S.LarguraPx - 40);
        float tempo = 0.9f;
        Vx = (alvoX - X) / tempo;
        Vy = -330f;
        Gravidade = 2 * 330f / tempo;
        Dir = Vx >= 0 ? 1 : -1;
        Anim.Tocar("attack", true);
        Som.Tocar("pulo_chefe");
    }

    public override void Atualizar(float dt)
    {
        if (Invuln > 0) Invuln -= dt;
        if (Brilho > 0) Brilho -= dt;
        t += dt;
        var rei = Mundo.M.Rei;
        float vel = Fase == 1 ? 175f : Fase == 2 ? 200f : 230f;
        switch (Estado)
        {
            case EstChefe.Dormindo:
                Anim.Tocar("idle");
                Fisica(dt);
                if (!rei.Morto && Math.Abs(rei.X - X) < 170f && Math.Abs(rei.Y - Y) < 60f) Mundo.M.IniciarChefe(this);
                break;
            case EstChefe.Intro:
                Vx = 0;
                Anim.Tocar("alert");
                Fisica(dt);
                if (t > 2.4f) { Estado = EstChefe.Andar; t = 0; }
                break;
            case EstChefe.Andar:
                Dir = rei.X > X ? 1 : -1;
                Vx = Dir * 40f;
                Anim.Tocar("walk");
                Gravidade = 900f;
                Fisica(dt);
                if (t > (Fase == 3 ? 0.6f : 1.0f))
                {
                    t = 0;
                    int golpe = proximo % (Fase == 1 ? 1 : Fase == 2 ? 2 : 3);
                    proximo++;
                    if (golpe == 0) { Estado = EstChefe.Aviso; Vx = 0; Anim.Tocar("alert", true); }
                    else if (golpe == 1) { Estado = EstChefe.Salto; IniciarSalto(); }
                    else { Estado = EstChefe.Bombas; Vx = 0; Anim.Tocar("attack", true); }
                }
                break;
            case EstChefe.Aviso:
                Vx = 0;
                Dir = rei.X > X ? 1 : -1;
                if (Fx.Rnd.Next(3) == 0) Fx.Poeira(X - Dir * 14, Y, 1, 40f);
                Fisica(dt);
                if (t > (Fase == 3 ? 0.45f : 0.7f)) { Estado = EstChefe.Investida; t = 0; Som.Tocar("investida"); }
                break;
            case EstChefe.Investida:
                Vx = Dir * vel;
                Anim.Tocar("attack");
                if (Fx.Rnd.Next(2) == 0) Fx.Poeira(X - Dir * 14, Y, 1, 30f);
                if (Fx.Rnd.Next(3) == 0) { var p = Fx.Nova(X - Dir * 10, Y - 30, -Dir * 30f, -20f, new Color(255, 160, 60), 0.3f, 0f, 2f); p.CorFim = new Color(120, 30, 20, 0); }
                Fisica(dt);
                if (ParedeEm(X + Dir * (Lw / 2f + 2), Y - 10))
                {
                    Estado = EstChefe.Tonto; t = 0; Vx = -Dir * 80f; Vy = -160f;
                    Fx.Tremer(5f, 0.35f);
                    Fx.Destrocos(X + Dir * 18, Y - 30, 10, new Color(110, 97, 133));
                    Som.Tocar("impacto");
                    // pedras caem do teto
                    for (int i = 0; i < 2 + Fase; i++) Mundo.M.Adicionar(new Pedra(Fx.R(40, S.LarguraPx - 40), 20f));
                }
                break;
            case EstChefe.Tonto:
                Vx *= 0.9f;
                Anim.Tocar("hurt");
                Fisica(dt);
                if (Fx.Rnd.Next(4) == 0) { var p = Fx.Nova(X + Fx.R(-10, 10), Y - Lh - 6, 0, -20f, new Color(255, 242, 176), 0.5f, 0f, 1f); p.CorFim = new Color(255, 242, 176, 0); }
                if (t > (Fase == 3 ? 1.6f : 2.2f)) { Estado = EstChefe.Andar; t = 0; }
                break;
            case EstChefe.Salto:
                Fisica(dt);
                if (NoChao && t > 0.2f)
                {
                    Gravidade = 900f;
                    Vx = 0;
                    Fx.Tremer(5f, 0.3f);
                    Fx.Poeira(X, Y, 12, 80f);
                    Som.Tocar("impacto");
                    Mundo.M.Adicionar(new Onda(X - 20, Y, -1));
                    Mundo.M.Adicionar(new Onda(X + 20, Y, 1));
                    Estado = EstChefe.Tonto; t = Fase == 3 ? 1.0f : 1.2f;
                }
                break;
            case EstChefe.Bombas:
                Vx = 0;
                Fisica(dt);
                if (t > 0.5f)
                {
                    for (int i = 0; i < 3; i++)
                    {
                        var b = new Bomba(X, Y - 46, true, 2.6f + i * 0.25f);
                        float vx = (rei.X - X) / 0.9f + (i - 1) * 55f;
                        b.Lancar(MathHelper.Clamp(vx, -220f, 220f), -260f, false);
                        b.Dono = this;
                        Mundo.M.Adicionar(b);
                    }
                    Som.Tocar("arremesso");
                    Estado = EstChefe.Tonto; t = 1.2f;
                }
                break;
            case EstChefe.Morrendo:
                Vx = 0;
                Fisica(dt);
                tExplosao -= dt;
                if (tExplosao <= 0)
                {
                    tExplosao = 0.22f;
                    float ex = X + Fx.R(-20, 20), ey = Y - Fx.R(8, 44);
                    Mundo.M.Adicionar(new Explosao(ex, ey));
                    Fx.Tremer(3f, 0.2f);
                    Som.Tocar("explosao", 0.6f);
                }
                if (t > 2.6f)
                {
                    Morto = true;
                    Removido = true;
                    Fx.Piscar(Color.White, 0.3f);
                    Fx.Tremer(6f, 0.5f);
                    Fx.Destrocos(X, Y - 20, 20, new Color(93, 99, 120));
                    Fx.Fumaca(X, Y - 20, 14);
                    Mundo.M.InimigoDerrotado(this);
                    Mundo.M.ChefeDerrotado(this);
                }
                break;
        }
        if (Estado != EstChefe.Morrendo && Estado != EstChefe.Dormindo && Estado != EstChefe.Intro && Estado != EstChefe.Tonto)
        {
            var a = Caixa; a.Inflate(-4, -4);
            if (!rei.Morto && Sobrepoe(a, rei.Caixa)) rei.Machucar(1, Math.Sign(rei.X - X) == 0 ? 1 : Math.Sign(rei.X - X));
        }
        Anim.Atualizar(dt);
    }

    public override void Desenhar(SpriteBatch sb)
    {
        var cor = CorDano();
        if (Estado == EstChefe.Morrendo && ((int)(t * 16) % 2 == 0)) cor = new Color(255, 160, 120);
        Anim.Desenhar(sb, new Vector2(X, Y), Dir < 0, cor);
    }
}

/// <summary>pedra que cai do teto quando o chefe bate na parede (sombra avisa onde cai)</summary>
public class Pedra : Entidade
{
    float espera = 0.6f;

    public Pedra(float x, float y)
    {
        X = x; Y = y;
        Lw = 10; Lh = 10;
        Gravidade = 700f;
    }

    public override void Atualizar(float dt)
    {
        if (espera > 0) { espera -= dt; return; }
        Fisica(dt);
        var r = Mundo.M.Rei;
        if (!r.Morto && Sobrepoe(Caixa, r.Caixa)) { r.Machucar(1, 0); Quebrar(); return; }
        if (NoChao) Quebrar();
    }

    void Quebrar()
    {
        Removido = true;
        Fx.Destrocos(X, Y - 5, 6, new Color(110, 97, 133));
        Som.Tocar("quebra", 0.6f);
    }

    public override void Desenhar(SpriteBatch sb)
    {
        // sombra no chão enquanto espera
        if (espera > 0)
        {
            float chao = Y;
            for (int i = 0; i < 20; i++) { if (ChaoEm(X, chao)) break; chao += Sala.T; }
            float k = 1f - espera / 0.6f;
            Arte.Ret(sb, X - 4 - 2 * k, (float)Math.Floor(chao / Sala.T) * Sala.T + Sala.T - 2, 8 + 4 * k, 2, new Color(0, 0, 0) * 0.5f);
            return;
        }
        Arte.Ret(sb, X - 5, Y - 10, 10, 10, new Color(84, 72, 103));
        Arte.Ret(sb, X - 5, Y - 10, 10, 2, new Color(139, 127, 160));
    }
}
