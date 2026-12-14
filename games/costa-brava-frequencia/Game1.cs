using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using Microsoft.Xna.Framework.Input.Touch;
namespace FrequenciaPirata;

public class Game1 : Game
{
    public static string[] Args = new string[0];
    public Travessia Jogo = new Travessia();
    GraphicsDeviceManager video;
    Arte arte;
    Radio radio;
    Dictionary<string, SoundEffect> som=new Dictionary<string, SoundEffect>();
    SoundEffectInstance musica;
    bool audio=true, aguardaSoltar;
    float tempo;
    Entrada anterior=new Entrada();
    Entrada entrada=new Entrada();
#if !WEB
    Captura filme;
#endif
    public Game1()
    {
        video=new GraphicsDeviceManager(this);
        Content.RootDirectory="Content";
        IsMouseVisible=true;
        IsFixedTimeStep=false;
        video.PreferredBackBufferWidth=540;
        video.PreferredBackBufferHeight=960;
#if !WEB
        if(Args.Length==2 && Args[0]=="--capturar")
        {
            filme=new Captura(Args[1]);
            video.SynchronizeWithVerticalRetrace=false;
            InactiveSleepTime=TimeSpan.Zero;
        }
#endif
    }
    protected override void Initialize()
    {
        Window.Title="Costa Brava • Frequência Pirata";
        base.Initialize();
    }
    protected override void LoadContent()
    {
        arte=new Arte(GraphicsDevice);
        radio=new Radio(arte,Jogo);
#if !WEB
        if(filme!=null) {filme.Abrir(GraphicsDevice);return;}
#endif
        try
        {
            foreach(string id in new[]{"sintonia","salto","duplo","troca","disco","queda","drone","foto","cabo","final"})
            {
                using var arq=TitleContainer.OpenStream("Content/"+id+".wav");
                som[id]=SoundEffect.FromStream(arq);
            }
            musica=som["sintonia"].CreateInstance(); musica.IsLooped=true;musica.Volume=.58f;musica.Play();
        }
        catch(NoAudioHardwareException){audio=false;}
    }
    protected override void UnloadContent()
    {
        if(musica!=null)musica.Dispose();
        foreach(var s in som.Values)s.Dispose();
#if !WEB
        if(filme!=null)filme.Fechar();
#endif
    }
    void Dedo(Entrada e,Vector2 onde)
    {
        var pp=GraphicsDevice.PresentationParameters;
        float escala=MathF.Min(pp.BackBufferWidth/270f,pp.BackBufferHeight/480f);
        float x=(onde.X-pp.BackBufferWidth*.5f)/escala+135;
        float y=(onde.Y-pp.BackBufferHeight*.5f)/escala+240;
        if(x<0 || x>270 || y<0 || y>480)return;
        if(Jogo.Tela==Cena.Titulo || Jogo.Tela==Cena.Final || Jogo.Tela==Cena.Foto || Jogo.Tela==Cena.Pausa)
        {
            if(Jogo.Tela==Cena.Foto || y>278)e.Usar=true;
            return;
        }
        if(y<52 && x>=185)
        {
            if(x<226)e.Mudo=true;else e.Pausa=true;
            return;
        }
        if(Jogo.Tela==Cena.Drone && x<115 && y>=351)
        {
            e.X=Travessia.Limite((x-59)/27,-1,1);
            e.Y=Travessia.Limite((435-y)/14,-1,1);
            return;
        }
        if(y<404)return;
        if(x<108)e.X=x<55?-1:1;
        else if(Jogo.Tela==Cena.Drone || Jogo.Tela==Cena.Mesa)
        {
            if(x<172)e.Trocar=true;else e.Usar=true;
        }
        else if(x<163)e.Trocar=true;
        else if(x<215)e.Usar=true;
        else e.Pular=true;
    }
    void LerEntrada()
    {
        var e=new Entrada();
        var k=Keyboard.GetState();
        if(k.IsKeyDown(Keys.A)||k.IsKeyDown(Keys.Left))e.X=-1;
        if(k.IsKeyDown(Keys.D)||k.IsKeyDown(Keys.Right))e.X=1;
        if(k.IsKeyDown(Keys.W)||k.IsKeyDown(Keys.Up))e.Y=1;
        if(k.IsKeyDown(Keys.S)||k.IsKeyDown(Keys.Down))e.Y=-1;
        e.Pular=k.IsKeyDown(Keys.Space)||(Jogo.Tela==Cena.Cobertura && e.Y>0);
        e.Trocar=k.IsKeyDown(Keys.Q);
        e.Usar=k.IsKeyDown(Keys.E)||k.IsKeyDown(Keys.Enter);
        e.Pausa=k.IsKeyDown(Keys.P)||k.IsKeyDown(Keys.Escape);
        e.Mudo=k.IsKeyDown(Keys.M);
        var m=Mouse.GetState();
        bool apontou=m.LeftButton==ButtonState.Pressed;
        if(apontou && !aguardaSoltar)Dedo(e,new Vector2(m.X,m.Y));
        foreach(var p in TouchPanel.GetState())
            if(p.State==TouchLocationState.Pressed || p.State==TouchLocationState.Moved)
            {
                apontou=true;
                if(!aguardaSoltar)Dedo(e,p.Position);
            }
        if(!apontou)aguardaSoltar=false;
        else if(Jogo.Tela==Cena.Titulo || Jogo.Tela==Cena.Final || Jogo.Tela==Cena.Pausa || Jogo.Tela==Cena.Foto)aguardaSoltar=true;
        entrada.X=e.X; entrada.Y=e.Y;
        entrada.Pular=e.Pular&&!anterior.Pular;
        entrada.Usar=e.Usar&&!anterior.Usar;
        entrada.Trocar=e.Trocar&&!anterior.Trocar;
        entrada.Pausa=e.Pausa&&!anterior.Pausa;
        if(e.Mudo && !anterior.Mudo && musica!=null)
        {
            audio=!audio;
            if(audio)musica.Resume();else musica.Pause();
        }
        anterior=e;
    }
    protected override void Update(GameTime gameTime)
    {
#if !WEB
        if(filme!=null)return;
#endif
        LerEntrada();
        float dt=MathF.Min(.05f,(float)gameTime.ElapsedGameTime.TotalSeconds);
        if(Jogo.Tela!=Cena.Pausa)tempo+=dt;
        Jogo.Passo(dt,entrada);
        if(audio && Jogo.Som!="" && som.ContainsKey(Jogo.Som))som[Jogo.Som].Play();
        base.Update(gameTime);
    }
    protected override void Draw(GameTime gameTime)
    {
#if !WEB
        if(filme!=null)
        {
            entrada=filme.Avancar(Jogo,GraphicsDevice);tempo=filme.Instante;
        }
#endif
        var pp=GraphicsDevice.PresentationParameters;
        float escala=MathF.Min(pp.BackBufferWidth/270f,pp.BackBufferHeight/480f);
        float dx=(pp.BackBufferWidth-escala*270)*.5f;
        float dy=(pp.BackBufferHeight-escala*480)*.5f;
#if !WEB
        if(filme!=null){escala=2;dx=0;dy=0;}
#endif
        var mat=Matrix.CreateScale(escala,escala,1)*Matrix.CreateTranslation(dx,dy,0);
        GraphicsDevice.Clear(Arte.Tinta);
        arte.Lote.Begin(samplerState:SamplerState.PointClamp,transformMatrix:mat);
        radio.Desenhar(tempo,audio,entrada);
        arte.Lote.End();
#if !WEB
        if(filme!=null && filme.Gravar(Jogo,GraphicsDevice))Exit();
#endif
        base.Draw(gameTime);
    }
}