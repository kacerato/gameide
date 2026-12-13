using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>
/// Javali de ferro: blindado na frente. Avista o rei, raspa o chão e dispara numa investida;
/// ao bater na parede fica tonto. O martelo só fere tonto ou pelas costas; explosões sempre ferem.
/// </summary>
public class Javali : Inimigo
{
    enum EstJavali { Patrulha, Aviso, Investida, Tonto, Freando }
    EstJavali estado = EstJavali.Patrulha;
    float t;
    float tPoeira;

    public Javali(float x, float y, int dir)
    {
        X = x; Y = y; Dir = dir == 0 ? -1 : dir;
        CaixaDe("javali", 22, 16);
        Vida = 3;
        Nome = "javali";
        Anim = new Animador("javali", "walk");
    }

    public bool Vulneravel => estado == EstJavali.Tonto;

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (Morto) return false;
        if (tipo == "martelo" && !Vulneravel && Math.Sign(dirX) != Dir)
        {
            // pancada na blindagem: faísca e empurra o rei
            Fx.Faiscas(X + Dir * 10, Y - 10, 6, new Color(220, 230, 255), 100f);
            Som.Tocar("blindado");
            var r = Mundo.M.Rei;
            r.Vx = Math.Sign(r.X - X) * 120f;
            Brilho = 0.05f;
            return true;
        }
        bool ok = base.Atingir(dano, dirX, tipo);
        if (ok && !Morto && estado != EstJavali.Tonto) { estado = EstJavali.Patrulha; t = 0; }
        return ok;
    }

    protected override void AoLevarDano() { Anim.Tocar("hurt", true); }

    public override void Atualizar(float dt)
    {
        TemporizadoresBase(dt);
        if (AtualizarMorto(dt)) return;
        t += dt;
        var rei = Mundo.M.Rei;
        float dx = rei.X - X, dy = rei.Y - Y;
        bool ve = !rei.Morto && Math.Abs(dx) < 150f && Math.Abs(dy) < 24f && Math.Sign(dx) == Dir && S.Visao(Centro, rei.Centro);
        if (Atordoado > 0 && estado != EstJavali.Tonto) { Fisica(dt); Anim.Atualizar(dt); return; }
        Anim.Velocidade = 1f;
        switch (estado)
        {
            case EstJavali.Patrulha:
                Vx = Dir * 24f;
                Anim.Tocar("walk");
                if (Beirada()) { Dir = -Dir; Vx = 0; }
                if (ve) { estado = EstJavali.Aviso; t = 0; Vx = 0; Anim.Tocar("alert", true); Mundo.M.Falar(this, "GRUNF!", 0.6f); Som.Tocar("alerta"); }
                break;
            case EstJavali.Aviso:
                Vx = 0;
                tPoeira -= dt;
                if (tPoeira <= 0) { tPoeira = 0.1f; Fx.Poeira(X - Dir * 8, Y, 1, 30f); }
                if (t > 0.55f) { estado = EstJavali.Investida; t = 0; Som.Tocar("investida"); }
                break;
            case EstJavali.Investida:
                Vx = Dir * 165f;
                Anim.Tocar("attack");
                Anim.Velocidade = 1.5f;
                tPoeira -= dt;
                if (tPoeira <= 0) { tPoeira = 0.05f; Fx.Poeira(X - Dir * 8, Y, 1, 20f); }
                if (ParedeEm(X + Dir * (Lw / 2f + 2), Y - 6))
                {
                    estado = EstJavali.Tonto; t = 0; Vx = -Dir * 60f; Vy = -120f;
                    Fx.Tremer(3f, 0.2f); Fx.Faiscas(X + Dir * 12, Y - 10, 10, new Color(255, 220, 150), 140f);
                    Som.Tocar("impacto");
                    Mundo.M.Falar(this, "@#!", 1.0f);
                }
                else if (!ChaoEm(X + Dir * (Lw / 2f + 2), Y) || t > 2.2f) { estado = EstJavali.Freando; t = 0; }
                var r = Mundo.M.Rei;
                if (Sobrepoe(Caixa, r.Caixa)) r.Machucar(1, Dir);
                break;
            case EstJavali.Freando:
                Vx *= 0.85f;
                if (t > 0.4f) { Dir = -Dir; estado = EstJavali.Patrulha; t = 0; }
                break;
            case EstJavali.Tonto:
                Vx *= 0.9f;
                Anim.Tocar("hurt");
                if (Fx.Rnd.Next(6) == 0) { var p = Fx.Nova(X + Fx.R(-6, 6), Y - Lh - 4, 0, -20f, new Color(255, 242, 176), 0.4f, 0f, 1f); p.CorFim = new Color(255, 242, 176, 0); }
                if (t > 1.6f) { estado = EstJavali.Patrulha; t = 0; Dir = -Dir; }
                break;
        }
        Fisica(dt);
        Anim.Atualizar(dt);
        if (estado != EstJavali.Investida && estado != EstJavali.Tonto) ChecarContato();
    }

    bool Beirada()
    {
        return ParedeEm(X + Dir * (Lw / 2f + 2), Y - 6) || !ChaoEm(X + Dir * (Lw / 2f + 2), Y);
    }
}
