using System;
using Microsoft.Xna.Framework;

namespace CoroaDeFerrugem;

/// <summary>O centro lógico continua em (160,90). As bordas revelam mais cenário.</summary>
public static class Layout
{
    public static Rectangle Tela = new Rectangle(0,0,320,180);
    public static Rectangle Segura = Tela;
    public static float Ajustar(int w, int h)
    {
        float s = Math.Min(w / 320f, h / 180f);
        int dx = (int)Math.Ceiling(Math.Max(0, (w / s - 320) / 2 - 0.001f));
        int dy = (int)Math.Ceiling(Math.Max(0, (h / s - 180) / 2 - 0.001f));
        Tela = new Rectangle(-dx, -dy, 320 + dx * 2, 180 + dy * 2);
        int esq = dx > 0 ? 16 : 4, dir = esq, rodape = 8;
#if ANDROID
        var janela = Microsoft.Xna.Framework.Game.Activity?.Window;
        if (OperatingSystem.IsAndroidVersionAtLeast(28))
        {
            var insets = janela?.DecorView?.RootWindowInsets;
            var recorte = insets?.DisplayCutout;
            float k = (janela?.DecorView?.Height ?? 0) / (float)h;
            if (k > 0 && recorte != null)
            {
                esq = 4 + (int)Math.Ceiling(recorte.SafeInsetLeft / (k * s));
                dir = 4 + (int)Math.Ceiling(recorte.SafeInsetRight / (k * s));
            }
            if (k > 0 && insets != null && OperatingSystem.IsAndroidVersionAtLeast(30))
                rodape = Math.Max(rodape, (int)Math.Ceiling(insets.GetInsets(Android.Views.WindowInsets.Type.MandatorySystemGestures()).Bottom / (k * s)));
        }
#endif
        Segura = new Rectangle(Tela.X + esq, Tela.Y + 2, Tela.Width - esq - dir, Tela.Height - rodape - 2);
        Entrada.Posicionar(Segura);
        return s;
    }
}
