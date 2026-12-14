using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;

namespace OrbitaDeMel;

public enum Tela { Titulo, Jardim, Pausa, Resgate, Etapa, Final }
public enum Movimento { Orbita, Decolagem, Florindo, Retorno }

// A mesma trajetória serve à mira, à animação de voo e à colisão com a flor.
public class Voo
{
    public const int Etapas = 3;
    public const float Raio = 51f;
    public const float Passo = 1f / 60f;
    public Tela Cena = Tela.Titulo;
    public Movimento Modo;
    public int Fase, Atual, Energia, Pontos, Precisos;
    public float Tempo, Idade, Angulo, Distancia, Erro, Diferenca, Pulso, VooT;
    public bool Alinhou, Segurando, Perfeito, Acertou;
    public Vector2 Lua, Direcao, Alvo, Origem;
    public Vector2[] Flores;
    public string Nome = "";
    public string Som = "";
    public int Ultima => Flores.Length - 1;
    public int Proxima => Math.Min(Ultima, Atual + 1);
    public float Tolerancia => 36f - 4f * Fase;
    public float EscalaFlor => 0.94f - Fase * 0.08f;
    public int Valor => Perfeito ? 150 : 100;

    Vector2 partida, fim;
    float duracao, instante;
    int basePontos, basePrecisos;
    bool aguardaSoltar;

    public void Comecar(int fase)
    {
        if (fase == 0)
        {
            Pontos = 0;
            Precisos = 0;
        }
        Fase = fase;
        basePontos = Pontos;
        basePrecisos = Precisos;
        Energia = 3;
        Atual = 0;
        Tempo = 0;
        Idade = 0;
        Pulso = 0;
        if (fase == 0)
        {
            Nome = "CAMPO SOLAR";
            Flores = new Vector2[] {
                new Vector2(94,212), new Vector2(239,117),
                new Vector2(389,229), new Vector2(536,137) };
        }
        else if (fase == 1)
        {
            Nome = "MAR DE ÍRIS";
            Flores = new Vector2[] {
                new Vector2(92,222), new Vector2(192,110), new Vector2(311,220),
                new Vector2(427,115), new Vector2(545,218) };
        }
        else
        {
            Nome = "COROA DE MEL";
            Flores = new Vector2[] {
                new Vector2(90,118), new Vector2(252,113), new Vector2(169,234),
                new Vector2(372,235), new Vector2(456,112), new Vector2(553,225) };
        }
        Cena = Tela.Jardim;
        Som = "partida";
        Orbitar();
    }

    public Vector2 Centro(int i, float quando)
    {
        Vector2 centro = Flores[i];
        float onda = quando * (0.94f + Fase * 0.15f) + i * 1.75f;
        float altura = 3f + Fase * 4f;
        return centro + new Vector2(Fase * 4f * MathF.Cos(onda), altura * MathF.Sin(onda));
    }

    void Orbitar()
    {
        Modo = Movimento.Orbita;
        VooT = 0;
        instante = Tempo;
        Segurando = false;
        Alvo = Centro(Proxima, Tempo);
        Origem = Centro(Atual, Tempo);
        var d = Alvo - Origem;
        Angulo = MathF.Atan2(d.Y, d.X) - Sentido() * (1.76f + (Atual % 3) * 0.24f);
        Mira();
    }

    int Sentido()
    {
        return (Atual + Fase) % 2 == 0 ? 1 : -1;
    }

    void Mira()
    {
        Origem = Centro(Atual, Tempo);
        Direcao = new Vector2(MathF.Cos(Angulo), MathF.Sin(Angulo));
        Lua = Origem + Direcao * Raio;
        duracao = Vector2.Distance(Origem, Centro(Proxima, Tempo)) / 336f;
        Alvo = Centro(Proxima, Tempo + duracao);
        var d = Alvo - Origem;
        Distancia = d.Length();
        float frente = Vector2.Dot(Direcao, d);
        float lateral = Direcao.X * d.Y - Direcao.Y * d.X;
        Erro = MathF.Abs(lateral);
        Diferenca = MathF.Atan2(lateral, frente) * Sentido();
        Alinhou = frente > 0 && Erro <= Tolerancia;
    }

    void Lancar()
    {
        Modo = Movimento.Decolagem;
        instante = Tempo;
        Acertou = Alinhou;
        Perfeito = Acertou && Erro < 10f;
        partida = Lua;
        fim = Origem + Direcao * Distancia;
        if (!Acertou)
        {
            fim = Lua + Direcao * 210f;
            duracao = .51f;
        }
        Segurando = false;
        Som = "voo";
    }

    void Aterrissar()
    {
        Modo = Movimento.Florindo;
        instante = Tempo;
        Atual++;
        Pontos += Valor;
        if (Perfeito) Precisos++;
        Pulso = 1;
        Som = Perfeito ? "perfeito" : "pouso";
    }

    public void Pausar()
    {
        if (Cena == Tela.Jardim || Cena == Tela.Pausa)
        {
            Cena = Cena == Tela.Jardim ? Tela.Pausa : Tela.Jardim;
            Segurando = false;
            aguardaSoltar = true;
            Som = "toque";
        }
    }

    public void Acao()
    {
        if (Cena == Tela.Titulo || Cena == Tela.Final) Comecar(0);
        else if (Cena == Tela.Etapa) Comecar(Fase + 1);
        else if (Cena == Tela.Pausa) Pausar();
        else if (Cena == Tela.Resgate)
        {
            Pontos = basePontos;
            Precisos = basePrecisos;
            Comecar(Fase);
        }
        aguardaSoltar = true;
    }

    public void Atualizar(float dt, bool pressionando)
    {
        if (Cena == Tela.Pausa) return;
        Idade += dt;
        if (!pressionando) aguardaSoltar = false;
        if (Cena != Tela.Jardim) return;
        Tempo += dt;
        Pulso = MathF.Max(0f, Pulso - dt * 1.32f);
        float t = Tempo - instante;
        if (Modo == Movimento.Orbita)
        {
            bool antes = Segurando;
            Segurando = pressionando && !aguardaSoltar;
            if (antes && !Segurando)
            {
                Lancar();
                return;
            }
            float ritmo = (1.78f + Fase * .29f) * (Segurando ? .33f : 1f);
            if (Alinhou) ritmo *= .61f;
            Angulo += Sentido() * ritmo * dt;
            Mira();
        }
        else if (Modo == Movimento.Decolagem)
        {
            VooT = MathF.Min(1f, t / duracao);
            float u = VooT * VooT * (3f - 2f * VooT);
            Lua = Vector2.Lerp(partida, fim, VooT);
            if (Acertou) Lua = Vector2.Lerp(Lua, Alvo, u * u);
            if (VooT >= 1 || Lua.X < -8 || Lua.Y < -8 || Lua.X > 648 || Lua.Y > 368)
            {
                if (Acertou) Aterrissar();
                else
                {
                    Modo = Movimento.Retorno;
                    instante = Tempo;
                    partida = Lua;
                    Energia--;
                    Som = "falha";
                }
            }
        }
        else if (Modo == Movimento.Retorno)
        {
            float v = MathF.Min(1, t / .62f);
            Lua = Vector2.Lerp(partida, Centro(Atual, Tempo), v*v);
            if (v >= 1)
            {
                if (Energia == 0)
                {
                    Cena = Tela.Resgate;
                    Idade = 0;
                }
                else Orbitar();
            }
        }
        else
        {
            Lua = Centro(Atual, Tempo) - new Vector2(0, 49f * MathF.Min(1,t*4));
            if (Atual == Ultima)
            {
                if (t > .8f)
                {
                    Cena = Fase == Etapas - 1 ? Tela.Final : Tela.Etapa;
                    Som = "vitoria";
                    Idade = 0;
                }
            }
            else if (t > .40f) Orbitar();
        }
    }
}
