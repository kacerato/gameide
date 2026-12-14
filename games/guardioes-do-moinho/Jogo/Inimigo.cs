using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>praga mecânica que anda pela rota (ou voa em linha reta) até o celeiro</summary>
public class Inimigo
{
    public InimigoDef Def;
    public Rota Rota;
    public float Dist, Vida, VidaMax;
    public Vector2 Pos;
    public float Atordoado, Lento, LentoFator, Flash, T, Morte;
    public bool Morto, Chegou, Espelhar;
    public float Altura;
    public int Id;
    static int contador;
    public float BarraVisivel;
    public float Empurrao;

    public Inimigo(InimigoDef d, Rota r, float multVida, float distInicial = 0f)
    {
        Def = d; Rota = r;
        VidaMax = Vida = d.Vida * multVida;
        Dist = distInicial;
        Pos = r.PosEm(Dist);
        Id = ++contador;
        T = (Id * 0.37f) % 1f;
        Altura = d.Voa ? 12f : 0f;
    }

    public bool Voa { get { return Def.Voa; } }
    public bool Vivo { get { return !Morto && !Chegou; } }
    /// <summary>quanto falta para chegar (para mirar no que está mais perto do celeiro)</summary>
    public float Falta { get { return Rota.Comprimento - Dist; } }
    public string Folha { get { return Def.Chefe ? "chefe_" + Def.Id : "inimigo_" + Def.Id; } }
    public Vector2 Centro { get { return Pos + new Vector2(0, -(Def.Chefe ? 12 : 6) - Altura); } }
    public float Raio { get { return Def.Chefe ? 12f : 6f; } }

    public void Atualizar(float dt)
    {
        T += dt;
        if (Flash > 0) Flash -= dt;
        if (BarraVisivel > 0) BarraVisivel -= dt;
        if (Atordoado > 0) { Atordoado -= dt; return; }
        float v = Def.Vel;
        if (Lento > 0) { Lento -= dt; v *= 1f - LentoFator; }
        if (Empurrao > 0)
        {
            float k = Math.Min(Empurrao, 90f * dt);
            Dist = Math.Max(0, Dist - k);
            Empurrao -= k;
        }
        else Dist += v * dt;
        var antes = Pos;
        Pos = Rota.PosEm(Dist);
        if (Voa) Pos = new Vector2(Pos.X, Pos.Y + (float)Math.Sin(T * 3f + Id) * 3f);
        if (Math.Abs(Pos.X - antes.X) > 0.01f && Empurrao <= 0) Espelhar = Pos.X < antes.X;
        if (Dist >= Rota.Comprimento) Chegou = true;
    }

    /// <summary>aplica dano já descontando a armadura; devolve o dano efetivo</summary>
    public float Ferir(float dano, bool ignoraArmadura = false)
    {
        float efetivo = ignoraArmadura ? dano : Math.Max(1f, dano - Def.Armadura);
        Vida -= efetivo;
        Flash = 0.08f;
        BarraVisivel = 2.5f;
        if (Vida <= 0) Morto = true;
        return efetivo;
    }

    public void Atordoar(float s)
    {
        if (Def.Chefe) s *= 0.35f;
        Atordoado = Math.Max(Atordoado, s);
    }

    public void Desacelerar(float fator, float s)
    {
        if (Def.Chefe) fator *= 0.5f;
        LentoFator = Math.Max(fator, Lento > 0 ? LentoFator : 0);
        Lento = Math.Max(Lento, s);
    }

    public void Empurrar(float px)
    {
        if (Def.Chefe) px *= 0.3f;
        else if (Voa) px *= 1.4f;
        Empurrao = Math.Max(Empurrao, px);
    }

    public void Desenhar(SpriteBatch sb, float relogio)
    {
        var f = Arte.F(Folha);
        // sombra no chão
        var sombra = Def.Chefe ? "sombra_g" : "sombra";
        Arte.RegiaoC(sb, "ui", sombra, Pos + new Vector2(0, -1), Color.White * (Voa ? 0.6f : 1f));
        var anda = f.A("anda");
        int q = Atordoado > 0 ? anda.Quadros[0] : anda.QuadroEm(T * (Lento > 0 ? 1f - LentoFator : 1f));
        var p = new Vector2((float)Math.Round(Pos.X), (float)Math.Round(Pos.Y - Altura));
        Color cor = Color.White;
        if (Lento > 0) cor = new Color(170, 215, 255);
        if (Def.Congela) cor = Color.White;
        Arte.Quadro(sb, f, q, p, cor, Espelhar);
        if (Flash > 0) Arte.Quadro(sb, f, f.A("branco").Quadros[0], p, Color.White * 0.85f, Espelhar);
        if (Atordoado > 0)
        {
            var tf = Arte.F("tonto");
            Arte.Quadro(sb, tf, tf.A("gira").QuadroEm(relogio), p + new Vector2(0, -(Def.Chefe ? 28 : 14)), Color.White);
        }
    }

    public void DesenharBarra(SpriteBatch sb)
    {
        if (Def.Chefe || BarraVisivel <= 0 || Vida >= VidaMax) return;
        int w = 12;
        var p = new Vector2((float)Math.Round(Pos.X - w / 2), (float)Math.Round(Pos.Y - Altura - 17));
        float a = Math.Min(1f, BarraVisivel * 2f);
        Arte.Ret(sb, p.X - 1, p.Y - 1, w + 2, 4, Texto.Contorno * a);
        Arte.Ret(sb, p.X, p.Y, w, 2, new Color(90, 30, 24) * a);
        Arte.Ret(sb, p.X, p.Y, (float)Math.Ceiling(w * Math.Max(0, Vida) / VidaMax), 2, (Vida / VidaMax > 0.4f ? new Color(120, 220, 90) : new Color(255, 180, 60)) * a);
    }
}
