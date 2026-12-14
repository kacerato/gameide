using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

public enum TipoProjetil { Dardo, Abobora, Lufada }

/// <summary>dardo de palha (teleguiado), abóbora (parábola com dano em área) e lufada (empurra e desacelera)</summary>
public class Projetil
{
    public TipoProjetil Tipo;
    public Vector2 Pos, De, Ate, Dir;
    public Inimigo Alvo;
    public float Dano, Vel, T, Dur, Raio, Empurra, Lento, Percorrido, Alcance;
    public bool Fim;
    public Torre Dono;
    public HashSet<int> Atingidos;
    public float Rot;

    public static Projetil Dardo(Vector2 de, Inimigo alvo, float dano, float vel, Torre dono)
    {
        var p = new Projetil();
        p.Tipo = TipoProjetil.Dardo; p.Pos = de; p.Alvo = alvo; p.Ate = alvo.Centro; p.Dano = dano; p.Vel = vel; p.Dono = dono;
        return p;
    }

    public static Projetil Abobora(Vector2 de, Vector2 ate, float dano, float raio, float dur, Torre dono)
    {
        var p = new Projetil();
        p.Tipo = TipoProjetil.Abobora; p.De = de; p.Pos = de; p.Ate = ate; p.Dano = dano; p.Raio = raio; p.Dur = dur; p.Dono = dono;
        return p;
    }

    public static Projetil Lufada(Vector2 de, Vector2 mira, float dano, float empurra, float lento, float alcance, float vel, Torre dono)
    {
        var p = new Projetil();
        p.Tipo = TipoProjetil.Lufada; p.Pos = de; p.De = de; p.Dano = dano; p.Empurra = empurra; p.Lento = lento; p.Alcance = alcance; p.Vel = vel; p.Dono = dono;
        var d = mira - de;
        if (d.LengthSquared() < 0.01f) d = new Vector2(1, 0);
        d.Normalize();
        p.Dir = d;
        p.Atingidos = new HashSet<int>();
        return p;
    }

    public void Atualizar(float dt, Partida partida)
    {
        T += dt;
        switch (Tipo)
        {
            case TipoProjetil.Dardo:
                {
                    if (Alvo != null && Alvo.Vivo) Ate = Alvo.Centro;
                    var d = Ate - Pos;
                    float dist = d.Length();
                    float passo = Vel * dt;
                    Rot = (float)Math.Atan2(d.Y, d.X);
                    if (dist <= passo + 2f)
                    {
                        Fim = true;
                        if (Alvo != null && Alvo.Vivo)
                        {
                            partida.Ferir(Alvo, Dano, Dono);
                            if (Alvo.Def.Armadura > 0) { Particulas.Rajada("faiscas", Ate, 4, Rot * 57.3f + 180f); Som.Tocar("metal", 0.5f); }
                            else { Particulas.Rajada("palha", Ate, 3, Rot * 57.3f); Som.Tocar("acerto", 0.45f); }
                        }
                    }
                    else Pos += d / dist * passo;
                    break;
                }
            case TipoProjetil.Abobora:
                {
                    float t = Math.Min(1f, T / Dur);
                    var chao = Vector2.Lerp(De, Ate, t);
                    float altura = (float)Math.Sin(t * Math.PI) * (26f + Vector2.Distance(De, Ate) * 0.3f);
                    Pos = new Vector2(chao.X, chao.Y - altura);
                    Rot += dt * 9f;
                    if (t >= 1f)
                    {
                        Fim = true;
                        partida.Explodir(Ate, Raio, Dano, Dono);
                    }
                    break;
                }
            case TipoProjetil.Lufada:
                {
                    float passo = Vel * dt;
                    Pos += Dir * passo;
                    Percorrido += passo;
                    if (Percorrido >= Alcance) Fim = true;
                    int qtd = partida.Inimigos.Count;
                    for (int k = 0; k < qtd; k++)
                    {
                        var e = partida.Inimigos[k];
                        if (!e.Vivo || Atingidos.Contains(e.Id)) continue;
                        if (Vector2.DistanceSquared(e.Centro, Pos) > (e.Raio + 9) * (e.Raio + 9)) continue;
                        Atingidos.Add(e.Id);
                        e.Empurrar(Empurra);
                        e.Desacelerar(Lento, 1.6f);
                        partida.Ferir(e, Dano, Dono, true);
                    }
                    if ((int)(T * 30) % 3 == 0) Particulas.Rajada("vento", Pos, 1);
                    break;
                }
        }
    }

    public void Desenhar(SpriteBatch sb)
    {
        switch (Tipo)
        {
            case TipoProjetil.Dardo:
                Arte.Quadro(sb, Arte.F("dardo"), 0, Pos, Color.White, false, 1f, Rot);
                break;
            case TipoProjetil.Abobora:
                {
                    float t = Math.Min(1f, T / Dur);
                    var chao = Vector2.Lerp(De, Ate, t);
                    Arte.RegiaoC(sb, "ui", "sombra", chao, Color.White * (0.4f + t * 0.5f), 0.5f + t * 0.5f);
                    var f = Arte.F("abobora");
                    Arte.Quadro(sb, f, f.A("voa").QuadroEm(T), Pos, Color.White, false, 1f, 0f);
                    break;
                }
            case TipoProjetil.Lufada:
                {
                    var f = Arte.F("lufada");
                    float a = Math.Min(1f, (Alcance - Percorrido) / 20f);
                    Arte.Quadro(sb, f, f.A("voa").QuadroEm(T), Pos, Color.White * (0.85f * a), Dir.X < 0, 1f + Percorrido / Alcance * 0.4f);
                    break;
                }
        }
    }
}
