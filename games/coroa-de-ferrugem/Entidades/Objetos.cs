using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>moeda, coração ou chave: some ao ser tocado (e fica lembrado no save)</summary>
public class Item : Entidade
{
    public string Tipo;
    public string Chave; // id persistente
    float t;
    float baseY;
    public bool Cai; // saiu de um inimigo: tem física e some com o tempo
    float vidaSolta = 8f;

    public Item(string tipo, float x, float y, string chave)
    {
        Tipo = tipo; X = x; Y = y; baseY = y; Chave = chave;
        Lw = 10; Lh = 10;
        Anim = new Animador("itens", tipo);
        t = Fx.R(0, 3);
        UsaTiles = true;
    }

    public override void Atualizar(float dt)
    {
        t += dt;
        Anim.Atualizar(dt);
        if (Cai)
        {
            Gravidade = 600f;
            Fisica(dt);
            if (NoChao) Vx *= 0.8f;
            vidaSolta -= dt;
            if (vidaSolta <= 0) Removido = true;
        }
        var rei = Mundo.M.Rei;
        if (rei.Morto) return;
        if (Cai && vidaSolta > 7.7f) return;
        if (Sobrepoe(Caixa, rei.Caixa)) Mundo.M.Coletar(this);
    }

    public override void Desenhar(SpriteBatch sb)
    {
        if (Cai && vidaSolta < 2f && ((int)(vidaSolta * 10) % 2 == 0)) return;
        float oy = Cai ? 0 : (float)Math.Sin(t * 3f) * 2f;
        Anim.Desenhar(sb, new Vector2(X, Y - 5 + oy), false, Color.White);
    }
}

/// <summary>bandeira de checkpoint: ao tocar, sobe, cura e salva</summary>
public class Bandeira : Entidade
{
    public bool Alta;
    public string Nome;

    public Bandeira(float x, float y, string nome, bool alta)
    {
        X = x; Y = y; Nome = nome; Alta = alta;
        Lw = 14; Lh = 30;
        UsaTiles = false;
        Anim = new Animador("bandeira", alta ? "alta" : "baixa");
    }

    public override void Atualizar(float dt)
    {
        Anim.Atualizar(dt);
        var rei = Mundo.M.Rei;
        if (Alta || rei.Morto) return;
        if (Sobrepoe(Caixa, rei.Caixa))
        {
            Alta = true;
            Anim.Tocar("alta", true);
            Mundo.M.Checkpoint(this);
        }
    }

    public override void Desenhar(SpriteBatch sb)
    {
        Anim.Desenhar(sb, new Vector2(X, Y), false, Color.White);
    }
}

/// <summary>porta entre salas. tipo: normal, trancada (gasta uma chave) ou saida (fim da fase)</summary>
public class Porta : Entidade
{
    public string Nome;
    public string Destino;
    public string Alvo;
    public string Tipo;
    public bool Aberta;
    public float Anima;

    public Porta(ObjDef d)
    {
        Def = d;
        X = d.X; Y = d.Y;
        Nome = d.Nome;
        Destino = d.P("destino");
        Alvo = d.P("alvo");
        Tipo = d.P("porta", "normal");
        Lw = 20; Lh = 32;
        UsaTiles = false;
        Anim = new Animador("porta", Tipo == "trancada" ? "trancada" : Tipo == "saida" ? "saida" : "fechada");
    }

    public override void Atualizar(float dt)
    {
        if (Anima > 0) Anima -= dt;
        Anim.Atualizar(dt);
    }

    public bool Perto(Rei r)
    {
        return Sobrepoe(Caixa, r.Caixa) && r.NoChao;
    }

    public void Destrancar()
    {
        Tipo = "normal";
        Anim.Tocar("fechada");
        Fx.Faiscas(X, Y - 20, 10, new Color(255, 210, 107), 80f);
    }

    public override void Desenhar(SpriteBatch sb)
    {
        Anim.Desenhar(sb, new Vector2(X, Y), false, Color.White);
        var r = Mundo.M.Rei;
        if (Perto(r) && !r.Morto && Mundo.M.EmTransicao == false)
        {
            float b = (float)Math.Sin(Mundo.M.Tempo * 6f) * 2f;
            Texto.Desenhar(sb, Tipo == "trancada" ? (Mundo.M.Chaves > 0 ? "^ ABRIR" : "TRANCADA") : "^", X, Y - 58 + b, new Color(255, 242, 176), 1, 1);
        }
    }
}

/// <summary>placa com texto (balão quando o rei chega perto)</summary>
public class Placa : Entidade
{
    public string Fala;
    bool mostrando;

    public Placa(float x, float y, string fala)
    {
        X = x; Y = y; Fala = fala;
        Lw = 40; Lh = 24;
        UsaTiles = false;
        Anim = new Animador("objetos", "placa");
    }

    public override void Atualizar(float dt)
    {
        var r = Mundo.M.Rei;
        bool perto = Sobrepoe(Caixa, r.Caixa) && !r.Morto;
        if (perto && !mostrando) Mundo.M.Falar(this, Fala, 999f);
        if (!perto && mostrando) Mundo.M.Calar(this);
        mostrando = perto;
    }

    public override void Desenhar(SpriteBatch sb)
    {
        Anim.Desenhar(sb, new Vector2(X, Y), false, Color.White);
    }
}

/// <summary>barril de pólvora: sempre deixa uma bomba apagada disponível (evita travar puzzles)</summary>
public class Barril : Entidade
{
    Bomba atual;
    float espera;

    public Barril(float x, float y)
    {
        X = x; Y = y;
        UsaTiles = false;
        Lw = 1; Lh = 1;
        espera = 0f;
    }

    public override void Atualizar(float dt)
    {
        if (atual != null && (atual.Removido || Vector2.Distance(new Vector2(atual.X, atual.Y), new Vector2(X, Y)) > 24f)) atual = null;
        if (atual != null) return;
        // só repõe se não houver outra bomba apagada parada aqui
        espera -= dt;
        if (espera > 0) return;
        foreach (var e in Mundo.M.Entidades)
        {
            var b = e as Bomba;
            if (b != null && !b.Removido && Vector2.Distance(new Vector2(b.X, b.Y), new Vector2(X, Y)) < 24f) { atual = b; return; }
        }
        atual = new Bomba(X, Y - 2, false);
        Mundo.M.Adicionar(atual);
        Fx.Poeira(X, Y, 4, 20f);
        espera = 1.2f;
    }
}

/// <summary>passagem na borda da sala: encostar leva para outra sala</summary>
public class Passagem : Entidade
{
    public string Destino, Alvo;
    public Rectangle Area;

    public Passagem(ObjDef d)
    {
        Def = d;
        Destino = d.P("destino");
        Alvo = d.P("alvo");
        // retângulo da cena: x,y é o centro (origem 0.5,0.5)
        Area = new Rectangle((int)(d.X - d.W / 2), (int)(d.Y - d.H / 2), (int)d.W, (int)d.H);
        X = d.X; Y = d.Y + d.H / 2;
        UsaTiles = false;
    }

    public override void Atualizar(float dt)
    {
        var r = Mundo.M.Rei;
        if (!r.Morto && Sobrepoe(Area, r.Caixa)) Mundo.M.IrPara(Destino, Alvo);
    }
}
