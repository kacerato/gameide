using System;
using System.IO;
using System.Reflection;
using Android.App;
using Android.Content.PM;
using Android.OS;
using Android.Views;
using Microsoft.Xna.Framework;

namespace GameIde.Runner;

[Activity(
    Label = "@string/app_name",
    Icon = "@drawable/icon",
    MainLauncher = true,
    AlwaysRetainTaskState = true,
    LaunchMode = LaunchMode.SingleInstance,
    ScreenOrientation = ScreenOrientation.SensorLandscape,
    ConfigurationChanges = ConfigChanges.Orientation | ConfigChanges.Keyboard | ConfigChanges.KeyboardHidden | ConfigChanges.ScreenSize | ConfigChanges.ScreenLayout
)]
public class Activity1 : AndroidGameActivity
{
    private Game _game;

    protected override void OnCreate(Bundle bundle)
    {
        base.OnCreate(bundle);
        var json = ReadText("game.json");
        byte[] dll;
        using (var s = Assets.Open("game.dll"))
        using (var ms = new MemoryStream()) { s.CopyTo(ms); dll = ms.ToArray(); }
        var asm = Assembly.Load(dll);
        asm.GetType(Host.ReadType(json), false)?.GetField("Args", BindingFlags.Public | BindingFlags.Static)?.SetValue(null, Array.Empty<string>());
        _game = Host.Create(asm, Host.ReadType(json));
        SetContentView((View)_game.Services.GetService(typeof(View)));
        Imersivo();
        _game.Run();
    }

    private string ReadText(string name)
    {
        try { using var r = new StreamReader(Assets.Open(name)); return r.ReadToEnd(); } catch { return ""; }
    }

    public override void OnWindowFocusChanged(bool hasFocus)
    {
        base.OnWindowFocusChanged(hasFocus);
        if (hasFocus) Imersivo();
    }

    private void Imersivo()
    {
        if (Build.VERSION.SdkInt >= BuildVersionCodes.P)
            Window.Attributes.LayoutInDisplayCutoutMode = LayoutInDisplayCutoutMode.ShortEdges;
        if (Build.VERSION.SdkInt >= BuildVersionCodes.R)
        {
            Window.SetDecorFitsSystemWindows(false);
            var c = Window.InsetsController;
            if (c != null)
            {
                c.Hide(WindowInsets.Type.SystemBars());
                c.SystemBarsBehavior = (int)WindowInsetsControllerBehavior.ShowTransientBarsBySwipe;
            }
        }
        else
        {
#pragma warning disable CA1422
            Window.DecorView.SystemUiFlags = SystemUiFlags.Fullscreen | SystemUiFlags.HideNavigation | SystemUiFlags.ImmersiveSticky | SystemUiFlags.LayoutStable | SystemUiFlags.LayoutHideNavigation | SystemUiFlags.LayoutFullscreen;
#pragma warning restore CA1422
        }
    }
}
