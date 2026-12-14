using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace GuardioesDoMoinho;

/// <summary>
/// Um único ponteiro lógico (primeiro dedo ou mouse) em coordenadas lógicas, mais o teclado.
/// Tocar = apertar e soltar sem arrastar; arrastar = mover mais de 6 px lógicos com o dedo apertado.
/// O roteiro de teste injeta toques com Simular().
/// </summary>
public static class Entrada
{
    public static float Escala = 1f;
    public static Vector2 Desloc = Vector2.Zero;

    public static Vector2 Pos;
    public static Vector2 Inicio;
    public static bool Apertou, Segurando, Soltou, Arrastando;
    /// <summary>soltou sem ter arrastado (um toque)</summary>
    public static bool Tocou;
    public static bool UsouToque;
    /// <summary>o mouse está sobre a janela (para mostrar prévia de alcance sem clicar)</summary>
    public static bool Pairando;
    public static int Roda;

    static KeyboardState kb, kbAntes;
    static MouseState mAntes;
    static int rodaAntes;
    static bool antesSegurava;
    static bool voltarAntes;
    public static bool Voltar;

    // toques injetados (teste automático)
    static bool simAtivo;
    static Vector2 simPos;
    static int simQuadros;
    static Vector2 simFim;
    static bool simArrasto;

    public static void Iniciar()
    {
        try { if (OperatingSystem.IsAndroid() || OperatingSystem.IsIOS()) UsouToque = true; } catch (Exception) { }
        TouchPanel.EnableMouseTouchPoint = false;
    }

    public static Vector2 ParaLogico(Vector2 tela) { return (tela - Desloc) / Escala; }

    /// <summary>toque injetado: aperta em a, (opcional) arrasta até b ao longo de n quadros e solta</summary>
    public static void Simular(Vector2 a, Vector2? b = null, int quadros = 2)
    {
        simAtivo = true; simPos = a; simFim = b ?? a; simArrasto = b.HasValue; simQuadros = Math.Max(2, quadros);
    }

    public static void Atualizar(bool janelaAtiva)
    {
        kbAntes = kb;
        kb = janelaAtiva ? Keyboard.GetState() : new KeyboardState();
        Apertou = Soltou = Tocou = false;
        bool segura = false;
        Vector2 p = Pos;
        bool temp = false;

        if (simAtivo)
        {
            temp = true;
            segura = simQuadros > 1;
            if (simArrasto) p = Vector2.Lerp(simPos, simFim, MathHelper.Clamp(1f - (simQuadros - 1) / 6f, 0f, 1f));
            else p = simPos;
            simQuadros--;
            if (simQuadros <= 0) simAtivo = false;
        }

        if (!temp)
        {
            var toques = TouchPanel.GetState();
            foreach (var t in toques)
            {
                if (t.State == TouchLocationState.Invalid) continue;
                UsouToque = true;
                p = ParaLogico(t.Position);
                segura = t.State != TouchLocationState.Released;
                temp = true;
                break;
            }
        }
        var m = janelaAtiva ? Mouse.GetState() : mAntes;
        if (!temp && !UsouToque)
        {
            p = ParaLogico(new Vector2(m.X, m.Y));
            segura = m.LeftButton == ButtonState.Pressed;
            Pairando = janelaAtiva;
        }
        else if (!temp) { segura = false; }
        Roda = m.ScrollWheelValue - rodaAntes;
        rodaAntes = m.ScrollWheelValue;
        mAntes = m;

        Pos = p;
        if (segura && !antesSegurava) { Apertou = true; Inicio = p; Arrastando = false; }
        if (segura && !Arrastando && Vector2.Distance(p, Inicio) > 6f) Arrastando = true;
        if (!segura && antesSegurava) { Soltou = true; Tocou = !Arrastando; }
        Segurando = segura;
        if (!segura && !Soltou) Arrastando = false;
        antesSegurava = segura;

        bool v = false;
        try { v = GamePad.GetState(PlayerIndex.One).Buttons.Back == ButtonState.Pressed; } catch (Exception) { }
        Voltar = v && !voltarAntes;
        voltarAntes = v;
    }

    public static bool Tecla(Keys k) { return kb.IsKeyDown(k) && !kbAntes.IsKeyDown(k); }
    public static bool Segura(Keys k) { return kb.IsKeyDown(k); }

    /// <summary>toque (sem arrastar) que terminou dentro do retângulo</summary>
    public static bool TocouEm(Rectangle r) { return Tocou && r.Contains((int)Pos.X, (int)Pos.Y) && r.Contains((int)Inicio.X, (int)Inicio.Y); }
    public static bool Sobre(Rectangle r) { return r.Contains((int)Pos.X, (int)Pos.Y); }
    /// <summary>esquece o toque atual (um toque que abriu um menu não aciona o menu)</summary>
    public static void Consumir() { Tocou = false; Apertou = false; Soltou = false; }
}
