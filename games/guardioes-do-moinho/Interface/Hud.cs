using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace GuardioesDoMoinho;

/// <summary>
/// HUD da partida: placar no alto à esquerda, velocidade e pausa à direita, painel de torres na lateral
/// direita (tocar escolhe, arrastar posiciona), prévia da próxima onda, menu de construção e menu da torre.
/// Os mesmos retângulos servem para desenhar e para tocar.
/// </summary>
public static class Hud
{
    public const int PainelW = 58;
    public const int Alvo = 28;

    public static Rectangle Placar, BtVel, BtPausa, Painel, CaixaOnda, BtOnda;
    public static Rectangle[] BtTorre = new Rectangle[4];
    public static Rectangle[] BtConstruir = new Rectangle[4];
    public static Rectangle BtMelhorar, BtVender, CaixaTorre;
    public static bool MenuConstruir, MenuTorre;
    static readonly Keys[] Numeros = { Keys.D1, Keys.D2, Keys.D3, Keys.D4 };
    static readonly Keys[] NumerosPad = { Keys.NumPad1, Keys.NumPad2, Keys.NumPad3, Keys.NumPad4 };

    public static void Calcular(Partida p)
    {
        var s = Layout.Segura;
        Placar = new Rectangle(s.X + 2, s.Y + 1, 162, Alvo);
        BtPausa = new Rectangle(s.Right - Alvo - 1, s.Y + 1, Alvo, Alvo);
        BtVel = new Rectangle(BtPausa.X - Alvo - 4, s.Y + 1, Alvo, Alvo);
        int y0 = s.Y + Alvo + 4;
        Painel = new Rectangle(s.Right - PainelW, y0, PainelW, s.Bottom - y0);
        for (int i = 0; i < 4; i++) BtTorre[i] = new Rectangle(Painel.X, y0 + i * 40, PainelW, 38);
        int oy = y0 + 4 * 40;
        CaixaOnda = new Rectangle(Painel.X, oy, PainelW, s.Bottom - oy);
        BtOnda = new Rectangle(Painel.X + 2, s.Bottom - Alvo - 2, PainelW - 4, Alvo);

        MenuConstruir = p.SelCx >= 0;
        if (MenuConstruir)
        {
            var c = p.Origem + new Vector2(p.SelCx * 16 + 8, p.SelCy * 16);
            int w = 4 * 30 - 2;
            int x = (int)c.X - w / 2;
            int y = (int)c.Y - 36;
            if (y < p.Origem.Y - 6) y = (int)c.Y + 20;
            x = Math.Max(s.X, Math.Min(Painel.X - 2 - w, x));
            for (int i = 0; i < 4; i++) BtConstruir[i] = new Rectangle(x + i * 30, y, 28, 32);
        }
        MenuTorre = p.SelTorre != null;
        if (MenuTorre)
        {
            var t = p.SelTorre;
            var c = p.Origem + t.Pos;
            int w = Math.Max(112, Texto.Medir(t.Def.Nome) + 34);
            int x = (int)c.X - w / 2;
            int y = (int)c.Y - 34 - 48;
            if (y < s.Y + Alvo + 2) y = (int)c.Y + 6;
            x = Math.Max(s.X, Math.Min(Painel.X - 2 - w, x));
            CaixaTorre = new Rectangle(x, y, w, 48);
            BtMelhorar = new Rectangle(x + 3, y + 17, 52, Alvo);
            BtVender = new Rectangle(x + w - 55, y + 17, 52, Alvo);
        }
    }

    /// <summary>trata toques e teclas da partida; devolve true se o HUD consumiu o toque</summary>
    public static bool Atualizar(Partida p, Action pausar)
    {
        Calcular(p);
        // teclado
        for (int i = 0; i < 4; i++)
            if (Entrada.Tecla(Numeros[i]) || Entrada.Tecla(NumerosPad[i]))
            {
                p.Escolhido = p.Escolhido == i ? -1 : i;
                if (p.SelCx >= 0 && p.Escolhido >= 0) { p.Construir(i, p.SelCx, p.SelCy); p.Escolhido = -1; }
                Som.Tocar("menu", 0.5f);
            }
        if (Entrada.Tecla(Keys.Space) || Entrada.Tecla(Keys.N)) Chamar(p);
        if (Entrada.Tecla(Keys.F) || Entrada.Tecla(Keys.Tab)) TrocarVelocidade(p);
        if (Entrada.Tecla(Keys.U) && p.SelTorre != null) p.Melhorar(p.SelTorre);
        if ((Entrada.Tecla(Keys.V) || Entrada.Tecla(Keys.Delete)) && p.SelTorre != null) p.Vender(p.SelTorre);
        if (Entrada.Tecla(Keys.Escape))
        {
            if (p.SelTorre != null || p.SelCx >= 0 || p.Escolhido >= 0) { p.FecharMenus(); p.Escolhido = -1; }
            else pausar();
        }
        if (Entrada.Tecla(Keys.P) || Entrada.Voltar) pausar();

        // arrastar do painel
        if (Entrada.Apertou)
            for (int i = 0; i < 4; i++)
                if (BtTorre[i].Contains((int)Entrada.Pos.X, (int)Entrada.Pos.Y)) p.Arrastando = -2 - i;
        if (p.Arrastando <= -2 && Entrada.Arrastando)
        {
            p.Arrastando = -2 - p.Arrastando;
            p.FecharMenus();
            p.Escolhido = -1;
        }
        if (p.Arrastando >= 0)
        {
            if (Entrada.Soltou)
            {
                var alvo = Entrada.Pos + (Entrada.UsouToque ? new Vector2(0, -22) : Vector2.Zero);
                var c = p.Celula(alvo);
                int tipo = p.Arrastando;
                p.Arrastando = -1;
                if (p.PodeConstruir(c.X, c.Y)) p.Construir(tipo, c.X, c.Y);
                return true;
            }
            return true;
        }
        if (!Entrada.Segurando && !Entrada.Soltou) p.Arrastando = -1;
        if (!Entrada.Tocou) return Entrada.Segurando && (Sobre(Painel) || Sobre(Placar) || Sobre(BtVel) || Sobre(BtPausa));
        p.Arrastando = -1;

        // menus abertos sobre o mapa
        if (MenuConstruir && p.MenuAbertoQuadro > 1)
            for (int i = 0; i < 4; i++)
                if (Entrada.TocouEm(BtConstruir[i])) { p.Construir(i, p.SelCx, p.SelCy); return true; }
        if (MenuTorre && p.MenuAbertoQuadro > 1)
        {
            if (Entrada.TocouEm(BtMelhorar)) { p.Melhorar(p.SelTorre); return true; }
            if (Entrada.TocouEm(BtVender)) { p.Vender(p.SelTorre); return true; }
            if (Entrada.TocouEm(CaixaTorre)) return true;
        }
        if (Entrada.TocouEm(BtPausa)) { pausar(); return true; }
        if (Entrada.TocouEm(BtVel)) { TrocarVelocidade(p); return true; }
        if (Entrada.TocouEm(BtOnda)) { Chamar(p); return true; }
        for (int i = 0; i < 4; i++)
            if (Entrada.TocouEm(BtTorre[i]))
            {
                if (p.SelCx >= 0) { p.Construir(i, p.SelCx, p.SelCy); return true; }
                p.SelTorre = null;
                p.Escolhido = p.Escolhido == i ? -1 : i;
                Som.Tocar("menu", 0.5f);
                return true;
            }
        if (Sobre(Painel) || Sobre(Placar)) return true;
        return false;
    }

    static bool Sobre(Rectangle r) { return r.Contains((int)Entrada.Pos.X, (int)Entrada.Pos.Y); }

    public static void Chamar(Partida p)
    {
        if (!p.PodeChamar) { Som.Tocar("negado", 0.5f); return; }
        p.ChamarOnda();
    }

    static void TrocarVelocidade(Partida p)
    {
        p.Velocidade = p.Velocidade == 1 ? 2 : 1;
        Som.Tocar("menu", 0.6f, p.Velocidade == 2 ? 0.3f : 0f);
    }

    // ------------------------------------------------------------------ desenho
    public static bool Sem;
    public static void Desenhar(SpriteBatch sb, Partida p)
    {
        if (Sem) return;
        Calcular(p);
        DesenharPlacar(sb, p);
        Ui.Botao(sb, BtVel, p.Velocidade == 2 ? "botao_ouro" : "botao", p.Velocidade == 2 ? "ic_rapido" : "ic_play", null, null, "velocidade");
        if (p.Velocidade == 2) Texto.Desenhar(sb, "2×", BtVel.Right - 3, BtVel.Bottom - 9, Ui.Creme, 2, 1, 2);
        Ui.Botao(sb, BtPausa, "botao", "ic_pausa", null, null, "pausa");
        DesenharChefe(sb, p);
        DesenharPainel(sb, p);
        DesenharFaixa(sb, p);
        if (MenuConstruir) DesenharMenuConstruir(sb, p);
        if (MenuTorre) DesenharMenuTorre(sb, p);
        Fx.DesenharSacos(sb);
    }

    static void DesenharPlacar(SpriteBatch sb, Partida p)
    {
        Ui.Caixa(sb, Placar, true);
        Ui.Limite = Placar;
        int y = Placar.Y + Placar.Height / 2;
        int x = Placar.X + 7;
        float sv = 1f + Math.Max(0, p.VidaPulso) * 0.5f;
        Arte.RegiaoC(sb, "ui", "ic_vida", new Vector2(x + 6, y), Color.White, sv);
        Texto.Desenhar(sb, p.Vidas.ToString(), x + 15, y - 3, p.VidaPulso > 0 ? Ui.Vermelho : Ui.Creme);
        x += 44;
        float sf = 1f + Math.Max(0, p.FarinhaPulso) * 0.4f;
        Arte.RegiaoC(sb, "ui", "ic_farinha", new Vector2(x + 6, y), Color.White, sf);
        Texto.Desenhar(sb, p.Farinha.ToString(), x + 15, y - 3, p.NegarT > 0 && ((int)(p.NegarT * 12) % 2 == 0) ? Ui.Vermelho : Ui.Ouro);
        x += 56;
        Arte.RegiaoC(sb, "ui", "ic_onda", new Vector2(x + 6, y), Color.White);
        Texto.Desenhar(sb, Math.Max(1, p.Onda) + "/" + p.TotalOndas, x + 15, y - 3, Ui.Creme);
        Ui.Limite = null;
    }

    static void DesenharChefe(SpriteBatch sb, Partida p)
    {
        var c = p.Chefe;
        if (c == null) return;
        int esq = Placar.Right + 8, dir = BtVel.X - 8;
        int w = Math.Min(160, dir - esq);
        if (w < 60) return;
        int x = esq + (dir - esq - w) / 2;
        var r = new Rectangle(x, Placar.Y + 2, w, 24);
        Ui.Caixa(sb, r, true);
        Ui.Limite = r;
        Texto.Desenhar(sb, c.Def.Nome, r.Center.X, r.Y + 5, Ui.Ouro, 1);
        Ui.Limite = null;
        var barra = new Rectangle(r.X + 6, r.Y + 15, r.Width - 12, 4);
        Arte.Ret(sb, barra, new Color(60, 20, 16));
        Arte.Ret(sb, new Rectangle(barra.X, barra.Y, (int)(barra.Width * Math.Max(0, c.Vida) / c.VidaMax), 4), new Color(230, 70, 50));
        Arte.Ret(sb, new Rectangle(barra.X, barra.Y, (int)(barra.Width * Math.Max(0, c.Vida) / c.VidaMax), 1), new Color(255, 150, 120));
    }

    // ------------------------------------------------------------------ cache do painel de torres
    // Os 4 botões mudam raramente (farinha suficiente, escolha, toque). Eles são desenhados num render
    // target só quando esse estado muda: no preview web isso troca ~110 chamadas de desenho por 1.
    static RenderTarget2D cachePainel;
    static string chavePainel = "";
    static Rectangle areaPainel;

    static string ChavePainel(Partida p)
    {
        var k = new System.Text.StringBuilder();
        for (int i = 0; i < 4; i++)
        {
            var d = Dados.Torres[i];
            k.Append(p.Farinha >= d.Custo[0] ? 'p' : 'n');
            k.Append(p.Escolhido == i || p.Arrastando == i ? 'e' : '-');
            k.Append(Ui.Apertado(BtTorre[i]) ? 'a' : '-');
        }
        k.Append(BtTorre[0].X).Append(',').Append(BtTorre[0].Y);
        return k.ToString();
    }

    /// <summary>chamado antes do passe principal (fora de qualquer SpriteBatch.Begin)</summary>
    public static void PrepararCache(GraphicsDevice gd, SpriteBatch sb, Partida p)
    {
        if (Ui.AuditarAlvo != null || Texto.Auditar != null) { chavePainel = ""; return; }
        Calcular(p);
        string chave = ChavePainel(p);
        areaPainel = new Rectangle(BtTorre[0].X - 2, BtTorre[0].Y - 2, PainelW + 4, 4 * 40 + 2);
        if (chave == chavePainel && cachePainel != null) return;
        if (cachePainel == null || cachePainel.Width != areaPainel.Width || cachePainel.Height != areaPainel.Height)
        {
            if (cachePainel != null) cachePainel.Dispose();
            cachePainel = new RenderTarget2D(gd, areaPainel.Width, areaPainel.Height);
        }
        gd.SetRenderTarget(cachePainel);
        gd.Clear(Color.Transparent);
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: Matrix.CreateTranslation(-areaPainel.X, -areaPainel.Y, 0));
        DesenharBotoesTorre(sb, p);
        sb.End();
        gd.SetRenderTarget(null);
        chavePainel = chave;
    }

    static void DesenharPainel(SpriteBatch sb, Partida p)
    {
        if (cachePainel != null && chavePainel != "" && chavePainel == ChavePainel(p)) sb.Draw(cachePainel, new Vector2(areaPainel.X, areaPainel.Y), Color.White);
        else DesenharBotoesTorre(sb, p);
        DesenharCaixaOnda(sb, p);
    }

    static void DesenharBotoesTorre(SpriteBatch sb, Partida p)
    {
        for (int i = 0; i < 4; i++)
        {
            var d = Dados.Torres[i];
            var r = BtTorre[i];
            bool pode = p.Farinha >= d.Custo[0];
            bool escolhido = p.Escolhido == i || p.Arrastando == i;
            Ui.Botao(sb, r, escolhido ? "botao_ouro" : pode ? "botao" : "botao_off", null, null, null, "torre " + d.Id);
            int dy = Ui.Apertado(r) ? 1 : 0;
            var f = Arte.F("torre_" + d.Id);
            Arte.Quadro(sb, f, f.A("parado1").Quadros[0], new Vector2(r.X + 15, r.Y + 33 + dy), pode ? Color.White : Color.White * 0.55f);
            Ui.Limite = r;
            Arte.Regiao(sb, "ui", "ic_farinha", new Vector2(r.X + 31, r.Y + 8 + dy), pode ? Color.White : Color.White * 0.6f);
            Texto.Desenhar(sb, d.Custo[0].ToString(), r.X + 37, r.Y + 23 + dy, escolhido ? Ui.Tinta : pode ? Ui.Ouro : Ui.Apagado, 1, 1, escolhido ? 0 : 1);
            Texto.Desenhar(sb, (i + 1).ToString(), r.Right - 6, r.Y + 5 + dy, escolhido ? Ui.Tinta : Ui.Apagado * 0.8f, 2, 1, 0);
            Ui.Limite = null;
        }
    }

    static void DesenharCaixaOnda(SpriteBatch sb, Partida p)
    {
        Ui.Caixa(sb, CaixaOnda, true);
        Ui.Limite = CaixaOnda;
        var o = p.ProximaOnda;
        if (o.EhNulo)
        {
            if (p.Terminou) Texto.Desenhar(sb, "FIM", CaixaOnda.Center.X, CaixaOnda.Y + 8, Ui.Ouro, 1);
            else
            {
                Texto.Desenhar(sb, "ÚLTIMA", CaixaOnda.Center.X, CaixaOnda.Y + 8, Ui.Ouro, 1);
                Texto.Desenhar(sb, "ONDA", CaixaOnda.Center.X, CaixaOnda.Y + 19, Ui.Ouro, 1);
            }
        }
        else
        {
            Texto.Desenhar(sb, "ONDA " + (p.Onda + 1), CaixaOnda.Center.X, CaixaOnda.Y + 7, Ui.Ouro, 1);
            // agrega os tipos da próxima onda
            var tipos = new List<string>();
            var qtds = new List<int>();
            var gr = o["grupos"];
            for (int g = 0; g < gr.Qtd; g++)
            {
                string t = gr.Em(g)["tipo"].S();
                int k = tipos.IndexOf(t);
                if (k < 0) { tipos.Add(t); qtds.Add(0); k = tipos.Count - 1; }
                qtds[k] = qtds[k] + gr.Em(g)["qtd"].Int(1);
            }
            int espaco = BtOnda.Y - (CaixaOnda.Y + 16);
            int linhas = espaco >= 34 ? 2 : 1;
            for (int k = 0; k < tipos.Count && k < linhas * 2; k++)
            {
                var d = Dados.Inimigos[tipos[k]];
                var f = Arte.F(d.Chefe ? "chefe_" + d.Id : "inimigo_" + d.Id);
                int cx = CaixaOnda.X + 4 + (k % 2) * 26, cy = CaixaOnda.Y + 17 + (k / 2) * 17;
                var q = f.Quadro(f.A("anda").QuadroEm(p.Relogio + k * 0.3f));
                float esc = d.Chefe ? 0.5f : 1f;
                sb.Draw(f.Tex, new Vector2(cx, cy), q, Color.White, 0f, Vector2.Zero, esc, SpriteEffects.None, 0f);
                Texto.Desenhar(sb, qtds[k].ToString(), cx + 13, cy + 8, d.Chefe ? Ui.Vermelho : Ui.Creme, 0, 1, 2);
            }
        }
        Ui.Limite = null;
        bool pode2 = p.PodeChamar;
        bool brilha = p.Estado == EstadoPartida.Preparando && (int)(p.Relogio * 2) % 2 == 0;
        if (p.Estado == EstadoPartida.Preparando) Ui.Botao(sb, BtOnda, brilha ? "botao_ouro" : "botao_verde", null, "INICIAR", null, "chamar onda");
        else if (p.EntreOndas > 0) Ui.Botao(sb, BtOnda, "botao_ouro", "ic_play", ((int)Math.Ceiling(p.EntreOndas)).ToString(), null, "chamar onda");
        else Ui.Botao(sb, BtOnda, "botao_off", "ic_onda", p.Restantes.ToString(), Ui.Creme, "chamar onda");
    }

    static void DesenharFaixa(SpriteBatch sb, Partida p)
    {
        if (p.Faixa == "" || p.FaixaT > 2.4f) return;
        float t = p.FaixaT;
        float a = t < 0.25f ? t / 0.25f : t > 1.9f ? (2.4f - t) / 0.5f : 1f;
        var mapa = p.RetMapa;
        int cx = mapa.Center.X;
        int y = (int)p.Origem.Y + 70;
        float slide = t < 0.25f ? (1 - t / 0.25f) * 40f : 0f;
        int w = Math.Max(Texto.Medir(p.Faixa, 2), Texto.Medir(p.FaixaSub)) + 28;
        Arte.Ret(sb, new Rectangle(cx - w / 2 - (int)slide, y - 6, w, p.FaixaSub == "" ? 26 : 36), new Color(43, 29, 20) * (0.7f * a));
        Texto.Desenhar(sb, p.Faixa, cx - slide, y, Ui.Ouro, 1, 2, 2, a);
        if (p.FaixaSub != "") Texto.Desenhar(sb, p.FaixaSub, cx - slide, y + 20, Ui.Creme, 1, 1, 2, a);
    }

    static void DesenharMenuConstruir(SpriteBatch sb, Partida p)
    {
        for (int i = 0; i < 4; i++)
        {
            var d = Dados.Torres[i];
            var r = BtConstruir[i];
            bool pode = p.Farinha >= d.Custo[0];
            float pop = Math.Min(1f, p.MenuAbertoQuadro / 6f);
            Ui.Botao(sb, r, pode ? "botao" : "botao_off", null, null, null, "construir " + d.Id);
            var f = Arte.F("torre_" + d.Id);
            int dy = Ui.Apertado(r) ? 1 : 0;
            sb.Draw(f.Tex, new Vector2(r.Center.X, r.Y + 21 + dy), f.Quadro(f.A("parado1").Quadros[0]), pode ? Color.White : Color.White * 0.5f, 0f, new Vector2(12, 29), 0.62f * pop + 0.1f, SpriteEffects.None, 0f);
            Ui.Limite = r;
            Texto.Desenhar(sb, d.Custo[0].ToString(), r.Center.X, r.Bottom - 10 + dy, pode ? Ui.Ouro : Ui.Vermelho, 1, 1, 1);
            Ui.Limite = null;
        }
        // dica com o nome da torre sob o dedo/mouse
        for (int i = 0; i < 4; i++)
            if (Sobre(BtConstruir[i]) && (Entrada.Pairando || Entrada.Segurando))
            {
                var d = Dados.Torres[i];
                var r = BtConstruir[0];
                int w = Math.Max(Texto.Medir(d.Nome), Texto.Medir(d.Desc)) + 12;
                int x = Math.Max(Layout.Segura.X, Math.Min(Painel.X - 2 - w, r.X + 59 - w / 2));
                int y = r.Y - 27;
                if (y < Layout.Segura.Y + Alvo + 2) y = r.Bottom + 3;
                var caixa = new Rectangle(x, y, w, 25);
                Ui.Caixa(sb, caixa, true);
                Ui.Limite = caixa;
                Texto.Desenhar(sb, d.Nome, caixa.Center.X, y + 5, Ui.Ouro, 1);
                Texto.Desenhar(sb, d.Desc, caixa.Center.X, y + 15, Ui.Creme, 1, 1, 0);
                Ui.Limite = null;
            }
    }

    static void DesenharMenuTorre(SpriteBatch sb, Partida p)
    {
        var t = p.SelTorre;
        Ui.Caixa(sb, CaixaTorre, true);
        Ui.Limite = CaixaTorre;
        string nome = t.Def.Nome;
        Texto.Desenhar(sb, nome, CaixaTorre.X + 6, CaixaTorre.Y + 6, Ui.Ouro, 0, 1, 1);
        for (int i = 0; i < 3; i++)
            Arte.Ret(sb, CaixaTorre.Right - 22 + i * 6, CaixaTorre.Y + 7, 4, 5, i <= t.Nivel ? Ui.Ouro : new Color(110, 80, 60));
        Ui.Limite = null;
        bool max = t.Nivel >= 2;
        bool pode = !max && p.Farinha >= t.CustoMelhoria;
        Ui.Botao(sb, BtMelhorar, max ? "botao_off" : pode ? "botao_verde" : "botao_off", max ? null : "ic_melhorar", max ? "MÁX" : t.CustoMelhoria.ToString(), max ? Ui.Apagado : pode ? Ui.Creme : Ui.Vermelho, "melhorar");
        Ui.Botao(sb, BtVender, "botao_vermelho", "ic_farinha", "+" + t.Venda, Ui.Creme, "vender");
    }
}
