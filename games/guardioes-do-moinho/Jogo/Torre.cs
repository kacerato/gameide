using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>espantalho-torre numa célula construível</summary>
public class Torre
{
    public TorreDef Def;
    public int Nivel;
    public int Cx, Cy;
    public Vector2 Pos;
    public float Recarga, T, Ataque, Pop;
    public int Investido;
    public bool Espelhar;
    public int Abates;

    public Torre(TorreDef d, int cx, int cy)
    {
        Def = d; Cx = cx; Cy = cy;
        Pos = new Vector2(cx * Mapa.T + 8, cy * Mapa.T + 14);
        Investido = d.Custo[0];
        Pop = 1f;
        Recarga = 0.3f;
        T = (cx * 0.7f + cy * 0.3f) % 2f;
    }

    public float Alcance { get { return Def.Alcance[Nivel]; } }
    public Vector2 Centro { get { return new Vector2(Pos.X, Pos.Y - 6); } }
    public int CustoMelhoria { get { return Nivel >= 2 ? 0 : Def.Custo[Nivel + 1]; } }
    public int Venda { get { return (int)(Investido * 0.7f); } }
    public string Folha { get { return "torre_" + Def.Id; } }

    public void Melhorar()
    {
        if (Nivel >= 2) return;
        Investido += CustoMelhoria;
        Nivel++;
        Pop = 1f;
    }

    bool PodeMirar(Inimigo e)
    {
        if (!e.Vivo) return false;
        if (e.Voa && !Def.Voadores) return false;
        return Vector2.DistanceSquared(e.Pos, Pos) <= Alcance * Alcance;
    }

    /// <summary>o que está mais perto do celeiro dentro do alcance</summary>
    Inimigo Alvo(List<Inimigo> inimigos)
    {
        Inimigo melhor = null;
        float falta = 999999f;
        foreach (var e in inimigos)
        {
            if (!PodeMirar(e)) continue;
            if (Def.Id == "sino" && e.Atordoado > 0.2f) continue;
            if (e.Falta < falta) { falta = e.Falta; melhor = e; }
        }
        return melhor;
    }

    public void Atualizar(float dt, Partida p)
    {
        T += dt;
        if (Pop > 0) Pop = Math.Max(0, Pop - dt * 4f);
        if (Ataque > 0) Ataque -= dt;
        Recarga -= dt;
        if (Recarga > 0) return;
        var alvo = Alvo(p.Inimigos);
        if (alvo == null) return;
        Recarga = Def.Cadencia[Nivel];
        Ataque = Def.Id == "moinho" ? 0.8f : 0.22f;
        Espelhar = alvo.Pos.X < Pos.X;
        float dano = Def.Dano[Nivel];
        switch (Def.Id)
        {
            case "arqueiro":
                p.Projeteis.Add(Projetil.Dardo(Centro + new Vector2(Espelhar ? -6 : 6, -2), alvo, dano, Def.VelProjetil, this));
                Som.Tocar("flecha", 0.55f);
                break;
            case "catapulta":
                {
                    // mira à frente: onde o alvo estará quando a abóbora cair
                    float voo = Def.VelProjetil * 0.75f;
                    float d = alvo.Dist + (alvo.Atordoado > 0 ? 0 : alvo.Def.Vel * voo * (alvo.Lento > 0 ? 1 - alvo.LentoFator : 1));
                    var destino = alvo.Rota.PosEm(Math.Min(d, alvo.Rota.Comprimento));
                    p.Projeteis.Add(Projetil.Abobora(Pos + new Vector2(Espelhar ? 4 : -4, -20), destino, dano, Def.Raio[Nivel], voo, this));
                    Som.Tocar("catapulta", 0.7f);
                    break;
                }
            case "sino":
                {
                    p.Aneis.Add(new Anel(Centro + new Vector2(0, -4), Alcance, 0.45f, new Color(255, 225, 120)));
                    int n = 0;
                    int qtd = p.Inimigos.Count;
                    for (int k = 0; k < qtd; k++)
                    {
                        var e = p.Inimigos[k];
                        if (!PodeMirar(e)) continue;
                        e.Atordoar(Def.Atordoa[Nivel]);
                        p.Ferir(e, dano, this);
                        n++;
                    }
                    Som.Tocar("sino", 0.8f, Nivel * 0.1f);
                    break;
                }
            case "moinho":
                p.Projeteis.Add(Projetil.Lufada(Centro + new Vector2(0, -4), alvo.Centro, dano, Def.Empurra[Nivel], Def.Lentidao[Nivel], Alcance + 10, Def.VelProjetil, this));
                Som.Tocar("sopro", 0.6f);
                break;
        }
    }

    public void Desenhar(SpriteBatch sb)
    {
        var f = Arte.F(Folha);
        string an = (Ataque > 0 ? "ataque" : "parado") + (Nivel + 1);
        var a = f.A(an);
        float t = Ataque > 0 ? (Def.Id == "moinho" ? T * 3f : 0f) : T;
        int q = a.QuadroEm(t);
        float s = 1f + Pop * 0.35f * (float)Math.Sin(Pop * 9f);
        var esc = new Vector2(1f / s, s);
        Arte.RegiaoC(sb, "ui", "sombra", Pos + new Vector2(0, 1), Color.White);
        var o = f.Origem;
        if (Espelhar) o = new Vector2(f.W - o.X, o.Y);
        sb.Draw(f.Tex, Pos, f.Quadro(q), Color.White, 0f, o, esc, Espelhar ? SpriteEffects.FlipHorizontally : SpriteEffects.None, 0f);
    }
}

/// <summary>onda circular que se expande (sino, impacto)</summary>
public class Anel
{
    public Vector2 Pos;
    public float Raio, Dur, T;
    public Color Cor;
    public Anel(Vector2 p, float r, float dur, Color c) { Pos = p; Raio = r; Dur = dur; Cor = c; }
}
