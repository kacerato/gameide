using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;

namespace MeuJogo;

public class Game1 : Game
{
    GraphicsDeviceManager video;
    SpriteBatch lote;
    Texture2D ceu, cidade, drone;

    Vector2 alvo = new Vector2(270, 410);
    Vector2 pos = new Vector2(270, 410);
    float tempo;

    public Game1()
    {
        video = new GraphicsDeviceManager(this);
        video.PreferredBackBufferWidth = 540;
        video.PreferredBackBufferHeight = 960;
        IsMouseVisible = true;
    }

    Texture2D Ler(string nome)
    {
        using var arq = TitleContainer.OpenStream("Content/" + nome + ".png");
        return Texture2D.FromStream(GraphicsDevice, arq);
    }

    protected override void LoadContent()
    {
        lote = new SpriteBatch(GraphicsDevice);
        ceu = Ler("ceu");
        cidade = Ler("cidade");
        drone = Ler("drone");
    }

    protected override void Update(GameTime jogo)
    {
        float dt = (float)jogo.ElapsedGameTime.TotalSeconds;
        tempo += dt;

        var mouse = Mouse.GetState();
        if (mouse.LeftButton == ButtonState.Pressed)
            alvo = new Vector2(mouse.X, mouse.Y);
        foreach (var toque in TouchPanel.GetState())
            alvo = toque.Position;

        // O drone vai alcançando o toque.
        alvo.X = MathHelper.Clamp(alvo.X, 58, 482);
        alvo.Y = MathHelper.Clamp(alvo.Y, 48, 912);
        pos += (alvo - pos) * MathHelper.Min(1f, dt * 5);
        base.Update(jogo);
    }

    protected override void Draw(GameTime jogo)
    {
        GraphicsDevice.Clear(Color.Black);
        lote.Begin(samplerState: SamplerState.PointClamp);

        int fundo = (int)(pos.X * 0.12f);
        int meio = (int)(pos.X * 0.75f);
        lote.Draw(ceu, new Rectangle(-126 - fundo, 0, 792, 1180), Color.White);
        lote.Draw(cidade, new Rectangle(-meio, 245, 1072, 824), Color.White);

        // Seis quadros de hélice.
        int i = (int)(tempo * 17) % 6;
        var quadro = new Rectangle(i * 38, 0, 38, 26);
        var onde = new Rectangle((int)pos.X - 57, (int)pos.Y - 39, 114, 78);
        lote.Draw(drone, onde, quadro, Color.White);
        lote.End();
        base.Draw(jogo);
    }
}