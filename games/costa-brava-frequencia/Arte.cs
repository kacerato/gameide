using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace FrequenciaPirata;

public class Arte
{
    const string Letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?+-.,:/<> ÁÉÍÓÚÊÂÃÕÇÀ";
    public static readonly Color Tinta = new Color(16,13,37);
    public static readonly Color Noite = new Color(36,26,72);
    public static readonly Color Mar = new Color(43,57,97);
    public static readonly Color Rosa = new Color(252,90,94);
    public static readonly Color Claro = new Color(255,246,215);
    public static readonly Color Ouro = new Color(255,199,72);
    public static readonly Color Agua = new Color(80,241,214);
    public static readonly Color Nevoa = new Color(170,188,227);
    public SpriteBatch Lote;
    public Folha Iara, Davi, Drone;
    public Dictionary<string, Texture2D> Sprites=new Dictionary<string, Texture2D>();
    Texture2D pixel, fonte;
    public Arte(GraphicsDevice gpu)
    {
        Lote=new SpriteBatch(gpu);
        pixel=new Texture2D(gpu,1,1);
        pixel.SetData(new[] { Color.White });
        foreach(string id in new[] {"fonte","logo","ceu","cidade","fachadas","barco","torre","disco",
                                   "escritorio","coqueiros","davi-retrato","iara-retrato"})
        {
            using var src=TitleContainer.OpenStream("Content/"+id+".png");
            Sprites[id]=Texture2D.FromStream(gpu,src);
        }
        fonte=Sprites["fonte"];
        Iara=new Folha(gpu,"iara");
        Davi=new Folha(gpu,"davi");
        Drone=new Folha(gpu,"drone");
    }
    public void Ret(int x,int y,int w,int h,Color c)
    {
        if(w>0 && h>0) Lote.Draw(pixel,new Rectangle(x,y,w,h),c);
    }
    public void Artefato(string nome,int x,int y,int w,int h)
    {
        Lote.Draw(Sprites[nome],new Rectangle(x,y,w,h),Color.White);
    }
    public void Parte(string nome,int x,int y,int w,int h,int u,int v,int sw,int sh)
    {
        Lote.Draw(Sprites[nome],new Rectangle(x,y,w,h),new Rectangle(u,v,sw,sh),Color.White);
    }
    public void Pose(Folha f,string acao,float t,int x,int y,bool virar)
    {
        var q=f.Quadro(acao,t);
        Lote.Draw(f.Textura,new Vector2(x,y),q,Color.White,0f,new Vector2(q.Width*.5f,q.Height*.5f),1f,
                  virar?SpriteEffects.FlipHorizontally:SpriteEffects.None,0f);
    }
    public void Texto(string s,int x,int y,int k,Color c,bool centro=true)
    {
        if(centro) x-=(s.Length*6-1)*k/2;
        for(int j=0;j<s.Length;j++)
        {
            int p=Letras.IndexOf(s[j]);
            if(p>=0 && s[j]!=' ') Lote.Draw(fonte,new Rectangle(x,y-k*3,k*5,k*12),new Rectangle(p*6,0,5,12),c);
            x+=6*k;
        }
    }
    public void Placa(int x,int y,int w,int h,Color fundo,Color borda)
    {
        Ret(x+4,y,w-8,h,borda);
        Ret(x,y+4,w,h-8,borda);
        Ret(x+4,y+1,w-8,h-2,fundo);
        Ret(x+1,y+4,w-2,h-8,fundo);
    }
    public void Linha(int x,int y,int x2,int y2,int w,Color c)
    {
        float r=MathF.Atan2(y2-y,x2-x);
        float len=Travessia.Distancia(x,y,x2,y2);
        Lote.Draw(pixel,new Vector2(x,y),null,c,r,Vector2.Zero,new Vector2(len,w),SpriteEffects.None,0f);
    }
    public void Estrela(int x,int y,int r,Color c)
    {
        Ret(x-r,y,2*r+1,1,c);Ret(x,y-r,1,2*r+1,c);
    }
    public void Mira(int x,int y,int w,int h,Color c)
    {
        for(int i=0;i<2;i++)
        {
            Ret(x+w*i-2*i,y,2,9,c);Ret(x+w*i-10*i,y,10,2,c);
            Ret(x+w*i-2*i,y+h-9,2,9,c);Ret(x+w*i-10*i,y+h-2,10,2,c);
        }
    }
}