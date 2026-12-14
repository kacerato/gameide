using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>botões e caixas da interface (9 fatias do ui.png); estado apertado vem do ponteiro</summary>
public static class Ui
{
    public static readonly Color Creme = new Color(255, 248, 232);
    public static readonly Color Ouro = new Color(255, 215, 94);
    public static readonly Color Tinta = new Color(58, 38, 22);
    public static readonly Color Vermelho = new Color(255, 120, 100);
    public static readonly Color Verde = new Color(150, 235, 110);
    public static readonly Color Apagado = new Color(190, 176, 156);
    /// <summary>teste de layout: recebe cada alvo de toque desenhado</summary>
    public static Action<Rectangle, string> AuditarAlvo;
    /// <summary>teste de layout: caixa que contém os textos desenhados em seguida</summary>
    public static Rectangle? Limite;

    public static bool Apertado(Rectangle r) { return Entrada.Segurando && !Entrada.Arrastando && r.Contains((int)Entrada.Inicio.X, (int)Entrada.Inicio.Y) && r.Contains((int)Entrada.Pos.X, (int)Entrada.Pos.Y); }

    /// <summary>estilo: "botao", "botao_ouro", "botao_verde", "botao_vermelho", "botao_off"</summary>
    public static void Botao(SpriteBatch sb, Rectangle r, string estilo, string icone = null, string texto = null, Color? corTexto = null, string nomeAlvo = null)
    {
        bool ap = Apertado(r) && estilo != "botao_off";
        string img = estilo;
        if (ap && (estilo == "botao" || estilo == "botao_ouro")) img = estilo + "_aperto";
        Arte.Nove(sb, img, r, Color.White);
        int dy = ap ? 1 : 0;
        int meio = r.Y + (r.Height - 3) / 2 + dy;
        var cor = corTexto ?? (estilo == "botao_ouro" ? Tinta : Creme);
        int cont = estilo == "botao_ouro" ? 0 : 1;
        if (icone != null && texto != null)
        {
            int tw = Texto.Medir(texto);
            int total = 12 + 3 + tw;
            int x0 = r.X + (r.Width - total) / 2;
            Arte.Regiao(sb, "ui", icone, new Vector2(x0, meio - 6), Color.White);
            Texto.Desenhar(sb, texto, x0 + 15, meio - 3, cor, 0, 1, cont);
        }
        else if (icone != null) Arte.RegiaoC(sb, "ui", icone, new Vector2(r.Center.X, meio), Color.White);
        else if (texto != null) Texto.Desenhar(sb, texto, r.Center.X, meio - 3, cor, 1, 1, cont);
        if (AuditarAlvo != null) AuditarAlvo(r, nomeAlvo ?? texto ?? icone ?? estilo);
    }

    public static void Caixa(SpriteBatch sb, Rectangle r, bool escura = false)
    {
        Arte.Nove(sb, escura ? "painel_escuro" : "painel", r, Color.White);
    }

    /// <summary>escurece a tela inteira (atrás de menus)</summary>
    public static void Veu(SpriteBatch sb, float a)
    {
        Arte.Ret(sb, new Rectangle(-4, -4, Layout.W + 8, Layout.H + 8), new Color(30, 20, 14) * a);
    }
}
