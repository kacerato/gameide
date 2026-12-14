using System;
using Microsoft.Xna.Framework;

namespace GuardioesDoMoinho;

/// <summary>
/// Tela lógica com altura mínima de 270 e largura mínima de 484 px; o que sobrar vira cenário
/// (mais céu em telas 4:3, mais campo nas laterais em 19,5:9 e 21:9). A interface se ancora na área segura.
/// </summary>
public static class Layout
{
    public const int MinW = 484, MinH = 270;
    public static int W = MinW, H = MinH;
    public static float Escala = 1f;
    public static Rectangle Segura = new Rectangle(0, 0, MinW, MinH);
    /// <summary>recorte extra simulado pelo teste de layout (px lógicos)</summary>
    public static int RecorteTeste = -1;

    public static void Ajustar(int w, int h)
    {
        if (w <= 0 || h <= 0) return;
        Escala = Math.Min(w / (float)MinW, h / (float)MinH);
        W = (int)Math.Floor(w / Escala);
        H = (int)Math.Floor(h / Escala);
        int esq = 4, dir = 4, cima = 3, baixo = 3;
        if (W > 540) { esq = 10; dir = 10; }
        if (RecorteTeste >= 0) { esq = Math.Max(esq, RecorteTeste); dir = Math.Max(dir, RecorteTeste); }
#if ANDROID
        try
        {
            var janela = Microsoft.Xna.Framework.Game.Activity?.Window;
            var insets = janela?.DecorView?.RootWindowInsets;
            float k = Escala * ((janela?.DecorView?.Height ?? 0) > 0 ? (janela.DecorView.Height / (float)h) : 1f);
            if (insets != null && k > 0 && OperatingSystem.IsAndroidVersionAtLeast(28))
            {
                var rec = insets.DisplayCutout;
                if (rec != null)
                {
                    esq = Math.Max(esq, 2 + (int)Math.Ceiling(rec.SafeInsetLeft / k));
                    dir = Math.Max(dir, 2 + (int)Math.Ceiling(rec.SafeInsetRight / k));
                }
            }
            if (insets != null && k > 0 && OperatingSystem.IsAndroidVersionAtLeast(30))
                baixo = Math.Max(baixo, (int)Math.Ceiling(insets.GetInsets(Android.Views.WindowInsets.Type.MandatorySystemGestures()).Bottom / k));
        }
        catch (Exception) { }
#endif
        Segura = new Rectangle(esq, cima, W - esq - dir, H - cima - baixo);
    }
}
