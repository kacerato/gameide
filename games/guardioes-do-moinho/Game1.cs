using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace GuardioesDoMoinho;

public enum Tela { Titulo, Mapas, Jogo }

/// <summary>
/// Guardiões do Moinho: tower defense nos campos de trigo de uma vila de moinhos.
/// Tudo é desenhado numa tela lógica (altura mínima 270, largura variável) e ampliado
/// com vizinho mais próximo, igual no desktop, no Android e no preview web da IDE.
/// </summary>
public partial class Game1 : Game
{
    GraphicsDeviceManager graphics;
    SpriteBatch sb;
    RenderTarget2D tela;
    public static string[] Args = new string[0];
    public Tela TelaAtual = Tela.Titulo;
    public Partida P;
    public bool Pausado;
    float t;
    Roteiro roteiro;
    Dictionary<string, Mapa> previas = new Dictionary<string, Mapa>();
    public string Versao = "1.0";
    float tTela;
    bool movel;

    public Game1()
    {
        graphics = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
        try { movel = OperatingSystem.IsAndroid() || OperatingSystem.IsIOS(); } catch (Exception) { }
        if (movel)
        {
            graphics.IsFullScreen = true;
            graphics.SupportedOrientations = DisplayOrientation.LandscapeLeft | DisplayOrientation.LandscapeRight;
        }
    }

    protected override void Initialize()
    {
        if (!movel)
        {
            int jw = 1280, jh = 720;
            int ij = Array.IndexOf(Args, "--janela");
            if (ij >= 0 && ij + 1 < Args.Length)
            {
                var partes = Args[ij + 1].Split('x');
                double a, b;
                if (partes.Length == 2 && Json.Numero(partes[0], out a) && Json.Numero(partes[1], out b)) { jw = (int)a; jh = (int)b; }
            }
            graphics.PreferredBackBufferWidth = jw;
            graphics.PreferredBackBufferHeight = jh;
            graphics.ApplyChanges();
            Window.AllowUserResizing = true;
        }
        Window.Title = "Guardiões do Moinho";
        base.Initialize();
    }

    protected override void LoadContent()
    {
        sb = new SpriteBatch(GraphicsDevice);
        Arte.Iniciar(GraphicsDevice);
        Entrada.Iniciar();
        Dados.Carregar();
        Save.Carregar();
        roteiro = Roteiro.Criar(Args, this);
        Som.TocarMusica("titulo");
    }

    // ------------------------------------------------------------------ escala e tela lógica
    void AjustarEscala(int w, int h)
    {
        Layout.Ajustar(w, h);
        float s = Layout.Escala;
        var desloc = new Vector2((float)Math.Floor((w - Layout.W * s) / 2f), (float)Math.Floor((h - Layout.H * s) / 2f));
        Entrada.Escala = s;
        Entrada.Desloc = desloc;
        if (tela == null || tela.Width != Layout.W || tela.Height != Layout.H)
        {
            if (tela != null) tela.Dispose();
            tela = new RenderTarget2D(GraphicsDevice, Layout.W, Layout.H);
        }
    }

    void AjustarEscala()
    {
        var pp = GraphicsDevice.PresentationParameters;
        AjustarEscala(pp.BackBufferWidth, pp.BackBufferHeight);
    }

    // ------------------------------------------------------------------ fluxo
    public void IrPara(Tela nova)
    {
        TelaAtual = nova;
        tTela = 0;
        Pausado = false;
        Entrada.Consumir();
        if (nova != Tela.Jogo) Som.TocarMusica("titulo");
        if (nova == Tela.Mapas) foreach (var id in Dados.Mapas) Previa(id);
    }

    public void Jogar(string mapa)
    {
        P = new Partida(mapa);
        P.Preparar(GraphicsDevice, sb);
        TelaAtual = Tela.Jogo;
        Pausado = false;
        tTela = 0;
        Entrada.Consumir();
        Som.TocarMusica("campo");
    }

    Mapa Previa(string id)
    {
        Mapa m;
        if (!previas.TryGetValue(id, out m)) { m = Mapa.Carregar(id); previas[id] = m; }
        m.PrepararChao(GraphicsDevice, sb);
        return m;
    }

    public static bool Desbloqueado(string id)
    {
        int i = Dados.IndiceMapa(id);
        return i <= 0 || Save.Estrelas(Dados.Mapas[i - 1]) > 0;
    }

    protected override void Update(GameTime gameTime)
    {
        float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;
        if (dt > 0.1f) dt = 0.1f;
#if !ANDROID
        int iu = Array.IndexOf(Args, "--teste-ui");
        if (iu >= 0) { TestarUI(iu + 1 < Args.Length ? Args[iu + 1] : null); return; }
#endif
        t += dt;
        tTela += dt;
        Som.Relogio = t;
        AjustarEscala();
        Entrada.Atualizar(IsActive || roteiro != null);
        if (roteiro != null) roteiro.Atualizar(dt);
        // perdeu o foco no celular: pausa
        if (!IsActive && TelaAtual == Tela.Jogo && !Pausado && P != null && !P.Terminou && roteiro == null) Pausar(true);

        switch (TelaAtual)
        {
            case Tela.Titulo: AtualizarTitulo(dt); break;
            case Tela.Mapas: AtualizarMapas(dt); break;
            case Tela.Jogo: AtualizarJogo(dt); break;
        }
        if (TelaAtual != Tela.Jogo)
        {
            Particulas.Atualizar(dt);
            Fx.Atualizar(dt, null);
        }
        base.Update(gameTime);
    }

    public void Pausar(bool sim)
    {
        if (P == null || P.Terminou) return;
        Pausado = sim;
        Som.PausarMusica(sim);
        Som.Tocar("menu", 0.6f);
        Entrada.Consumir();
    }

    void AtualizarJogo(float dt)
    {
        if (Pausado) { AtualizarPausa(); return; }
        if (P.Terminou)
        {
            P.Atualizar(dt);
            AtualizarFim();
            return;
        }
        bool consumiu = Hud.Atualizar(P, () => Pausar(true));
        if (Pausado) return;
        if (!consumiu && Entrada.Tocou && P.Arrastando < 0) P.TocarMapa(Entrada.Pos);
        P.Atualizar(dt);
    }

    protected override void Draw(GameTime gameTime)
    {
        AjustarEscala();
        DesenharTela();
        GraphicsDevice.SetRenderTarget(null);
        GraphicsDevice.Clear(new Color(43, 29, 20));
        sb.Begin(samplerState: SamplerState.PointClamp);
        sb.Draw(tela, new Rectangle((int)Entrada.Desloc.X, (int)Entrada.Desloc.Y, (int)Math.Round(Layout.W * Layout.Escala), (int)Math.Round(Layout.H * Layout.Escala)), Color.White);
        sb.End();
        if (roteiro != null) roteiro.DepoisDeDesenhar(GraphicsDevice);
        base.Draw(gameTime);
    }

    /// <summary>grava a tela lógica ampliada (vizinho mais próximo) no tamanho da janela</summary>
    public void Capturar(string caminho)
    {
        var pp = GraphicsDevice.PresentationParameters;
        int w = pp.BackBufferWidth, h = pp.BackBufferHeight;
        using var alvo = new RenderTarget2D(GraphicsDevice, w, h);
        GraphicsDevice.SetRenderTarget(alvo);
        GraphicsDevice.Clear(new Color(43, 29, 20));
        sb.Begin(samplerState: SamplerState.PointClamp);
        sb.Draw(tela, new Rectangle((int)Entrada.Desloc.X, (int)Entrada.Desloc.Y, (int)Math.Round(Layout.W * Layout.Escala), (int)Math.Round(Layout.H * Layout.Escala)), Color.White);
        sb.End();
        GraphicsDevice.SetRenderTarget(null);
        using (var f = System.IO.File.Create(caminho)) alvo.SaveAsPng(f, w, h);
    }

    /// <summary>desenha a tela atual no render target lógico</summary>
    void DesenharTela()
    {
        if (TelaAtual == Tela.Jogo && P != null) { P.Preparar(GraphicsDevice, sb); P.Calcular(); Hud.PrepararCache(GraphicsDevice, sb, P); }
        if (TelaAtual == Tela.Mapas) foreach (var id in Dados.Mapas) Previa(id).PrepararMini(GraphicsDevice, sb);
        GraphicsDevice.SetRenderTarget(tela);
        GraphicsDevice.Clear(new Color(43, 29, 20));
        switch (TelaAtual)
        {
            case Tela.Titulo: DesenharTitulo(); break;
            case Tela.Mapas: DesenharMapas(); break;
            case Tela.Jogo: DesenharJogo(); break;
        }
    }

    void DesenharJogo()
    {
        P.Calcular();
        sb.Begin(samplerState: SamplerState.PointClamp);
        P.DesenharCeu(sb);
        sb.End();
        var m = Matrix.CreateTranslation(P.Origem.X + Fx.Deslocamento.X, P.Origem.Y + Fx.Deslocamento.Y, 0);
        P.DesenharMundo(sb, m);
        sb.Begin(samplerState: SamplerState.PointClamp);
        if (Fx.Clarao > 0) Arte.Ret(sb, new Rectangle(0, 0, Layout.W, Layout.H), Fx.ClaraoCor * (Fx.Clarao * 0.5f));
        Hud.Desenhar(sb, P);
        if (P.Terminou) DesenharFim();
        if (Pausado) DesenharPausa();
        sb.End();
    }
}
