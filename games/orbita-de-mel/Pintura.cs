using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using static OrbitaDeMel.Arte;

namespace OrbitaDeMel;

public class Pintura
{
    const float Tau = 6.2831853f;
    Arte a;
    Voo v;
    float t;
    string[] cores = { "hibisco", "iris", "lima", "sol" };

    public Pintura(Arte arte, Voo voo)
    {
        a = arte;
        v = voo;
    }

    static Vector2 Polar(float angulo, float raio)
    {
        return new Vector2(MathF.Cos(angulo)*raio, MathF.Sin(angulo)*raio);
    }

    public void Desenhar(float tempo, bool som, bool pressionado)
    {
        t = tempo;
        int ceu = v.Cena == Tela.Titulo ? 0 : v.Fase;
        a.Lote.Draw(a.Ceu[ceu], Vector2.Zero, Color.White);
        for (int j=0; j<27; j++)
        {
            float fase = t * 2 + j * 4.06f;
            int x = (int)((13 + 89*j + t * (j%3+1)) % 646) - 3;
            int y = 11 + (j*123 % 339);
            int r = 1 + (int)(1.5f*(MathF.Sin(fase)+1));
            if (r>1) a.Brilho(x,y,r, j%4==0 ? Agua : Papel);
        }
        for (int j=0; j<2; j++)
        {
            int avanco = (int)((t*153 + j*526) % 1180);
            int x = 638-avanco, y = avanco/3-34;
            if (x>0 && x<650 && y>0)
            {
                for (int k=0; k<10; k++) a.Ret(x+k*3,y-k,3,1,Lilas);
                a.Brilho(x,y,2,Papel);
            }
        }
        a.Lote.Draw(a.Folhas, Vector2.Zero, Color.White);
        if (v.Cena == Tela.Titulo) Titulo(pressionado);
        else if (v.Cena == Tela.Jardim) Jardim();
        else if (v.Cena == Tela.Final) Final(pressionado);
        else
        {
            Flores();
            Cartao(pressionado);
        }
        a.Caixa(584,10,42,40,Ameixa,Lilas);
        a.Marca(som ? 2 : 3,605,30,1.2f);
        if (v.Cena == Tela.Jardim)
        {
            a.Caixa(536,10,42,40,Ameixa,Lilas);
            a.Marca(4,557,30,1.18f);
        }
    }

    void Titulo(bool pressionado)
    {
        float b = MathF.Sin(t * 2.5f);
        a.Sprite(a.Flores, "iris",t,new Vector2(624,192+9*b),1.1f,-.15f);
        a.Sprite(a.Flores, "lima",t+.39f,new Vector2(377,352),1.3f,.22f);
        a.Sprite(a.Flores, "sol",t+.95f,new Vector2(567,310+5*b),1.54f,-.18f);
        for (int j=0; j<38; j++)
        {
            float u = (j + t*3f) * Tau/38;
            int x = (int)(479+130*MathF.Cos(u));
            int y = (int)(165+100*MathF.Sin(u)-39*MathF.Cos(u));
            a.Ret(x,y,3,3,j%4==0 ? Ouro : Lilas);
        }
        a.Sprite(a.Abelha,"orbitar",t,new Vector2(483+6*MathF.Cos(t*2),156+11*b),3.52f,.055f*b);
        a.Brilho(557,64,6,Ouro);
        a.Brilho(381,210,4,Agua);
        a.Brilho(532,247,3,Papel);
        a.Lote.Draw(a.Logo, new Rectangle(18,18+(int)(b*3),350,198),Color.White);
        a.Texto("POLINIZE A GALÁXIA",194,223,2,Papel);
        a.Botao("JOGAR",194,273,158,pressionado);
        a.Texto("TOQUE OU ESPAÇO",194,311,1,Agua);
    }

    void Flores()
    {
        for (int j=0; j<v.Ultima; j++)
        {
            var p = v.Centro(j,v.Tempo);
            var q = v.Centro(j+1,v.Tempo);
            float d = Vector2.Distance(p,q);
            for (float x=40; x<=d-40; x+=11)
            {
                var pt = Vector2.Lerp(p,q,x/d);
                int s = j<v.Atual ? 3 : 2;
                a.Ret((int)pt.X-1,(int)pt.Y-1,s,s,j<v.Atual ? Ouro : Lilas);
            }
        }
        for (int j=0; j<=v.Ultima; j++)
        {
            bool viva = j<=v.Atual;
            bool alvo = j==v.Atual+1;
            var p = v.Centro(j,v.Tempo);
            float k = v.EscalaFlor * (viva || alvo ? 1f : .78f);
            if (j==v.Atual) k += .14f*v.Pulso;
            if (alvo)
            {
                var cor = v.Alinhou ? Agua : Ouro;
                for (int m=0; m<18; m++)
                {
                    var z=p+Polar(m*Tau/18-t*.46f, 47*k);
                    a.Ret((int)z.X-1,(int)z.Y-1,3,3,cor);
                }
                int h = (int)(p.Y - 48*k - 9 + 2*MathF.Sin(4*t));
                a.Marca(j==v.Ultima ? 7 : 6,(int)p.X,h,1.18f);
            }
            string clip = viva ? cores[(j+v.Fase)%4] : "dormindo";
            a.Sprite(a.Flores,clip,t+j*.37f,p,k,.047f*MathF.Sin(t*2.3f+j));
        }
    }

    void Jardim()
    {
        Flores();
        var p = v.Lua;
        if (v.Modo == Movimento.Orbita)
        {
            for (int i=0; i<36; i++)
            {
                var z = v.Origem + Polar(i*Tau/36, Voo.Raio);
                a.Ret((int)z.X-1,(int)z.Y-1,2,2,Papel);
            }
            float d = v.Alinhou ? v.Distancia-88 : 55;
            for (float u=13+(t*26)%9; u<d; u+=9)
            {
                var z = p + v.Direcao*u;
                int k = v.Alinhou ? 5 : 3;
                if (z.X>=7 && z.X<630 && z.Y>50 && z.Y<302)
                    a.Ret((int)z.X-k/2,(int)z.Y-k/2,k,k,v.Alinhou ? Agua : Ouro);
            }
            if (v.Alinhou) a.Brilho((int)v.Alvo.X,(int)v.Alvo.Y,5,Agua);
        }
        else if (v.Modo == Movimento.Decolagem)
        {
            for (int i=1;i<10;i++)
            {
                var z=p-v.Direcao*MathF.Min(6*i, v.VooT*90);
                int k = 7-i/2;
                a.Ret((int)z.X-k/2,(int)z.Y-k/2,k,k,i%2==0 ? Ouro : Doce);
            }
        }
        if (v.Pulso>0)
        {
            var centro = v.Centro(v.Atual, v.Tempo);
            float fase = 1f-v.Pulso;
            for (int j=0; j<24; j++)
            {
                var z=centro+Polar(Tau*j/24+t*.28f, 22+fase*(40+(j%5)*13));
                if (z.Y>51 && z.Y<300)
                    a.Brilho((int)z.X,(int)z.Y,1+(int)(v.Pulso*3),j%3==0 ? Agua : Ouro);
            }
        }
        float giro = MathF.Sin(t*8f)*.06f;
        if (v.Modo==Movimento.Decolagem) giro = v.Direcao.Y * (v.Direcao.X<0 ? -.40f : .40f);
        if (v.Modo==Movimento.Retorno) giro = t*11f;
        a.Sprite(a.Abelha, v.Modo==Movimento.Decolagem ? "voar" : "orbitar",
                 t, p, .77f, giro,v.Direcao.X<0);

        a.Caixa(14,10,149,40,Ameixa,Lilas);
        for (int j=0; j<3; j++)
        {
            if (j<v.Energia) a.Marca(0,32+j*21,29);
            else a.Ret(28+j*21,27,8,4,Lilas);
        }
        a.Ret(88,18,2,24,Lilas);
        a.Texto(v.Pontos.ToString(),125,23,2,Ouro);
        a.Texto(v.Nome,320,15,2,Papel);
        int esq = 320-(v.Ultima*15/2);
        for (int i=0; i<=v.Ultima; i++)
        {
            int x = esq+i*15;
            if (i>0) a.Ret(x-12,40,9,2,Lilas);
            a.Ret(x-3,38,6,6,i<=v.Atual ? Ouro : Lilas);
        }
        string ajuda = v.Alinhou ? (v.Segurando ? "SOLTE AGORA!" : "TOQUE AGORA!") :
            (v.Segurando ? "SOLTE NA LINHA VERDE" : "SEGURE PARA MIRAR");
        Color cor = v.Alinhou ? Agua : Papel;
        if (v.Modo == Movimento.Decolagem) { ajuda = "A CAMINHO!"; cor = Ouro; }
        if (v.Pulso > .21f) { ajuda = v.Perfeito ? "PERFEITO! +150" : "FLOR ABERTA! +100"; cor = Ouro; }
        if (v.Modo == Movimento.Retorno) { ajuda = "QUASE!"; cor = Rosa; }
        int w = 12*ajuda.Length+28;
        a.Caixa(320-w/2,308,w,34,Tinta,cor);
        a.Texto(ajuda,320,318,2,cor);
    }

    void Cartao(bool pressionado)
    {
        a.Ret(0,0,640,360,Tinta*.57f);
        a.Caixa(112,49,416,263,Ameixa,Lilas);
        bool fim = v.Cena==Tela.Etapa;
        bool pausa = v.Cena==Tela.Pausa;
        string titulo = fim ? "JARDIM EM FLOR!" : (pausa ? "VOO EM PAUSA" : "SEM NÉCTAR");
        a.Texto(titulo,320,78,3,Ouro);
        a.Sprite(a.Abelha,fim ? "festejar" : "orbitar",t,
                 new Vector2(320,140+3*MathF.Sin(t*4)),1.22f);
        if (fim)
        {
            a.Texto(v.Nome,320,188,2,Papel);
            a.Texto(v.Pontos+" PONTOS",320,215,2,Agua);
        }
        else
        {
            a.Texto("SEGURE PARA MIRAR.",320,188,2,Papel);
            a.Texto("SOLTE NA LINHA VERDE!",320,215,2,Agua);
        }
        a.Botao(fim ? "PRÓXIMO JARDIM" : (pausa ? "CONTINUAR" : "TENTAR DE NOVO"),320,265,262,pressionado);
    }

    void Final(bool pressionado)
    {
        for (int j=0;j<63;j++)
        {
            int x = (int)((37*j + 18*MathF.Sin(t*2+j) + 640)%640);
            int y = (int)((67*j + t*(44+j%24))%360);
            a.Brilho(x,y,j%3+1,j%2==0?Agua:Ouro);
        }
        for (int j=0; j<4; j++)
        {
            int x = j<2 ? 54+j*68 : 586-(j-2)*68;
            int y = 142+j%2*115;
            a.Sprite(a.Flores,cores[j],t+j*.31f,new Vector2(x,y+4*MathF.Sin(t*2+j)),1.32f);
        }
        a.Texto("GALÁXIA EM FLOR!",320,44,3,Ouro);
        a.Sprite(a.Abelha,"festejar",t,new Vector2(320,143+5*MathF.Sin(t*3)),2.2f);
        a.Marca(7,340,88+(int)(5*MathF.Sin(t*3)),1.65f);
        a.Texto(v.Pontos+" PONTOS",320,222,3,Papel);
        string acertos = v.Precisos == 1 ? "1 VOO PERFEITO" : v.Precisos+" VOOS PERFEITOS";
        a.Texto(acertos,320,256,2,Agua);
        a.Botao("JOGAR DE NOVO",320,303,232,pressionado);
    }
}
