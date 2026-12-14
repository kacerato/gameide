using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace CoroaDeFerrugem;

public enum Tela { Titulo, Jogo, Pausa, Fim, Mapa, Final }

/// <summary>
/// Coroa de Ferrugem: um rei deposto retoma o próprio castelo, sala por sala.
/// Área central de 320x180, com cenário estendido e amostragem de vizinho mais próximo.
/// </summary>
public partial class Game1 : Game
{
    GraphicsDeviceManager graphics;
    SpriteBatch sb;
    Mundo mundo;
    Tela tela = Tela.Titulo;
    int sel;
    float t;
    bool temSave;
    JsonValue titulo;
    Matrix baseM = Matrix.Identity;
    Vector2 desloc;
    public static string[] Args = new string[0];
    Roteiro roteiro;
    float tFinal;

    public Game1()
    {
        graphics = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
        bool movel = false;
        try { movel = OperatingSystem.IsAndroid() || OperatingSystem.IsIOS(); } catch (Exception) { }
        if (movel)
        {
            graphics.IsFullScreen = true;
            graphics.SupportedOrientations = DisplayOrientation.LandscapeLeft | DisplayOrientation.LandscapeRight;
        }
    }

    protected override void Initialize()
    {
        if (!OperatingSystem.IsAndroid() && !OperatingSystem.IsIOS())
        {
            graphics.PreferredBackBufferWidth = 960;
            graphics.PreferredBackBufferHeight = 540;
            graphics.ApplyChanges();
            Window.AllowUserResizing = true;
        }
        Window.Title = "Coroa de Ferrugem";
        base.Initialize();
    }

    protected override void LoadContent()
    {
        sb = new SpriteBatch(GraphicsDevice);
        Arte.Iniciar(GraphicsDevice);
        Entrada.Iniciar();
        titulo = Arte.LerJson("assets/titulo.json");
        temSave = Save.Existe();
        mundo = new Mundo();
        roteiro = Roteiro.Criar(Args, this);
    }

    public void ComecarJogo(bool continuar)
    {
        mundo = new Mundo();
        if (continuar) mundo.Continuar(); else mundo.NovoJogo();
        tela = Tela.Jogo;
        sel = 0;
        Entrada.Consumir();
    }

    public Mundo MundoAtual => mundo;
    public Tela TelaAtual => tela;

    void CalcularEscala()
    {
        var pp = GraphicsDevice.PresentationParameters;
        CalcularEscala(pp.BackBufferWidth, pp.BackBufferHeight);
    }

    void CalcularEscala(int w, int h)
    {
        if (w <= 0 || h <= 0) return;
        float s = Layout.Ajustar(w, h);
        desloc = new Vector2((float)Math.Floor((w - Mundo.TelaW * s) / 2f), (float)Math.Floor((h - Mundo.TelaH * s) / 2f));
        baseM = Matrix.CreateScale(s, s, 1f) * Matrix.CreateTranslation(desloc.X, desloc.Y, 0f);
        Entrada.Escala = s;
        Entrada.Desloc = desloc;
    }

    protected override void Update(GameTime gameTime)
    {
#if !ANDROID
        int teste = Array.IndexOf(Args, "--teste-ui");
        if (teste >= 0)
        {
            TestarUI(teste + 1 < Args.Length ? Args[teste + 1] : null);
            return;
        }
#endif
        float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;
        if (dt > 0.05f) dt = 0.05f;
        t += dt;
        CalcularEscala();
        if (roteiro != null) roteiro.Atualizar(dt);
        Entrada.Atualizar(tela == Tela.Jogo);

        switch (tela)
        {
            case Tela.Titulo: AtualizarTitulo(); break;
            case Tela.Jogo:
                mundo.Atualizar(dt);
                if (Entrada.Apertou(Acao.Pausa) && !mundo.EmTransicao) { tela = Tela.Pausa; sel = 0; Som.Tocar("menu"); }
                if (mundo.FimDeFase) { tela = Tela.Fim; sel = 0; }
                if (mundo.FimDeJogo) { tFinal += dt; if (tFinal > 2.2f) { tela = Tela.Final; sel = 0; tFinal = 0; Entrada.Consumir(); } }
                break;
            case Tela.Mapa:
                if (Entrada.Apertou(Acao.Pausa) || Entrada.Apertou(Acao.Pulo) || Entrada.Apertou(Acao.Martelo) || Entrada.Toques.Count > 0) { tela = Tela.Pausa; Entrada.Consumir(); }
                break;
            case Tela.Final:
                tFinal += dt;
                if (tFinal > 1.5f && (Entrada.Apertou(Acao.Pulo) || Entrada.Apertou(Acao.Martelo) || Entrada.Apertou(Acao.Pausa) || Entrada.Toques.Count > 0))
                {
                    tela = Tela.Titulo; sel = 0; temSave = Save.Existe(); tFinal = 0; Entrada.Consumir();
                }
                break;
            case Tela.Pausa: AtualizarPausa(); break;
            case Tela.Fim:
                if (Entrada.Apertou(Acao.Pulo) || Entrada.Apertou(Acao.Martelo) || Entrada.Apertou(Acao.Pausa) || Entrada.Toques.Count > 0)
                {
                    tela = Tela.Titulo; sel = 0; temSave = Save.Existe(); Entrada.Consumir();
                }
                break;
        }
        base.Update(gameTime);
    }

    string[] OpcoesTitulo() { return temSave ? new[] { "CONTINUAR", "NOVO JOGO" } : new[] { "COMEÇAR" }; }

    void AtualizarTitulo()
    {
        var op = OpcoesTitulo();
        if (Entrada.Apertou(Acao.Cima)) { sel = (sel + op.Length - 1) % op.Length; Som.Tocar("menu"); }
        if (Entrada.Apertou(Acao.Baixo)) { sel = (sel + 1) % op.Length; Som.Tocar("menu"); }
        int toque = Hud.Menu(sb, op, sel, 160, 132, false);
        if (toque < 0 && !temSave && Entrada.Toques.Count > 0) toque = 0;
        if (toque >= 0) sel = toque;
        if (toque >= 0 || Entrada.Apertou(Acao.Pulo) || Entrada.Apertou(Acao.Martelo) || Entrada.Apertou(Acao.Pausa))
        {
            Som.Tocar("confirma");
            ComecarJogo(temSave && sel == 0);
        }
    }

    static readonly string[] OpPausa = { "CONTINUAR", "MAPA", "VOLTAR À BANDEIRA", "SOM", "SAIR PARA O TÍTULO" };

    void AtualizarPausa()
    {
        if (Entrada.Apertou(Acao.Pausa)) { tela = Tela.Jogo; Entrada.Consumir(); return; }
        if (Entrada.Apertou(Acao.Cima)) { sel = (sel + OpPausa.Length - 1) % OpPausa.Length; Som.Tocar("menu"); }
        if (Entrada.Apertou(Acao.Baixo)) { sel = (sel + 1) % OpPausa.Length; Som.Tocar("menu"); }
        int toque = Hud.Menu(sb, OpcoesPausa(), sel, 160, 49, false);
        if (toque >= 0) sel = toque;
        if (toque >= 0 || Entrada.Apertou(Acao.Pulo) || Entrada.Apertou(Acao.Martelo))
        {
            Som.Tocar("confirma");
            switch (sel)
            {
                case 0: tela = Tela.Jogo; break;
                case 1: tela = Tela.Mapa; break;
                case 2:
                    mundo.Entrar(mundo.CheckSala, mundo.CheckNome, true);
                    tela = Tela.Jogo;
                    break;
                case 3: Som.Mudo = !Som.Mudo; break;
                case 4: tela = Tela.Titulo; sel = 0; temSave = Save.Existe(); break;
            }
            Entrada.Consumir();
        }
    }

    string[] OpcoesPausa()
    {
        return new[] { OpPausa[0], OpPausa[1], OpPausa[2], Som.Mudo ? "SOM: DESLIGADO" : "SOM: LIGADO", OpPausa[4] };
    }

    protected override void Draw(GameTime gameTime)
    {
        CalcularEscala();
        DesenharCena();
        if (roteiro != null) roteiro.DepoisDeDesenhar(GraphicsDevice);
        base.Draw(gameTime);
    }

    void DesenharCena(bool emTeste = false)
    {
        Hud.Limite = null;
        GraphicsDevice.Clear(Color.Black);
        if (tela == Tela.Titulo) DesenharTitulo();
        else
        {
            mundo.Desenhar(sb, baseM, tela == Tela.Jogo);
            sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: baseM);
            if (Fx.Flash > 0) Arte.Ret(sb, Layout.Tela, Fx.FlashCor * Math.Min(0.5f, Fx.Flash * 4f));
            if (tela == Tela.Jogo)
            {
                Hud.Desenhar(sb, mundo);
                Entrada.DesenharBotoes(sb, mundo.Rei.Centro - mundo.Cam);
            }
            if (mundo.Fade > 0 && !emTeste) Arte.Ret(sb, Layout.Tela, Color.Black * mundo.Fade);
            if (tela == Tela.Pausa) DesenharPausa();
            if (tela == Tela.Fim) DesenharFim();
            if (tela == Tela.Mapa) Hud.DesenharMapa(sb, mundo, t);
            if (tela == Tela.Final) DesenharFinal();
            sb.End();
        }
    }

    void DesenharTitulo()
    {
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: baseM);
        bool desenhouFundo = false;
        if (titulo != null)
        {
            var camadas = titulo.Get("layers");
            for (int i = 0; i < camadas.Count; i++)
            {
                var c = camadas.At(i);
                string img = c.Get("image").AsString();
                if (img == "") continue;
                bool botao = c.Get("action").AsString() != "";
                if (botao && temSave) continue; // com save, o menu substitui o botão "jogar"
                float y = c.Get("y").AsFloat();
                if (botao) y += (float)Math.Round(Math.Sin(t * 3) * 1.5);
                var tex = Arte.Tex(img.Replace(".png", ""));
                if (img == "fundo.png")
                {
                    var area = Layout.Tela;
                    float k = Math.Max(area.Width / (float)tex.Width, area.Height / (float)tex.Height);
                    sb.Draw(tex, new Vector2(160, 90), null, Color.White, 0, new Vector2(tex.Width/2f, tex.Height/2f), k, SpriteEffects.None, 0);
                }
                else
                {
                    if (botao) y = Math.Min(y, Layout.Segura.Bottom - tex.Height - 3);
                    sb.Draw(tex, new Vector2(c.Get("x").AsFloat(), y), Color.White);
                }
                desenhouFundo = true;
            }
        }
        if (!desenhouFundo)
        {
            sb.Draw(Arte.Tex("parallax-1"), Vector2.Zero, Color.White);
            Texto.Desenhar(sb, "COROA DE FERRUGEM", 160, 50, Hud.Ouro, 2, 1);
        }
        if (temSave)
        {
            Hud.Caixa(sb, 91, 120, 138, 52);
            Hud.Menu(sb, OpcoesTitulo(), sel, 160, 132, true);
            Hud.Limite = null;
        }
        Texto.Desenhar(sb, "V0.2", Layout.Segura.Right - 5, Layout.Segura.Bottom - 11, Hud.Creme, 1, 2, false);
        sb.End();
    }

    void DesenharPausa()
    {
        Arte.Ret(sb, Layout.Tela, Hud.Tinta * 0.6f);
        Hud.Caixa(sb, 77, 15, 166, 150);
        Texto.Desenhar(sb, "PAUSA", 160, 26, Hud.Ouro, 1, 1);
        Hud.Menu(sb, OpcoesPausa(), sel, 160, 49, true);
    }

    void DesenharFinal()
    {
        var m = mundo;
        float a = Math.Min(1f, tFinal * 1.5f);
        Arte.Ret(sb, Layout.Tela, Hud.Tinta * (0.85f * a));
        if (a < 1f) return;
        Hud.Caixa(sb, 38, 16, 244, 148);
        Arte.Regiao(sb, "ui", "coracao", new Vector2(155, 22), Color.White);
        Texto.Desenhar(sb, "A COROA VOLTOU AO REI", 160, 36, Hud.Ouro, 1, 1);
        Texto.Desenhar(sb, "O CASTELO É SEU DE NOVO, MAJESTADE.", 160, 50, Hud.Creme, 1, 1);
        int seg = (int)m.TempoJogo;
        string tempo = (seg / 60).ToString() + ":" + (seg % 60).ToString().PadLeft(2, '0');
        int y = 70;
        Linha("MOEDAS", m.Moedas + "/" + m.TotalMoedas, y); y += 13;
        Linha("JOIAS DA COROA", m.Joias + "/" + m.TotalJoias, y); y += 13;
        Linha("CORAÇÕES", m.Rei.VidaMax.ToString(), y); y += 13;
        Linha("INIMIGOS", m.Derrotados.ToString(), y); y += 13;
        Linha("QUEDAS", m.Mortes.ToString(), y); y += 13;
        Linha("TEMPO", tempo, y);
        if (tFinal > 1.5f && (int)(t * 2) % 2 == 0) Texto.Desenhar(sb, "FIM", 160, 150, Hud.Creme, 1, 1);
    }

    void Linha(string a, string b, int y)
    {
        Texto.Desenhar(sb, a, 72, y, Hud.Creme);
        Texto.Desenhar(sb, b, 248, y, Hud.Ouro, 1, 2);
    }

    void DesenharFim()
    {
        var m = mundo;
        Arte.Ret(sb, Layout.Tela, Hud.Tinta * 0.75f);
        Hud.Caixa(sb, 60, 28, 200, 124);
        Texto.Desenhar(sb, "FIM DA PRIMEIRA ALA", 160, 38, Hud.Ouro, 1, 1);
        Texto.Desenhar(sb, "O SALÃO DO TRONO AGUARDA...", 160, 52, Hud.Creme, 1, 1);
        int seg = (int)m.TempoJogo;
        string tempo = (seg / 60).ToString() + ":" + (seg % 60).ToString().PadLeft(2, '0');
        Texto.Desenhar(sb, "MOEDAS", 80, 74, Hud.Creme); Texto.Desenhar(sb, m.Moedas.ToString(), 240, 74, Hud.Ouro, 1, 2);
        Texto.Desenhar(sb, "INIMIGOS", 80, 88, Hud.Creme); Texto.Desenhar(sb, m.Derrotados.ToString(), 240, 88, Hud.Ouro, 1, 2);
        Texto.Desenhar(sb, "QUEDAS", 80, 102, Hud.Creme); Texto.Desenhar(sb, m.Mortes.ToString(), 240, 102, Hud.Ouro, 1, 2);
        Texto.Desenhar(sb, "TEMPO", 80, 116, Hud.Creme); Texto.Desenhar(sb, tempo, 240, 116, Hud.Ouro, 1, 2);
        if ((int)(t * 2) % 2 == 0) Texto.Desenhar(sb, "CONTINUAR", 160, 136, Hud.Creme, 1, 1);
    }
}
