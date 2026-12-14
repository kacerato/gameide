using System;
using Microsoft.Xna.Framework;
using static FrequenciaPirata.Arte;
namespace FrequenciaPirata;

public class Paisagem
{
    Arte a;
    Travessia j;
    int ox,oy;
    float t;
    public Paisagem(Arte arte,Travessia jogo)
    {
        a=arte;j=jogo;
    }

    public void Fundo(float tempo,float x,float altura)
    {
        t=tempo;
        int baseX=(int)(x*.24f);
        int baseY=(int)(altura*.085f);
        a.Artefato("ceu",-36-(int)(x*.09f),-32+baseY/3,396,590);
        for(int i=0;i<12;i++)
        {
            int u=(int)(i*101+baseY/4)%275;
            int v=10+i*91%134;
            if(MathF.Sin(i*2.6f+t*1.8f)>.75f)a.Estrela(u,v,2,i%2==0?Agua:Claro);
        }
        int heli=(int)(t*33+117)%336-33;
        int hy=(int)(68+MathF.Sin(t)*5);
        a.Ret(heli,hy,10,4,Tinta);a.Ret(heli+4,hy-2,3,3,Tinta);
        a.Ret(heli+8,hy,2,1,Agua);a.Ret(heli-8,hy+1,8,1,Tinta);
        a.Ret(heli-8,hy-2,2,4,Tinta);
        int asa=3+(int)(MathF.Sin(t*24)*6);
        a.Ret(heli-asa,hy-3,Math.Max(3,asa*2+10),1,Tinta);
        if(MathF.Sin(7*t)>.15f)a.Estrela(heli-9,hy-2,1,Rosa);
        int sx=-56-baseX,sy=82+baseY;
        a.Artefato("cidade",sx,sy,536,412);
        for(int k=0;k<14;k++)
        {
            int u=(int)(k*91+t*(k%2==0?32:21))%371-56;
            if(k%2==1)u=270-u;
            a.Ret(u,sy+286,7,3,Tinta);
            a.Ret(u+2,sy+285,4,1,Mar);
            a.Ret(u+(k%2==0?5:0),sy+287,2,1,Claro);
            a.Ret(u+(k%2==0?0:5),sy+287,2,1,Rosa);
        }
        int bx=(int)(32+t*17)%440-75-baseX/3;
        int by=sy+262+(int)(2*MathF.Sin(t*2));
        a.Artefato("barco",bx,by,32,18);
        a.Ret(bx-7,by+14,11,1,Agua);a.Ret(bx-13,by+16,19,1,Nevoa);
        for(int k=0;k<12;k++)
            a.Ret((int)(213+t*7+k*29)%296-11,sy+233+k*23%144,5+k%7,1,k%3==0?Nevoa:Mar);
    }

    int U(float x) => (int)MathF.Round(x)+ox;
    int V(float y) => oy-(int)MathF.Round(y);
    void Fachada(int i)
    {
        int w=Rota.Largura[i],x=U(Rota.Centro[i]),y=V(Rota.Altura[i]);
        if(x<-w || x>270+w || y>480 || y<-175)return;
        if(i==0 || i==3 || i==9 || i==12)
            a.Artefato("coqueiros",x-w/2-50,y-101,105,105);
        a.Parte("fachadas",x-w/2,y,w,178,(i%4)*128,(i/4)*178,128,178);
        for(int k=0;k<3;k++)
        {
            int mx=x-w/2+6+12*k;
            a.Ret(mx,y-6,9,6,Tinta);
            a.Ret(mx+2,y-8,2,4,k==0?Rosa:Mar);
            a.Ret(mx+1,y-6,6,1,Nevoa);
        }
        if(i==13)
        {
            a.Artefato("torre",x-25,y-95,50,96);
            if(MathF.Sin(t*7)>.25f)a.Estrela(x-1,y-94,4,Rosa);
        }
    }

    void Foto(int etapa)
    {
        int x=U(Rota.FotoX[etapa]),y=V(Rota.FotoY[etapa]);
        if(y<-88 || y>540 || x<-66 || x>336)return;
        a.Parte("escritorio",x-66,y-56,132,108,0,108*etapa,132,108);
        if(etapa==j.Bairro && j.Fotos==j.Bairro)
        {
            a.Mira(x-21,y-20,42,40,j.Mira?Agua:Ouro);
            if(x>40 && x<230 && j.Tela!=Cena.Drone && y>137)
            {
                a.Placa(x-38,y-66,76,16,Tinta,Rosa);
                a.Texto("PROVA 0"+(etapa+1),x,y-61,1,Claro);
            }
        }
    }

    void Cabo(int etapa)
    {
        int i=Rota.Origem[etapa],k=Rota.Fim[etapa];
        int x=U(Rota.Centro[i]),y=V(Rota.Altura[i])-63;
        int p=U(Rota.Centro[k]),q=V(Rota.Altura[k])-63;
        if(y<5 || q>480)return;
        bool ligado=j.Fotos>etapa;
        Color luz=ligado?Agua:Rosa;
        a.Linha(x,y,p,q,4,Tinta);
        a.Linha(x,y,p,q,1,ligado?Agua:Nevoa);
        for(int z=0;z<2;z++)
        {
            int xx=z==0?x:p, yy=z==0?y:q;
            a.Ret(xx-3,yy,7,63,Tinta);
            a.Ret(xx-1,yy+6,2,56,Mar);
            a.Ret(xx-7,yy-3,15,10,Tinta);a.Ret(xx-5,yy-1,11,4,luz);
            a.Ret(xx-8,yy+56,18,7,Tinta);
            a.Ret(xx-6,yy+57,14,1,luz);
        }
        if(ligado)
        {
            float pos=(t*.44f)%1;
            a.Estrela((int)(x+(p-x)*pos),(int)(y+(q-y)*pos),3,Claro);
        }
    }

    void Jogador()
    {
        int x=U(j.X),y=V(j.Y);
        bool cabo=j.Tela==Cena.Cabo;
        string nome=cabo?"cabo":!j.TocaChao?"pular":MathF.Abs(j.VX)>5?"correr":
                      j.Tela==Cena.Drone || j.Tela==Cena.Mesa?"radio":"parado";
        if(j.TocaChao)a.Ret(x-13,y,26,2,Tinta);
        if(cabo)
        {
            int f=(int)(MathF.Sin(j.Curso*3.14159f)*5);
            a.Ret(x-2,y-64-f,4,18+f,Ouro);a.Ret(x-8,y-67-f,16,7,Tinta);
            a.Ret(x-6,y-66-f,12,3,Ouro);a.Ret(x-7,y-45,14,3,Mar);
            for(int n=0;n<4;n++)a.Estrela(x+(int)(12*MathF.Sin(3*n+t*7)),y-61+n*4,1+n%2,n%2==0?Claro:Ouro);
        }
        if(j.Giro>0 && !j.TocaChao)
        {
            int r=19-(int)(j.Giro*43);
            for(int n=0;n<6;n++) a.Estrela((int)(x+r*MathF.Cos(n*1.0472f)),(int)(y+r*MathF.Sin(n*1.0472f)),2,n%2==0?Rosa:Agua);
        }
        a.Pose(j.Davi?a.Davi:a.Iara,nome,t,x,y-28,j.Lado<0);
    }

    void Seta(int px,int py,Color c)
    {
        int x=(int)Travessia.Limite(px,16,254);
        int y=(int)Travessia.Limite(py,83,360)+(int)(MathF.Sin(4*t)*3);
        a.Placa(x-10,y-10,21,21,Tinta,c);
        if(px>255 || px<15)
        {
            int lado=px>255?1:-1;
            a.Ret(x-5,y-1,11,3,c);
            for(int i=0;i<=4;i++)a.Ret(x+i*lado,y-5+i,2,11-2*i,c);
        }
        else
        {
            for(int i=0;i<=4;i++)a.Ret(x-5+i,y+i-2,11-2*i,2,c);
        }
    }

    public void CenaUrbana(float tempo)
    {
        ox=-(int)Travessia.Limite(j.FocoX-135,0,229);
        oy=280+(int)j.FocoY;
        Fundo(tempo,j.FocoX,j.FocoY);
        bool emCabo=j.Tela==Cena.Cabo;
        if(j.Bairro<3)
        {
            Foto(j.Bairro);
            int ax=U(Rota.AtalhoX[j.Bairro]),ay=V(Rota.AtalhoY[j.Bairro]);
            a.Ret(ax-26,ay,52,9,Tinta);a.Ret(ax-25,ay,50,2,Nevoa);
            for(int k=0;k<6;k++)a.Ret(ax-21+k*8,ay+4,4,2,Mar);
        }
        int superior=j.Bairro==3?13:Rota.Origem[j.Bairro];
        if(emCabo)superior=Rota.Fim[j.Bairro];
        int inferior=j.Bairro==0?0:Rota.Fim[j.Bairro-1];
        for(int i=superior;i>=inferior;i--) Fachada(i);
        if(j.Bairro<3)Cabo(j.Bairro);
        for(int k=0;k<4;k++)
        {
            if(j.Vinil[k])continue;
            int x=U(Rota.DiscoX[k]),y=V(Rota.DiscoY[k])+(int)(3*MathF.Sin(4*t));
            if(y<-12 || y>492 || x<-12 || x>282)continue;
            a.Artefato("disco",x-12,y-12,24,24);
            a.Estrela(x+9,y-8,1+(int)(t*6)%3,Ouro);
        }
        Jogador();
        if(j.Tela==Cena.Drone)
        {
            int x=U(j.DroneX),y=V(j.DroneY);
            int qx=U(Rota.FotoX[j.Bairro]),qy=V(Rota.FotoY[j.Bairro]);
            if(!j.Mira)Seta(qx,qy-58,Ouro);
            Color c=j.Mira?Agua:Claro;
            a.Mira(x-26,y-21,52,42,c);a.Estrela(x,y,4,c);
            a.Pose(a.Drone,"voar",t,x,y-26+(int)(2*MathF.Sin(t*5)),false);
            if(j.Mira) a.Ret(x-21,y+24,(int)(42*j.FotoTempo),2,Agua);
        }
        else if(j.Tela==Cena.Cobertura)
        {
            int alvo=(j.Estacao?j.Piso:j.Proximo);
            if(j.Bairro==3 && alvo>13)alvo=13;
            if(!j.Base && !j.Antena && Travessia.Distancia(j.X,j.Y,Rota.Centro[alvo],Rota.Altura[alvo])>38)
                Seta(U(Rota.Centro[alvo]),V(Rota.Altura[alvo])-26,Ouro);
            if(j.Base || j.Antena)Seta(U(Rota.Centro[j.Piso]),V(Rota.Altura[j.Piso])-85,Agua);
        }
    }
}