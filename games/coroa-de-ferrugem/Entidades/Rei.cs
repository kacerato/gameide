using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

public enum EstadoRei { Normal, Ataque, Arremesso, Escada, Dano, Morto }

/// <summary>o rei deposto: corre, pula, martela, carrega e arremessa bombas</summary>
public class Rei : Entidade
{
    // física (px, s)
    const float VelMax = 96f;
    const float AcelChao = 900f;
    const float AtritoChao = 1100f;
    const float AcelAr = 620f;
    const float AtritoAr = 300f;
    const float Pulo = 292f;
    const float GravSubida = 820f;
    const float GravQueda = 1250f;
    const float Coyote = 0.10f;
    const float Buffer = 0.12f;
    const float VelEscada = 64f;

    public EstadoRei Estado = EstadoRei.Normal;
    public int VidaMax = 3;
    public Bomba Carregando;
    float tCoyote, tBuffer, tEstado, tAterrissou;
    float tChaoSeguro;
    public Vector2 UltimoSeguro;
    bool pulando;
    bool acertouNesteGolpe;
    float escalaX = 1f, escalaY = 1f;
    float vyAntes;
    float tPasso;
    public float TempoMorto;
    float limiteAtravessar;

    public Rei(float x, float y)
    {
        X = x; Y = y;
        Lw = 10; Lh = 18;
        Vida = 3;
        Anim = new Animador("rei", "idle");
        UltimoSeguro = new Vector2(x, y);
        QuedaMax = 300f;
    }

    public void Renascer(float x, float y)
    {
        X = x; Y = y; Vx = 0; Vy = 0;
        Vida = VidaMax;
        Estado = EstadoRei.Normal;
        Carregando = null;
        Invuln = 1f;
        Morto = false;
        TempoMorto = 0;
        UltimoSeguro = new Vector2(x, y);
        Anim.Tocar("idle", true);
    }

    public override void Atualizar(float dt)
    {
        tEstado += dt;
        if (Invuln > 0) Invuln -= dt;
        if (Brilho > 0) Brilho -= dt;
        tBuffer -= dt;
        tCoyote -= dt;
        if (tAterrissou > 0) tAterrissou -= dt;
        if (Entrada.Apertou(Acao.Pulo)) tBuffer = Buffer;

        switch (Estado)
        {
            case EstadoRei.Morto: AtualizarMorto(dt); return;
            case EstadoRei.Escada: AtualizarEscada(dt); break;
            case EstadoRei.Dano:
                Fisica(dt);
                if (tEstado > 0.35f) Estado = EstadoRei.Normal;
                break;
            default: AtualizarNormal(dt); break;
        }

        // bomba na cabeça acompanha o rei
        if (Carregando != null)
        {
            if (Carregando.Removido) Carregando = null;
            else { Carregando.X = X; Carregando.Y = Y - Lh - 3; Carregando.Vx = 0; Carregando.Vy = 0; }
        }

        // perigos: espinhos e queda
        if (Estado != EstadoRei.Morto)
        {
            if (TocaEspinho()) Machucar(1, -Dir, true);
            if (Y > S.AlturaPx + 40) Machucar(1, 0, true);
        }

        // ponto seguro para voltar depois de espinho/queda
        if (NoChao && Estado == EstadoRei.Normal && !TocaEspinho() && ChaoFirme())
        {
            tChaoSeguro += dt;
            if (tChaoSeguro > 0.25f) UltimoSeguro = new Vector2(X, Y);
        }
        else tChaoSeguro = 0;

        escalaX = MathHelper.Lerp(escalaX, 1f, 12f * dt);
        escalaY = MathHelper.Lerp(escalaY, 1f, 12f * dt);
        Anim.Atualizar(dt);
        EscolherAnim();
    }

    bool ChaoFirme()
    {
        var a = S.TipoEm((int)Math.Floor((X - 4) / Sala.T), (int)Math.Floor((Y + 1) / Sala.T));
        var b = S.TipoEm((int)Math.Floor((X + 4) / Sala.T), (int)Math.Floor((Y + 1) / Sala.T));
        return (a == Tile.Solido || a == Tile.Plataforma) && (b == Tile.Solido || b == Tile.Plataforma);
    }

    void AtualizarNormal(float dt)
    {
        bool atacando = Estado == EstadoRei.Ataque;
        bool lancando = Estado == EstadoRei.Arremesso;
        float eixo = Entrada.EixoX;
        if (atacando && NoChao) eixo *= 0.25f;

        // aceleração e atrito
        float alvo = eixo * VelMax;
        float acel = NoChao ? (eixo != 0 ? AcelChao : AtritoChao) : (eixo != 0 ? AcelAr : AtritoAr);
        if (eixo != 0 && Math.Sign(eixo) != Math.Sign(Vx) && Vx != 0) acel *= 1.8f; // virar rápido
        Vx = Aproximar(Vx, alvo, acel * dt);
        if (eixo != 0 && !atacando) Dir = eixo > 0 ? 1 : -1;

        // pulo: coyote time + buffer; pulo variável cortando a subida
        if (NoChao) { tCoyote = Coyote; pulando = false; }
        bool descer = Entrada.Seg(Acao.Baixo) && NoChao && SobrePlataforma();
        if (tBuffer > 0 && descer)
        {
            tBuffer = 0;
            Atravessar = true;
            limiteAtravessar = (float)Math.Floor((Y + 1) / Sala.T) * Sala.T + Sala.T;
            Y += 2;
        }
        else if (tBuffer > 0 && tCoyote > 0)
        {
            Vy = -Pulo;
            tBuffer = 0; tCoyote = 0;
            pulando = true;
            escalaX = 0.75f; escalaY = 1.3f;
            Fx.Poeira(X, Y, 4, 30f);
            Som.Tocar("pulo");
        }
        if (pulando && Vy < 0 && !Entrada.Seg(Acao.Pulo)) { Vy *= 0.5f; pulando = false; }

        Gravidade = Vy < 0 ? GravSubida : GravQueda;
        if (Math.Abs(Vy) < 30f && !NoChao && Entrada.Seg(Acao.Pulo)) Gravidade *= 0.6f; // ápice suave
        vyAntes = Vy;
        bool estavaNoChao = NoChao;
        Fisica(dt);
        if (Atravessar && (NoChao || Y > limiteAtravessar)) Atravessar = false;

        // aterrissagem
        if (NoChao && !estavaNoChao && vyAntes > 120f)
        {
            float k = Math.Min(1f, vyAntes / 300f);
            escalaX = 1f + 0.35f * k; escalaY = 1f - 0.3f * k;
            tAterrissou = 0.1f;
            Fx.Poeira(X, Y, 3 + (int)(5 * k), 45f);
            if (vyAntes > 250f) Fx.Tremer(1f, 0.08f);
            Som.Tocar("aterrissa");
        }

        // passos
        if (NoChao && Math.Abs(Vx) > 40f)
        {
            tPasso -= dt;
            if (tPasso <= 0) { tPasso = 0.22f; Fx.Poeira(X - Dir * 4, Y, 1, 15f); }
        }

        // escada
        if (!atacando && Carregando == null && (Entrada.Seg(Acao.Cima) || (Entrada.Seg(Acao.Baixo) && !SobrePlataformaComum())))
        {
            int col = NaEscada(Entrada.Seg(Acao.Baixo));
            if (col >= 0)
            {
                Estado = EstadoRei.Escada;
                X = col * Sala.T + Sala.T / 2f;
                Vx = 0; Vy = 0; tEstado = 0;
                if (Entrada.Seg(Acao.Baixo) && NoChao) { Atravessar = true; Y += 2; }
                Anim.Tocar("climb", true);
                return;
            }
        }

        // martelo
        if (atacando)
        {
            if (tEstado > 0.07f && tEstado < 0.2f && !acertouNesteGolpe) GolpeMartelo();
            if (tEstado > 0.26f) Estado = EstadoRei.Normal;
        }
        else if (lancando)
        {
            if (tEstado > 0.18f) Estado = EstadoRei.Normal;
        }
        else if (Entrada.Apertou(Acao.Martelo))
        {
            if (Carregando != null) Arremessar();
            else
            {
                Estado = EstadoRei.Ataque;
                tEstado = 0;
                acertouNesteGolpe = false;
                Anim.Tocar("attack", true);
                Som.Tocar("martelo");
            }
        }
        else if (Entrada.Apertou(Acao.Mao))
        {
            if (Carregando != null) Arremessar();
            else Pegar();
        }
    }

    float Aproximar(float v, float alvo, float passo)
    {
        if (v < alvo) return Math.Min(v + passo, alvo);
        return Math.Max(v - passo, alvo);
    }

    bool SobrePlataforma()
    {
        int ty = (int)Math.Floor((Y + 1) / Sala.T);
        var a = S.TipoEm((int)Math.Floor((X - 4) / Sala.T), ty);
        var b = S.TipoEm((int)Math.Floor((X + 4) / Sala.T), ty);
        bool pa = a == Tile.Plataforma || a == Tile.EscadaTopo || a == Tile.Vazio;
        bool pb = b == Tile.Plataforma || b == Tile.EscadaTopo || b == Tile.Vazio;
        return pa && pb && (a != Tile.Vazio || b != Tile.Vazio);
    }

    bool SobrePlataformaComum()
    {
        int ty = (int)Math.Floor((Y + 1) / Sala.T);
        var a = S.TipoEm((int)Math.Floor(X / Sala.T), ty);
        return a == Tile.Plataforma;
    }

    /// <summary>coluna da escada sob o rei (ou logo abaixo dos pés, se for descer)</summary>
    int NaEscada(bool descendo)
    {
        int tx = (int)Math.Floor(X / Sala.T);
        int tyMeio = (int)Math.Floor((Y - 6) / Sala.T);
        var t = S.TipoEm(tx, tyMeio);
        if (t == Tile.Escada || t == Tile.EscadaTopo) return tx;
        if (descendo)
        {
            var b = S.TipoEm(tx, (int)Math.Floor((Y + 1) / Sala.T));
            if (b == Tile.Escada || b == Tile.EscadaTopo) return tx;
        }
        return -1;
    }

    void AtualizarEscada(float dt)
    {
        float v = 0;
        if (Entrada.Seg(Acao.Cima)) v = -VelEscada;
        if (Entrada.Seg(Acao.Baixo)) v = VelEscada;
        Anim.Velocidade = v != 0 ? 1f : 0f;
        Atravessar = true;
        Gravidade = 0;
        Vx = 0;
        Vy = v;
        MoverY(Vy * dt);
        int tx = (int)Math.Floor(X / Sala.T);
        var meio = S.TipoEm(tx, (int)Math.Floor((Y - 6) / Sala.T));
        var pe = S.TipoEm(tx, (int)Math.Floor((Y - 1) / Sala.T));
        bool naEscada = meio == Tile.Escada || meio == Tile.EscadaTopo || pe == Tile.Escada || pe == Tile.EscadaTopo;
        if (!naEscada)
        {
            // saiu pelo topo: fica em pé em cima da escada
            Estado = EstadoRei.Normal;
            Atravessar = false;
            Anim.Velocidade = 1f;
            if (v < 0) { Y = (float)Math.Floor((Y + 8) / Sala.T) * Sala.T; Vy = 0; }
            return;
        }
        if (NoChao && v > 0) { Estado = EstadoRei.Normal; Atravessar = false; Anim.Velocidade = 1f; }
        if (Entrada.Apertou(Acao.Pulo))
        {
            Estado = EstadoRei.Normal;
            Anim.Velocidade = 1f;
            Atravessar = false;
            Vy = -Pulo * 0.8f;
            pulando = true;
            Vx = Entrada.EixoX * VelMax;
            tBuffer = 0;
        }
    }

    void AtualizarMorto(float dt)
    {
        TempoMorto += dt;
        Gravidade = 900f;
        Vx *= 0.9f;
        Fisica(dt);
        Anim.Atualizar(dt);
    }

    bool TocaEspinho()
    {
        int t0 = (int)Math.Floor((X - Lw / 2f + 2) / Sala.T), t1 = (int)Math.Floor((X + Lw / 2f - 2) / Sala.T);
        for (int tx = t0; tx <= t1; tx++)
        {
            // espinho do chão: parte de baixo do tile dos pés
            int ty = (int)Math.Floor((Y - 1) / Sala.T);
            if (S.TipoEm(tx, ty) == Tile.Espinho && (Y - ty * Sala.T) > 7) return true;
            // espinho do teto: topo da cabeça
            int tc = (int)Math.Floor((Y - Lh + 1) / Sala.T);
            if (S.TipoEm(tx, tc) == Tile.EspinhoTeto && (Y - Lh - tc * Sala.T) < 9) return true;
        }
        return false;
    }

    void GolpeMartelo()
    {
        var area = new Rectangle((int)(X + (Dir > 0 ? 2 : -22)), (int)(Y - 25), 20, 24);
        bool acertou = false;
        foreach (var e in Mundo.M.Entidades)
        {
            if (e == this || e.Removido || e == Carregando) continue;
            if (!Sobrepoe(area, e.Caixa)) continue;
            if (e.Atingir(1, Dir, "martelo")) acertou = true;
        }
        // caixas de madeira quebram com o martelo
        int tx = (int)Math.Floor((X + Dir * 12) / Sala.T);
        for (int k = 0; k < 2; k++)
        {
            int ty = (int)Math.Floor((Y - 4 - k * 16) / Sala.T);
            if (S.TipoEm(tx, ty) == Tile.Caixa && Mundo.M.QuebrarTile(tx, ty)) acertou = true;
        }
        if (acertou)
        {
            acertouNesteGolpe = true;
            Fx.Parar(0.06f);
            Fx.Tremer(2f, 0.1f);
            Fx.Faiscas(X + Dir * 14, Y - 12, 6, new Color(255, 230, 160), 110f);
            Som.Tocar("acerto");
        }
    }

    void Pegar()
    {
        Bomba melhor = null;
        float md = 22f;
        foreach (var e in Mundo.M.Entidades)
        {
            var b = e as Bomba;
            if (b == null || b.Removido || b.Explodindo) continue;
            // pega no chão ou no ar (bomba vindo na altura do corpo)
            float d = Vector2.Distance(new Vector2(b.X, b.Y - 5), new Vector2(X + Dir * 5, Y - 9));
            if (d < md) { md = d; melhor = b; }
        }
        if (melhor == null) return;
        Carregando = melhor;
        melhor.Carregada = true;
        melhor.Dono = this;
        escalaY = 0.8f; escalaX = 1.2f;
        Som.Tocar("pegar");
    }

    void Arremessar()
    {
        var b = Carregando;
        Carregando = null;
        if (b == null || b.Removido) return;
        b.Carregada = false;
        float vx = Dir * 190f + Vx * 0.4f, vy = -150f;
        if (Entrada.Seg(Acao.Cima)) { vx = Dir * 70f + Vx * 0.3f; vy = -300f; }
        else if (Entrada.Seg(Acao.Baixo)) { vx = Dir * 40f; vy = -40f; }
        b.Lancar(vx, vy, true);
        b.X = X + Dir * 6;
        b.Y = Y - Lh;
        Estado = EstadoRei.Arremesso;
        tEstado = 0;
        Anim.Tocar("throw", true);
        Som.Tocar("arremesso");
    }

    public void SoltarBomba()
    {
        if (Carregando == null) return;
        Carregando.Carregada = false;
        Carregando.Lancar(-Dir * 40f, -80f, false);
        Carregando = null;
    }

    public void Machucar(int dano, float dirX, bool voltarSeguro = false)
    {
        if (Estado == EstadoRei.Morto) return;
        if (Invuln > 0 && !voltarSeguro) return;
        if (Invuln > 0 && voltarSeguro) dano = 0;
        Vida -= dano;
        SoltarBomba();
        Fx.Parar(0.08f);
        Fx.Tremer(3f, 0.2f);
        Fx.Piscar(new Color(200, 40, 60), 0.12f);
        Som.Tocar("dano");
        Brilho = 0.15f;
        if (Vida <= 0)
        {
            Vida = 0;
            Estado = EstadoRei.Morto;
            Morto = true;
            tEstado = 0;
            Vy = -180f;
            Vx = dirX * 60f;
            Anim.Tocar("dead", true);
            Mundo.M.Falar(this, "AI, MINHA COROA...", 1.4f);
            return;
        }
        Invuln = 1.2f;
        if (voltarSeguro)
        {
            X = UltimoSeguro.X; Y = UltimoSeguro.Y; Vx = 0; Vy = 0;
            Estado = EstadoRei.Normal;
            return;
        }
        Estado = EstadoRei.Dano;
        tEstado = 0;
        Vx = dirX * 120f;
        Vy = -170f;
        Gravidade = GravQueda;
    }

    public override bool Atingir(int dano, float dirX, string tipo)
    {
        if (tipo == "martelo") return false;
        Machucar(dano, dirX);
        return true;
    }

    void EscolherAnim()
    {
        if (Estado == EstadoRei.Morto) { Anim.Tocar("dead"); return; }
        if (Estado == EstadoRei.Escada) { Anim.Tocar("climb"); return; }
        if (Estado == EstadoRei.Dano) { Anim.Tocar("hurt"); return; }
        if (Estado == EstadoRei.Ataque) { Anim.Tocar("attack"); return; }
        if (Estado == EstadoRei.Arremesso) { Anim.Tocar("throw"); return; }
        bool c = Carregando != null;
        if (!NoChao) { Anim.Tocar(c ? "carry_idle" : (Vy < 0 ? "jump" : "fall")); return; }
        if (tAterrissou > 0 && !c) { Anim.Tocar("land"); return; }
        if (Math.Abs(Vx) > 12f) Anim.Tocar(c ? "carry_run" : "run");
        else Anim.Tocar(c ? "carry_idle" : "idle");
    }

    public override void Desenhar(SpriteBatch sb)
    {
        if (PiscarInvisivel() && Estado != EstadoRei.Morto) return;
        Anim.Desenhar(sb, new Vector2(X, Y), Dir < 0, CorDano(), escalaX, escalaY);
    }
}
