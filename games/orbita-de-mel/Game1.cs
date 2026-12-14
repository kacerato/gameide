using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace OrbitaDeMel;

public class Game1 : Game
{
    public static string[] Args = new string[0];
    public Voo Jogo = new Voo();
    GraphicsDeviceManager video;
    Arte arte;
    Pintura pintura;
    SoundEffectInstance musica;
    Dictionary<string,SoundEffect> sons = new Dictionary<string,SoundEffect>();
    bool comSom = true;
    bool toqueAntes, pausaAntes, mudoAntes, bloqueio;
    bool pressionado;
    float tempo;
#if !WEB
    Captura filme;
#endif

    public Game1()
    {
        video = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
        video.PreferredBackBufferWidth = 1280;
        video.PreferredBackBufferHeight = 720;
        IsFixedTimeStep = false;
#if !WEB
        if (Args.Length == 2 && Args[0] == "--capturar")
        {
            filme = new Captura(Args[1]);
            video.SynchronizeWithVerticalRetrace = false;
            InactiveSleepTime = TimeSpan.Zero;
        }
#endif
    }

    protected override void Initialize()
    {
        Window.Title = "Órbita de Mel";
        base.Initialize();
    }

    protected override void LoadContent()
    {
        arte = new Arte(GraphicsDevice);
        pintura = new Pintura(arte, Jogo);
#if !WEB
        if (filme != null)
        {
            filme.Abrir(GraphicsDevice);
            return;
        }
#endif
        try
        {
            foreach (string id in new[] { "partida", "voo", "pouso", "perfeito", "falha", "vitoria", "toque", "jardim" })
            {
                using var arq = TitleContainer.OpenStream("Content/" + id + ".wav");
                sons[id] = SoundEffect.FromStream(arq);
            }
            musica = sons["jardim"].CreateInstance();
            musica.Volume = .46f;
            musica.IsLooped = true;
            musica.Play();
        }
        catch (NoAudioHardwareException) { comSom = false; }
    }

    protected override void UnloadContent()
    {
        if (musica != null) musica.Dispose();
        foreach (var efeito in sons.Values) efeito.Dispose();
#if !WEB
        if (filme != null) filme.Fechar();
#endif
    }

    Vector2 Logico(Vector2 pos)
    {
        var pp = GraphicsDevice.PresentationParameters;
        float escala = MathF.Min(pp.BackBufferWidth/640f, pp.BackBufferHeight/360f);
        var centro = new Vector2(pp.BackBufferWidth/2f,pp.BackBufferHeight/2f);
        return (pos-centro)/escala + new Vector2(320,180);
    }

    void Entrada()
    {
        var teclas = Keyboard.GetState();
        var pad = GamePad.GetState(PlayerIndex.One);
        var mouse = Mouse.GetState();
        bool clicou = mouse.LeftButton == ButtonState.Pressed;
        Vector2 ponto = new Vector2(mouse.X,mouse.Y);
        foreach (var dedo in TouchPanel.GetState())
        {
            if (dedo.State == TouchLocationState.Pressed || dedo.State == TouchLocationState.Moved)
            {
                clicou = true;
                ponto = dedo.Position;
                break;
            }
        }
        ponto = Logico(ponto);
        bool toque = clicou || teclas.IsKeyDown(Keys.Space) || teclas.IsKeyDown(Keys.Enter) ||
                     teclas.IsKeyDown(Keys.Z) || (pad.IsConnected && pad.IsButtonDown(Buttons.A));
        bool pausa = teclas.IsKeyDown(Keys.P) || teclas.IsKeyDown(Keys.Escape) ||
                     (pad.IsConnected && pad.IsButtonDown(Buttons.Start));
        bool mudo = teclas.IsKeyDown(Keys.M);
        bool novo = toque && !toqueAntes;
        bool cabecalho = clicou && ponto.Y < 54;
        bool som = cabecalho && ponto.X >= 581;
        bool parar = cabecalho && ponto.X >= 532 && ponto.X < 581 && Jogo.Cena == Tela.Jardim;
        if (!toque) bloqueio = false;
        if ((mudo && !mudoAntes) || (novo && som))
        {
            bloqueio = true;
            if (musica != null)
            {
                comSom = !comSom;
                if (comSom) musica.Resume(); else musica.Pause();
                Jogo.Som = "toque";
            }
        }
        else if ((pausa && !pausaAntes) || (novo && parar))
        {
            bloqueio = true;
            Jogo.Pausar();
        }
        else if (novo && Jogo.Cena != Tela.Jardim)
        {
            bloqueio = true;
            Jogo.Acao();
        }
        toqueAntes = toque;
        pausaAntes = pausa;
        mudoAntes = mudo;
        pressionado = toque && !bloqueio;
    }

    protected override void Update(GameTime gameTime)
    {
#if !WEB
        if (filme != null) return;
#endif
        Entrada();
        float dt = MathF.Min((float)gameTime.ElapsedGameTime.TotalSeconds, .05f);
        tempo += dt;
        Jogo.Atualizar(dt, pressionado);
        if (Jogo.Som != "")
        {
            if (comSom && sons.ContainsKey(Jogo.Som)) sons[Jogo.Som].Play();
            Jogo.Som = "";
        }
        base.Update(gameTime);
    }

    protected override void Draw(GameTime gameTime)
    {
#if !WEB
        if (filme != null)
        {
            filme.Avancar(Jogo, GraphicsDevice);
            tempo = filme.Instante;
            pressionado = Jogo.Segurando;
        }
#endif
        var pp = GraphicsDevice.PresentationParameters;
        float escala = MathF.Min(pp.BackBufferWidth/640f,pp.BackBufferHeight/360f);
        float dx = (pp.BackBufferWidth - escala*640f) * .5f;
        float dy = (pp.BackBufferHeight - escala*360f) * .5f;
        var m = Matrix.CreateScale(escala,escala,1f) * Matrix.CreateTranslation(dx,dy,0f);
        GraphicsDevice.Clear(Arte.Tinta);
        arte.Lote.Begin(samplerState: SamplerState.PointClamp, transformMatrix: m);
        pintura.Desenhar(tempo, comSom, pressionado);
        arte.Lote.End();
#if !WEB
        if (filme != null && filme.Gravar(Jogo, GraphicsDevice)) Exit();
#endif
        base.Draw(gameTime);
    }
}
