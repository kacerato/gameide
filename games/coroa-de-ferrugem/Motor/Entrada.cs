using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace CoroaDeFerrugem;

public enum Acao { Esq, Dir, Cima, Baixo, Pulo, Martelo, Mao, Pausa, Total }

/// <summary>botão virtual na tela (coordenadas lógicas 320x180)</summary>
public class BotaoToque
{
    public Acao Acao;
    public string Regiao;
    public Vector2 Centro;
    public float Raio = 17f;
    public bool Ativo;

    public BotaoToque(Acao a, string regiao, float x = 0, float y = 0) { Acao = a; Regiao = regiao; Centro = new Vector2(x, y); }
}

/// <summary>teclado + gamepad + botões de toque, mapeados em ações</summary>
public static class Entrada
{
    static bool[] agora = new bool[(int)Acao.Total];
    static bool[] antes = new bool[(int)Acao.Total];
    public static float Escala = 1f;
    public static Vector2 Desloc = Vector2.Zero;
    public static List<BotaoToque> Botoes = new List<BotaoToque>();
    /// <summary>toques que começaram neste quadro (coordenadas lógicas), para menus</summary>
    public static List<Vector2> Toques = new List<Vector2>();
    public static bool UsouToque;
    public static float EixoX;
    static MouseState mouseAntes;
    /// <summary>ações forçadas pelo roteiro de teste automático (--teste)</summary>
    public static bool[] Forcar = new bool[(int)Acao.Total];

    public static void Iniciar()
    {
        Botoes.Clear();
        Botoes.Add(new BotaoToque(Acao.Esq, "btn_esq"));
        Botoes.Add(new BotaoToque(Acao.Dir, "btn_dir"));
        Botoes.Add(new BotaoToque(Acao.Cima, "btn_cima"));
        Botoes.Add(new BotaoToque(Acao.Baixo, "btn_baixo"));
        Botoes.Add(new BotaoToque(Acao.Pulo, "btn_pulo"));
        Botoes.Add(new BotaoToque(Acao.Martelo, "btn_martelo"));
        Botoes.Add(new BotaoToque(Acao.Mao, "btn_mao"));
        Botoes.Add(new BotaoToque(Acao.Pausa, "btn_pausa") { Raio = 14 });
        Posicionar(Layout.Segura);
        try
        {
            if (OperatingSystem.IsAndroid() || OperatingSystem.IsIOS()) UsouToque = true;
        }
        catch (Exception) { }
    }

    public static Vector2 ParaLogico(Vector2 tela) { return (tela - Desloc) / Escala; }

    public static void Posicionar(Rectangle area)
    {
        int x = area.Left, r = area.Right, y = area.Bottom - 19;
        Botoes[(int)Acao.Esq].Centro = new Vector2(x + 19, y);
        Botoes[(int)Acao.Dir].Centro = new Vector2(x + 57, y);
        Botoes[(int)Acao.Cima].Centro = new Vector2(x + 38, y - 37);
        Botoes[(int)Acao.Baixo].Centro = new Vector2(x + 95, y);
        Botoes[(int)Acao.Pulo].Centro = new Vector2(r - 20, y);
        Botoes[(int)Acao.Martelo].Centro = new Vector2(r - 59, y);
        Botoes[(int)Acao.Mao].Centro = new Vector2(r - 38, y - 37);
        Botoes[(int)Acao.Pausa].Centro = new Vector2(r - 18, area.Top + 17);
    }

    public static void Atualizar(bool jogar = true)
    {
        for (int i = 0; i < agora.Length; i++) { antes[i] = agora[i]; agora[i] = false; }
        Toques.Clear();
        EixoX = 0;

        var kb = Keyboard.GetState();
        if (kb.IsKeyDown(Keys.Left) || kb.IsKeyDown(Keys.A)) agora[(int)Acao.Esq] = true;
        if (kb.IsKeyDown(Keys.Right) || kb.IsKeyDown(Keys.D)) agora[(int)Acao.Dir] = true;
        if (kb.IsKeyDown(Keys.Up) || kb.IsKeyDown(Keys.W)) agora[(int)Acao.Cima] = true;
        if (kb.IsKeyDown(Keys.Down) || kb.IsKeyDown(Keys.S)) agora[(int)Acao.Baixo] = true;
        if (kb.IsKeyDown(Keys.Space) || kb.IsKeyDown(Keys.Z) || kb.IsKeyDown(Keys.K)) agora[(int)Acao.Pulo] = true;
        if (kb.IsKeyDown(Keys.X) || kb.IsKeyDown(Keys.J)) agora[(int)Acao.Martelo] = true;
        if (kb.IsKeyDown(Keys.C) || kb.IsKeyDown(Keys.L) || kb.IsKeyDown(Keys.LeftShift)) agora[(int)Acao.Mao] = true;
        if (kb.IsKeyDown(Keys.Escape) || kb.IsKeyDown(Keys.P) || kb.IsKeyDown(Keys.Enter)) agora[(int)Acao.Pausa] = true;

        var gp = GamePad.GetState(PlayerIndex.One);
        if (gp.IsConnected)
        {
            var st = gp.ThumbSticks.Left;
            if (gp.IsButtonDown(Buttons.DPadLeft) || st.X < -0.4f) agora[(int)Acao.Esq] = true;
            if (gp.IsButtonDown(Buttons.DPadRight) || st.X > 0.4f) agora[(int)Acao.Dir] = true;
            if (gp.IsButtonDown(Buttons.DPadUp) || st.Y > 0.5f) agora[(int)Acao.Cima] = true;
            if (gp.IsButtonDown(Buttons.DPadDown) || st.Y < -0.5f) agora[(int)Acao.Baixo] = true;
            if (gp.IsButtonDown(Buttons.A)) agora[(int)Acao.Pulo] = true;
            if (gp.IsButtonDown(Buttons.X)) agora[(int)Acao.Martelo] = true;
            if (gp.IsButtonDown(Buttons.B) || gp.IsButtonDown(Buttons.RightShoulder)) agora[(int)Acao.Mao] = true;
            if (gp.IsButtonDown(Buttons.Start)) agora[(int)Acao.Pausa] = true;
        }

        foreach (var b in Botoes) b.Ativo = false;
        var toques = TouchPanel.GetState();
        foreach (var t in toques)
        {
            if (t.State == TouchLocationState.Released || t.State == TouchLocationState.Invalid) continue;
            UsouToque = true;
            var p = ParaLogico(t.Position);
            if (t.State == TouchLocationState.Pressed) Toques.Add(p);
            if (!jogar) continue;
            BotaoToque melhor = null;
            float md = 9999f;
            foreach (var b in Botoes)
            {
                float d = Vector2.Distance(p, b.Centro);
                if (d <= b.Raio && d < md) { md = d; melhor = b; }
            }
            if (melhor != null) { melhor.Ativo = true; agora[(int)melhor.Acao] = true; }
        }

        var m = Mouse.GetState();
        if (m.LeftButton == ButtonState.Pressed && mouseAntes.LeftButton == ButtonState.Released && !UsouToque)
            Toques.Add(ParaLogico(new Vector2(m.X, m.Y)));
        mouseAntes = m;

        for (int i = 0; i < agora.Length; i++) if (Forcar[i]) agora[i] = true;
        if (Seg(Acao.Esq)) EixoX -= 1;
        if (Seg(Acao.Dir)) EixoX += 1;
    }

    public static bool Seg(Acao a) { return agora[(int)a]; }
    public static bool Apertou(Acao a) { return agora[(int)a] && !antes[(int)a]; }
    public static bool Soltou(Acao a) { return !agora[(int)a] && antes[(int)a]; }

    /// <summary>esquece o que está apertado (evita que o toque do menu vire pulo)</summary>
    public static void Consumir()
    {
        for (int i = 0; i < agora.Length; i++) antes[i] = true;
    }

    public static bool TocouEm(Rectangle r)
    {
        foreach (var t in Toques) if (r.Contains((int)t.X, (int)t.Y)) return true;
        return false;
    }

    public static void DesenharBotoes(SpriteBatch sb, Vector2? posicaoRei = null)
    {
        if (!UsouToque) return;
        var f = Arte.F("ui");
        foreach (var b in Botoes)
        {
            Rectangle r;
            if (!f.Regioes.TryGetValue(b.Regiao, out r)) continue;
            float s = b.Raio / 16f;
            // Preserve a silhueta do rei quando ele chega ao limite da câmera.
            bool perto = posicaoRei.HasValue && Vector2.DistanceSquared(posicaoRei.Value, b.Centro) < 30 * 30;
            var cor = Color.White * (perto ? (b.Ativo ? 0.8f : 0.52f) : (b.Ativo ? 1f : 0.86f));
            sb.Draw(f.Tex, b.Centro, r, cor, 0f, new Vector2(16, 16), b.Ativo ? s * 0.92f : s, SpriteEffects.None, 0f);
        }
    }
}
