using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace GuardioesDoMoinho;

/// <summary>título, seleção de campos, pausa e fim de partida</summary>
public partial class Game1
{
    // ------------------------------------------------------------------ título
    Rectangle btJogar, btEfeitos, btMusica;
    float desfileX;

    void CalcularTitulo()
    {
        var s = Layout.Segura;
        int cx = Layout.W / 2;
        int y = Math.Min(Layout.H - 92, 152 + Math.Max(0, (Layout.H - 270) / 3));
        btJogar = new Rectangle(cx - 64, y, 128, 32);
        btEfeitos = new Rectangle(cx - 31, y + 38, 28, 28);
        btMusica = new Rectangle(cx + 3, y + 38, 28, 28);
    }

    void AtualizarTitulo(float dt)
    {
        CalcularTitulo();
        desfileX += dt * 18f;
        if (Entrada.TocouEm(btJogar) || Entrada.Tecla(Keys.Enter) || Entrada.Tecla(Keys.Space)) { Som.Tocar("confirma"); IrPara(Tela.Mapas); return; }
        if (Entrada.TocouEm(btEfeitos)) { Som.Efeitos = !Som.Efeitos; Save.Gravar(); Som.Tocar("menu"); }
        if (Entrada.TocouEm(btMusica)) { Som.Musica = !Som.Musica; Som.AjustarMusica(); Save.Gravar(); Som.Tocar("menu"); }
        if (Entrada.Voltar || Entrada.Tecla(Keys.Escape)) { if (!movel) Exit(); }
    }

    /// <summary>paisagem da primavera: céu, moinho grande girando, trigal e pragas desfilando</summary>
    void DesenharPaisagem(float horizonte, bool desfile)
    {
        var ceu = Arte.F("ceu_primavera");
        Arte.Ret(sb, new Rectangle(0, 0, Layout.W, (int)horizonte), Partida.CorHex(Arte.Manifesto("ceu_primavera")["topo"].S("#8fd0f8")));
        int desl = (int)(t * 3f) % ceu.Tex.Width;
        int by = (int)horizonte - ceu.Tex.Height + 12;
        for (int x = -desl - ceu.Tex.Width; x < Layout.W; x += ceu.Tex.Width) sb.Draw(ceu.Tex, new Vector2(x, by), Color.White);
        var tiles = Arte.Tex("assets/tiles-primavera.png");
        int y0 = (int)horizonte;
        for (int y = y0; y < Layout.H + 16; y += 16)
            for (int x = 0; x < Layout.W; x += 16)
            {
                int v = 20 + ((x / 16) * 7 + (y / 16) * 3) % 4;
                sb.Draw(tiles, new Vector2(x, y), new Rectangle((v % 8) * 16, (v / 8) * 16, 16, 16), Color.White);
            }
        // brisa no trigal
        for (int y = y0; y < Layout.H; y += 16)
            for (int x = 0; x < Layout.W; x += 16)
            {
                float f = (x + y * 0.4f - t * 40f) % 180f;
                if (f < 0) f += 180f;
                if (f < 40f) Arte.Ret(sb, x, y, 16, 16, new Color(255, 244, 190) * ((float)Math.Sin(f / 40f * Math.PI) * 0.16f));
            }
        // moinho grande à direita, ampliado
        var dec = Arte.F("decor");
        var corpo = dec.R("moinho");
        float esc = 2f;
        var pm = new Vector2(Layout.W - 70 - corpo.Width, horizonte + 30 - corpo.Height * esc);
        sb.Draw(dec.Tex, pm, corpo, Color.White, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
        var pas = dec.R("pas_" + ((int)(t * 6f) % 8));
        sb.Draw(dec.Tex, pm + new Vector2(20 * esc, 12 * esc), pas, Color.White, 0f, new Vector2(pas.Width / 2f, pas.Height / 2f), esc, SpriteEffects.None, 0f);
        var casa = dec.R("celeiro");
        sb.Draw(dec.Tex, new Vector2(Layout.W - 40 - casa.Width, horizonte + 34 - casa.Height), casa, Color.White);
        // guardiões à esquerda
        var arq = Arte.F("torre_arqueiro");
        Arte.Quadro(sb, arq, arq.A("parado3").QuadroEm(t), new Vector2(54, horizonte + 46), Color.White, false, 2f);
        var cat = Arte.F("torre_catapulta");
        Arte.Quadro(sb, cat, cat.A("parado2").QuadroEm(t), new Vector2(104, horizonte + 58), Color.White, false, 2f);
        if (desfile)
        {
            string[] tipos = { "besouro", "grilo", "tatu", "lagarta", "besouro", "libelula" };
            for (int i = 0; i < tipos.Length; i++)
            {
                var f = Arte.F("inimigo_" + tipos[i]);
                float x = (desfileX * (tipos[i] == "grilo" ? 1.6f : 1f) + i * 70) % (Layout.W + 80) - 40;
                float y = Layout.H - 18 - (tipos[i] == "libelula" ? 26 : 0) + (i % 2) * 6;
                Arte.RegiaoC(sb, "ui", "sombra", new Vector2(Layout.W - x, Layout.H - 19 + (i % 2) * 6), Color.White);
                Arte.Quadro(sb, f, f.A("anda").QuadroEm(t + i), new Vector2(Layout.W - x, y), Color.White, true);
            }
        }
        Particulas.Desenhar(sb, false);
    }

    void DesenharTitulo()
    {
        CalcularTitulo();
        if (Particulas.Emissores.Count == 0) { var e = Particulas.Emitir("petalas", new Vector2(Layout.W / 2, -10)); e.AreaXExtra = Layout.W / 2 + 20; }
        sb.Begin(samplerState: SamplerState.PointClamp);
        float horizonte = Layout.H * 0.55f;
        DesenharPaisagem(horizonte, true);
        var logo = Arte.F("logo");
        float bob = (float)Math.Round(Math.Sin(t * 1.6f) * 2f);
        sb.Draw(logo.Tex, new Vector2(Layout.W / 2 - logo.Tex.Width / 2, 16 + bob + Math.Max(0, (Layout.H - 270) / 4)), Color.White);
        Ui.Botao(sb, btJogar, "botao_ouro", null, "JOGAR", null, "jogar");
        Ui.Botao(sb, btEfeitos, "botao", Som.Efeitos ? "ic_som" : "ic_mudo", null, null, "efeitos");
        Ui.Botao(sb, btMusica, Som.Musica ? "botao" : "botao_off", "ic_musica", null, null, "musica");
        var s = Layout.Segura;
        Texto.Desenhar(sb, "FEITO NA GAMEIDE · MONOGAME", s.X + 4, s.Bottom - 10, Ui.Creme, 0, 1, 2);
        Texto.Desenhar(sb, "V" + Versao, s.Right - 4, s.Bottom - 10, Ui.Creme, 2, 1, 2);
        sb.End();
    }

    // ------------------------------------------------------------------ seleção de campos
    Rectangle[] cartas = new Rectangle[3];
    Rectangle btVoltar;

    void CalcularMapas()
    {
        var s = Layout.Segura;
        btVoltar = new Rectangle(s.X + 2, s.Y + 2, 28, 28);
        int gap = 8;
        int w = Math.Min(160, (s.Width - 16 - gap * 2) / 3);
        int h = 150;
        int x0 = Layout.W / 2 - (w * 3 + gap * 2) / 2;
        int y0 = Math.Max(s.Y + 46, (Layout.H - h) / 2 + 12);
        for (int i = 0; i < 3; i++) cartas[i] = new Rectangle(x0 + i * (w + gap), y0, w, h);
    }

    void AtualizarMapas(float dt)
    {
        CalcularMapas();
        if (Entrada.TocouEm(btVoltar) || Entrada.Tecla(Keys.Escape) || Entrada.Voltar) { Som.Tocar("menu"); IrPara(Tela.Titulo); return; }
        for (int i = 0; i < 3; i++)
        {
            string id = Dados.Mapas[i];
            bool tecla = Entrada.Tecla(i == 0 ? Keys.D1 : i == 1 ? Keys.D2 : Keys.D3);
            if (Entrada.TocouEm(cartas[i]) || tecla)
            {
                if (!Desbloqueado(id)) { Som.Tocar("negado"); Fx.Num("VENÇA O CAMPO ANTERIOR", new Vector2(cartas[i].Center.X, cartas[i].Y + 70), Ui.Vermelho, true); return; }
                Som.Tocar("confirma");
                Jogar(id);
                return;
            }
        }
    }

    void DesenharMapas()
    {
        CalcularMapas();
        sb.Begin(samplerState: SamplerState.PointClamp);
        DesenharPaisagem(Layout.H * 0.42f, false);
        Ui.Veu(sb, 0.35f);
        Texto.Desenhar(sb, "ESCOLHA O CAMPO", Layout.W / 2, Layout.Segura.Y + 12, Ui.Ouro, 1, 2, 2);
        Ui.Botao(sb, btVoltar, "botao", "ic_voltar", null, null, "voltar");
        for (int i = 0; i < 3; i++)
        {
            string id = Dados.Mapas[i];
            var r = cartas[i];
            bool livre = Desbloqueado(id);
            bool ap = Ui.Apertado(r);
            var rr = ap ? new Rectangle(r.X, r.Y + 1, r.Width, r.Height) : r;
            Ui.Caixa(sb, rr, false);
            if (Ui.AuditarAlvo != null) Ui.AuditarAlvo(r, "campo " + id);
            var m = Previa(id);
            int zoom = Math.Max(1, (rr.Width - 12) / m.Mini.Width);
            var prev = new Rectangle(rr.Center.X - m.Mini.Width * zoom / 2, rr.Y + 7, m.Mini.Width * zoom, m.Mini.Height * zoom);
            Arte.Ret(sb, new Rectangle(prev.X - 1, prev.Y - 1, prev.Width + 2, prev.Height + 2), Texto.Contorno);
            sb.Draw(m.Mini, prev, livre ? Color.White : new Color(120, 110, 100));
            if (!livre) Arte.RegiaoC(sb, "ui", "ic_cadeado", new Vector2(prev.Center.X, prev.Center.Y), Color.White, 2f);
            Ui.Limite = rr;
            string[] partes = m.Nome.ToUpperInvariant().Split(' ');
            string l1 = partes[0], l2 = "";
            for (int k = 1; k < partes.Length; k++) l2 += (l2 == "" ? "" : " ") + partes[k];
            Texto.Desenhar(sb, l1, rr.Center.X, prev.Bottom + 7, Ui.Tinta, 1, 1, 0);
            Texto.Desenhar(sb, l2, rr.Center.X, prev.Bottom + 18, Ui.Tinta, 1, 1, 0);
            Texto.Desenhar(sb, "10 ONDAS · " + m.Spawns.Count + (m.Spawns.Count > 1 ? " ENTRADAS" : " ENTRADA"), rr.Center.X, prev.Bottom + 33, new Color(140, 100, 60), 1, 1, 0);
            int est = Save.Estrelas(id);
            for (int k = 0; k < 3; k++) Arte.RegiaoC(sb, "ui", k < est ? "estrela" : "estrela_vazia", new Vector2(rr.Center.X - 20 + k * 20, rr.Bottom - 20), Color.White);
            Texto.Desenhar(sb, (i + 1).ToString(), rr.Right - 9, rr.Y + 10, Ui.Creme, 1, 1, 2);
            Ui.Limite = null;
        }
        Fx.DesenharNumeros(sb);
        sb.End();
    }

    // ------------------------------------------------------------------ pausa
    Rectangle caixaPausa;
    Rectangle[] btPausa = new Rectangle[5];

    void CalcularPausa()
    {
        int w = 176, h = 186;
        caixaPausa = new Rectangle(Layout.W / 2 - w / 2, Math.Max(Layout.Segura.Y, Layout.H / 2 - h / 2), w, h);
        for (int i = 0; i < 5; i++) btPausa[i] = new Rectangle(caixaPausa.X + 14, caixaPausa.Y + 26 + i * 31, w - 28, 28);
    }

    void AtualizarPausa()
    {
        CalcularPausa();
        if (Entrada.Tecla(Keys.Escape) || Entrada.Tecla(Keys.P) || Entrada.Voltar || Entrada.TocouEm(btPausa[0])) { Pausar(false); return; }
        if (Entrada.TocouEm(btPausa[1])) { Som.Tocar("confirma"); Jogar(P.M.Id); return; }
        if (Entrada.TocouEm(btPausa[2])) { Som.Efeitos = !Som.Efeitos; Save.Gravar(); Som.Tocar("menu"); }
        if (Entrada.TocouEm(btPausa[3])) { Som.Musica = !Som.Musica; Som.AjustarMusica(); if (Som.Musica) Som.PausarMusica(true); Save.Gravar(); Som.Tocar("menu"); }
        if (Entrada.TocouEm(btPausa[4])) { Som.Tocar("menu"); IrPara(Tela.Mapas); }
    }

    void DesenharPausa()
    {
        CalcularPausa();
        Ui.Veu(sb, 0.55f);
        Ui.Caixa(sb, caixaPausa);
        Ui.Limite = caixaPausa;
        Texto.Desenhar(sb, "PAUSA", caixaPausa.Center.X, caixaPausa.Y + 10, Ui.Tinta, 1, 1, 0);
        Ui.Limite = null;
        Ui.Botao(sb, btPausa[0], "botao_ouro", "ic_play", "CONTINUAR");
        Ui.Botao(sb, btPausa[1], "botao", "ic_reiniciar", "REINICIAR");
        Ui.Botao(sb, btPausa[2], "botao", Som.Efeitos ? "ic_som" : "ic_mudo", Som.Efeitos ? "EFEITOS: SIM" : "EFEITOS: NÃO");
        Ui.Botao(sb, btPausa[3], "botao", "ic_musica", Som.Musica ? "MÚSICA: SIM" : "MÚSICA: NÃO");
        Ui.Botao(sb, btPausa[4], "botao", "ic_mapa", "SAIR DO CAMPO");
    }

    // ------------------------------------------------------------------ vitória / derrota
    Rectangle caixaFim;
    Rectangle[] btFim = new Rectangle[3];
    int nBtFim;
    bool registrou;

    void CalcularFim()
    {
        bool venceu = P.Estado == EstadoPartida.Vitoria;
        int w = 236, h = venceu ? 164 : 128;
        caixaFim = new Rectangle(Layout.W / 2 - w / 2, Math.Max(Layout.Segura.Y, Layout.H / 2 - h / 2), w, h);
        int i = Dados.IndiceMapa(P.M.Id);
        nBtFim = venceu && i < 2 ? 3 : 2;
        int bw = (w - 20 - (nBtFim - 1) * 6) / nBtFim;
        for (int k = 0; k < nBtFim; k++) btFim[k] = new Rectangle(caixaFim.X + 10 + k * (bw + 6), caixaFim.Bottom - 40, bw, 30);
    }

    void AtualizarFim()
    {
        if (P.TFim < 1.2f) { registrou = false; return; }
        if (!registrou)
        {
            registrou = true;
            if (P.Estado == EstadoPartida.Vitoria) Save.Registrar(P.M.Id, P.Estrelas);
        }
        CalcularFim();
        if (Entrada.TocouEm(btFim[0])) { Som.Tocar("menu"); IrPara(Tela.Mapas); return; }
        if (Entrada.TocouEm(btFim[1]) || (Entrada.Tecla(Keys.R))) { Som.Tocar("confirma"); Jogar(P.M.Id); return; }
        if (nBtFim == 3 && (Entrada.TocouEm(btFim[2]) || Entrada.Tecla(Keys.Enter))) { Som.Tocar("confirma"); Jogar(Dados.Mapas[Dados.IndiceMapa(P.M.Id) + 1]); return; }
    }

    void DesenharFim()
    {
        if (P.TFim < 1.2f) return;
        float a = Math.Min(1f, (P.TFim - 1.2f) * 3f);
        CalcularFim();
        bool venceu = P.Estado == EstadoPartida.Vitoria;
        Ui.Veu(sb, 0.55f * a);
        var r = caixaFim;
        int sobe = (int)((1 - a) * 20);
        r = new Rectangle(r.X, r.Y + sobe, r.Width, r.Height);
        Ui.Caixa(sb, r);
        Ui.Limite = r;
        Texto.Desenhar(sb, venceu ? "CELEIRO SALVO!" : "O CELEIRO CAIU...", r.Center.X, r.Y + 12, venceu ? Ui.Tinta : new Color(150, 40, 30), 1, 2, 0);
        string linha = "VIDAS " + P.Vidas + "/" + P.VidasMax + "   ABATES " + P.Abatidos;
        if (!venceu) linha = "ONDA " + P.Onda + " DE " + P.TotalOndas + "   ABATES " + P.Abatidos;
        if (venceu)
        {
            for (int k = 0; k < 3; k++)
            {
                float tk = P.TFim - 1.6f - k * 0.35f;
                bool cheia = k < P.Estrelas && tk > 0;
                float esc = cheia ? 2f + Math.Max(0, 0.25f - tk) * 4f : 2f;
                Arte.RegiaoC(sb, "ui", cheia ? "estrela" : "estrela_vazia", new Vector2(r.Center.X - 40 + k * 40, r.Y + 54), Color.White, esc);
                if (cheia && tk < 0.05f && tk > 0) { Som.Tocar("estrela", 0.8f, k * 0.15f, 0.2f); }
            }
            Texto.Desenhar(sb, linha, r.Center.X, r.Y + 84, Ui.Tinta, 1, 1, 0);
            Texto.Desenhar(sb, P.Estrelas == 3 ? "NENHUM GRÃO PERDIDO!" : P.Estrelas == 2 ? "QUASE PERFEITO!" : "POR UM TRIZ!", r.Center.X, r.Y + 98, new Color(120, 80, 40), 1, 1, 0);
        }
        else
        {
            Texto.Desenhar(sb, linha, r.Center.X, r.Y + 42, Ui.Tinta, 1, 1, 0);
            Texto.Desenhar(sb, "DICA: CATAPULTAS CONTRA BLINDADOS", r.Center.X, r.Y + 58, new Color(120, 80, 40), 1, 1, 0);
        }
        Ui.Limite = null;
        Ui.Botao(sb, btFim[0], "botao", "ic_mapa", "MAPAS");
        Ui.Botao(sb, btFim[1], venceu ? "botao" : "botao_ouro", "ic_reiniciar", venceu ? "REPETIR" : "DE NOVO");
        if (nBtFim == 3) Ui.Botao(sb, btFim[2], "botao_ouro", "ic_play", "PRÓXIMO");
    }
}
