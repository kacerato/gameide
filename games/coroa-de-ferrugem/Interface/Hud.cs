using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>HUD, balões de diálogo e caixas de menu (tudo em coordenadas lógicas 320x180)</summary>
public static class Hud
{
    public static readonly Color Creme = new Color(242, 231, 216);
    public static readonly Color Ouro = new Color(255, 210, 107);
    public static readonly Color Tinta = new Color(27, 20, 36);
    public static readonly Color Painel = new Color(46, 35, 57);

    public static void Desenhar(SpriteBatch sb, Mundo m)
    {
        var ui = Arte.F("ui");
        var rei = m.Rei;
        for (int i = 0; i < rei.VidaMax; i++)
            Arte.Regiao(sb, "ui", i < rei.Vida ? "coracao" : "coracao_vazio", new Vector2(6 + i * 11, 6), Color.White);
        Arte.Regiao(sb, "ui", "moeda", new Vector2(6, 18), Color.White);
        Texto.Desenhar(sb, m.Moedas.ToString(), 18, 19, Creme);
        int hx = 40;
        if (m.TotalJoias > 0)
        {
            Arte.Regiao(sb, "ui", "joia", new Vector2(hx, 18), Color.White);
            Texto.Desenhar(sb, m.Joias + "/" + m.TotalJoias, hx + 12, 19, Creme);
            hx += 38;
        }
        if (m.Chefe != null && m.Chefe.Ativo)
        {
            var c = m.Chefe;
            int w = 160;
            Arte.Ret(sb, 80 - 1, 164 - 1, w + 2, 7, Tinta);
            Arte.Ret(sb, 80, 164, w, 5, new Color(60, 30, 40));
            Arte.Ret(sb, 80, 164, w * c.Vida / c.VidaMax, 5, c.Fase == 3 ? new Color(255, 120, 40) : new Color(201, 58, 66));
            Arte.Ret(sb, 80, 164, w * c.Vida / c.VidaMax, 1, new Color(239, 106, 90));
            Texto.Desenhar(sb, c.NomeExibido, 160, 154, Ouro, 1, 1);
        }
        if (m.Chaves > 0)
        {
            Arte.Regiao(sb, "ui", "chave", new Vector2(hx, 18), Color.White);
            Texto.Desenhar(sb, "x" + m.Chaves, hx + 12, 19, Creme);
        }
        if (rei.Carregando != null)
        {
            float k = Math.Max(0f, rei.Carregando.Pavio);
            if (rei.Carregando.Acesa) Texto.Desenhar(sb, ((int)k).ToString() + "." + ((int)(k * 10) % 10).ToString(), rei.X - m.Cam.X, rei.Y - m.Cam.Y - 44, new Color(255, 150, 90), 1, 1);
        }
        if (m.BannerT > 0)
        {
            float a = Math.Min(1f, m.BannerT * 2f);
            int w = Texto.Medir(m.Sala.Nome) + 16;
            Arte.Ret(sb, 160 - w / 2, 8, w, 15, Tinta * (0.8f * a));
            Arte.Ret(sb, 160 - w / 2, 22, w, 1, Ouro * a);
            Texto.Desenhar(sb, m.Sala.Nome, 160, 12, Ouro * a, 1, 1);
        }
    }

    /// <summary>mapa do castelo: salas visitadas (posições em rooms/mapa.json), a atual piscando</summary>
    public static void DesenharMapa(SpriteBatch sb, Mundo m, float t)
    {
        Arte.Ret(sb, 0, 0, Mundo.TelaW, Mundo.TelaH, Tinta * 0.85f);
        Caixa(sb, 16, 12, 288, 156);
        Texto.Desenhar(sb, "MAPA DO CASTELO", 160, 20, Ouro, 1, 1);
        var salas = Mundo.Mapa.Get("salas");
        const int C = 14, ox = 30, oy = 40;
        for (int i = 0; i < salas.Count; i++)
        {
            var s = salas.At(i);
            string id = s.Get("id").AsString();
            bool visitada = m.Visitadas.Contains(id);
            int x = ox + s.Get("x").AsInt() * C, y = oy + s.Get("y").AsInt() * C;
            int w = s.Get("w").AsInt(1) * C - 2, h = s.Get("h").AsInt(1) * C - 2;
            if (!visitada) { Arte.Ret(sb, x, y, w, h, new Color(46, 35, 57)); continue; }
            bool atual = m.Sala != null && m.Sala.Id == id;
            var cor = atual && ((int)(t * 3) % 2 == 0) ? Ouro : new Color(110, 97, 133);
            Arte.Ret(sb, x, y, w, h, cor);
            Arte.Ret(sb, x, y, w, 1, new Color(170, 160, 185));
            foreach (var b in m.Bandeiras) if (b.StartsWith(id + ":")) { Arte.Ret(sb, x + 2, y + 2, 3, 5, new Color(201, 58, 66)); break; }
            if (s.Get("chefe").AsBool()) Arte.Ret(sb, x + w - 5, y + 2, 3, 3, new Color(255, 120, 40));
        }
        string nome = m.Sala != null ? m.Sala.Nome : "";
        Texto.Desenhar(sb, nome, 160, 146, Creme, 1, 1);
        Texto.Desenhar(sb, "MOEDAS " + m.Moedas + "/" + m.TotalMoedas + "   JOIAS " + m.Joias + "/" + m.TotalJoias, 160, 132, Ouro, 1, 1);
    }

    /// <summary>quebra o texto em linhas que caibam em larg pixels</summary>
    public static string Quebrar(string texto, int larg)
    {
        var palavras = texto.Split(' ');
        string saida = "", linha = "";
        foreach (var p in palavras)
        {
            string tentativa = linha == "" ? p : linha + " " + p;
            if (Texto.Medir(tentativa) > larg && linha != "")
            {
                saida += (saida == "" ? "" : "\n") + linha;
                linha = p;
            }
            else linha = tentativa;
        }
        if (linha != "") saida += (saida == "" ? "" : "\n") + linha;
        return saida;
    }

    public static void DesenharBalao(SpriteBatch sb, Balao b, Vector2 cam)
    {
        var t = Quebrar(b.Texto, 130);
        int w = Texto.Medir(t) + 10;
        int h = Texto.Linhas(t) * 11 + 6;
        var c = b.Dono.Centro;
        float topo = b.Dono.Y - b.Dono.Lh - 12 - h;
        if (b.Dono is Placa) topo = b.Dono.Y - 30 - h;
        float x = (float)Math.Round(c.X - w / 2f);
        // mantém o balão dentro da tela
        x = MathHelper.Clamp(x, cam.X + 2, cam.X + Mundo.TelaW - w - 2);
        topo = Math.Max(topo, cam.Y + 30);
        float y = (float)Math.Round(topo);
        Arte.Ret(sb, x - 1, y, w + 2, h, Tinta);
        Arte.Ret(sb, x, y - 1, w, h + 2, Tinta);
        Arte.Ret(sb, x, y, w, h, Creme);
        // ponta
        float px = MathHelper.Clamp(c.X, x + 4, x + w - 6);
        Arte.Ret(sb, px - 2, y + h, 5, 1, Tinta);
        Arte.Ret(sb, px - 1, y + h, 3, 1, Creme);
        Arte.Ret(sb, px - 1, y + h + 1, 3, 1, Tinta);
        Arte.Ret(sb, px, y + h + 1, 1, 1, Creme);
        Arte.Ret(sb, px, y + h + 2, 1, 1, Tinta);
        Texto.Desenhar(sb, t, x + 5, y + 4, Tinta, 1, 0, false);
    }

    /// <summary>caixa com borda dupla (menus)</summary>
    public static void Caixa(SpriteBatch sb, int x, int y, int w, int h)
    {
        Arte.Ret(sb, x - 2, y - 2, w + 4, h + 4, Tinta);
        Arte.Ret(sb, x, y, w, h, Painel);
        Arte.Ret(sb, x, y, w, 1, new Color(110, 97, 133));
        Arte.Ret(sb, x + 2, y + h - 3, w - 4, 1, new Color(30, 22, 40));
    }

    /// <summary>lista vertical de opções; devolve índice escolhido por toque (ou -1)</summary>
    public static int Menu(SpriteBatch sb, string[] opcoes, int sel, int cx, int y0, bool desenhar)
    {
        int escolhido = -1;
        for (int i = 0; i < opcoes.Length; i++)
        {
            int w = Texto.Medir(opcoes[i]) + 24;
            var r = new Rectangle(cx - w / 2, y0 + i * 18 - 4, w, 16);
            if (Entrada.TocouEm(r)) escolhido = i;
            if (!desenhar) continue;
            if (i == sel)
            {
                Arte.Ret(sb, r.X, r.Y, r.Width, r.Height, new Color(110, 52, 56));
                Arte.Ret(sb, r.X, r.Y, r.Width, 1, new Color(201, 58, 66));
                Texto.Desenhar(sb, ">", r.X + 4, y0 + i * 18, Ouro);
            }
            Texto.Desenhar(sb, opcoes[i], cx, y0 + i * 18, i == sel ? Ouro : Creme, 1, 1);
        }
        return escolhido;
    }
}
