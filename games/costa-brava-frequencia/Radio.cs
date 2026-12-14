using System;
using Microsoft.Xna.Framework;
using static FrequenciaPirata.Arte;
namespace FrequenciaPirata;

public class Radio
{
    Arte a;
    Travessia j;
    Paisagem fundo;
    float t;
    public Radio(Arte arte,Travessia jogo)
    {
        a=arte;j=jogo;
        fundo=new Paisagem(a,j);
    }
    void Botao(int x,int y,int w,string s,Color c)
    {
        a.Placa(x-w/2,y-15,w,37,Tinta,Tinta);
        a.Placa(x-w/2,y-17,w,35,c,Claro);
        a.Texto(s,x,y-7,2,Tinta);
    }
    void Ondas(int x,int y,int n,Color c)
    {
        for(int i=0;i<n;i++)
        {
            int r=2+(int)(5*MathF.Abs(MathF.Sin(i*2.7f+t*5))+MathF.Cos(i+t*4));
            a.Ret(x+i*4,y-r,2,2*r,c);
        }
    }
    void Assinatura()
    {
        a.Placa(50,18,170,22,Tinta,Noite);
        Ondas(57,29,5,Agua);Ondas(196,29,5,Rosa);
        a.Texto("PORTO CORAL / 97.3",135,26,1,Claro);
    }
    void Capa(bool fim)
    {
        fundo.Fundo(t,195+104*MathF.Sin(t*.17f),90);
        a.Artefato("coqueiros",-52,124,178,178);
        a.Artefato("coqueiros",176,89,157,157);
        Assinatura();
        if(!fim)
        {
            a.Artefato("logo",11,43+(int)(MathF.Sin(t*2)*2),248,116);
            a.Artefato("davi-retrato",109,174,164,190);
            a.Artefato("iara-retrato",-2,164,171,200);
            a.Placa(13,344,244,117,Tinta,Mar);
            a.Texto("A VÉRTICE VAI DERRUBAR O CINE CORAL.",135,355,1,Claro);
            a.Texto("SUBA, FOTOGRAFE E PONHA NO AR.",135,371,1,Agua);
            Botao(135,411,196,"JOGAR",Ouro);
            a.Texto("TOQUE OU PRESSIONE ESPAÇO",135,442,1,Nevoa);
        }
        else
        {
            for(int i=0;i<5;i++)
            {
                int x=32+(i*127)%207,y=94+(i*57)%91;
                float r=(t*36+i*11)%43;
                for(int k=0;k<10;k++)
                {
                    float phi=k*.62832f;
                    a.Estrela(x+(int)(r*MathF.Sin(phi)),y+(int)(r*MathF.Cos(phi)+r*r*.012f),r>31?1:2,i%2==0?Agua:Ouro);
                }
            }
            a.Placa(19,71,232,51,Tinta,Rosa);
            a.Texto("NO AR",135,86,3,Claro);
            Ondas(35,96,9,Rosa);Ondas(201,96,9,Rosa);
            a.Artefato("davi-retrato",116,154,144,167);
            a.Artefato("iara-retrato",5,148,151,173);
            a.Placa(12,297,246,163,Tinta,Agua);
            a.Texto("SESSÃO LOTADA!",135,315,2,Ouro);
            a.Texto("A CIDADE OUVIU AS PROVAS.",135,346,1,Claro);
            a.Texto("O CINEMA FICA!",135,361,1,Claro);
            a.Texto("3/3 FOTOS     "+j.Discos+"/4 VINIS",135,384,1,Agua);
            Botao(135,426,203,"DE NOVO",Agua);
        }
    }

    string Dica()
    {
        if(j.RecadoTempo>0)return j.Recado;
        if(j.Tela==Cena.Mesa)return j.Trava>=1?"SINAL FIRME / TRANSMITA!":"USE AS SETAS PARA ACHAR 97.3";
        if(j.Tela==Cena.Drone)return j.Mira?"NO QUADRO! BATA A FOTO":"GUIE O DRONE PELO DIRECIONAL";
        if(j.Tela==Cena.Cabo)return "NA LINHA / "+Rota.Bairros[j.Bairro+1];
        if(j.Antena)return "LIGUE O TRANSMISSOR";
        if(j.PodeCabo)return j.Davi?"TROQUE PARA IARA":"USE O CABO PARA SUBIR";
        if(j.PodeFoto)return j.Davi?"LANCE O DRONE":"CHAME DAVI PARA FOTOGRAFAR";
        if(j.Estacao)return "CHEGUE PERTO DO CABO";
        if(j.Davi)return "TROQUE PARA IARA E SUBA";
        return "SALTE DE NOVO NO AR";
    }
    void Cabecalho(bool som)
    {
        bool piloto=j.Davi;
        Color cor=piloto?Agua:Rosa;
        a.Placa(7,9,178,39,Tinta,cor);
        a.Parte(piloto?"davi-retrato":"iara-retrato",10,11,32,35,6,0,74,82);
        a.Texto(piloto?"DAVI":"IARA",46,16,2,cor,false);
        a.Texto(Rota.Bairros[j.Bairro],46,35,1,Claro,false);
        a.Ret(119,15,1,27,Mar);
        a.Texto("FOTO "+j.Fotos+"/3",124,17,1,Claro,false);
        a.Texto("VINIL "+j.Discos+"/4",124,33,1,Ouro,false);
        a.Placa(188,9,35,38,Tinta,Mar);
        if(som)Ondas(194,28,6,Agua);else a.Texto("MUDO",205,25,1,Nevoa);
        a.Placa(228,9,35,38,Tinta,Mar);
        a.Ret(239,21,4,14,Claro);a.Ret(248,21,4,14,Claro);
        a.Ret(13,54,244,2,Tinta);
        float h=Travessia.Limite(j.Y/1075,0,1);
        a.Ret(13,54,(int)(244*h),2,cor);
        for(int i=0;i<3;i++)a.Ret(12+(int)(244*Rota.Altura[Rota.Origem[i]]/1075f),52,4,6,j.Fotos>i?Agua:Nevoa);
        a.Ret(12+(int)(244*h),52,4,6,Ouro);
    }
    void Guia(Entrada b)
    {
        a.Placa(10,379,250,24,Tinta,Mar);
        a.Texto(Dica(),135,388,1,j.RecadoTempo>0?Ouro:Claro);
        if(j.Tela==Cena.Cabo)return;
        bool drone=j.Tela==Cena.Drone;
        bool mesa=j.Tela==Cena.Mesa;
        if(drone)
        {
            a.Placa(9,409,101,53,Tinta,Agua);
            a.Mira(18,417,83,37,Mar);
            a.Ret(30,435,58,1,Mar);a.Ret(59,416,1,35,Mar);
            a.Placa(50+(int)(27*b.X),426-(int)(14*b.Y),19,19,Agua,Claro);
        }
        else
        {
            for(int i=0;i<2;i++)
            {
                int x=8+50*i;
                bool on=i==0?b.X<0:b.X>0;
                a.Placa(x,412,45,47,on?Agua:Tinta,on?Claro:Nevoa);
                a.Texto(i==0?"<":">",x+22,425,3,on?Tinta:Claro);
            }
        }
        if(!drone && !mesa)
        {
            a.Placa(113,412,44,47,Tinta,j.Davi?Rosa:Agua);
            a.Texto("TROCA",135,423,1,Nevoa);
            a.Texto(j.Davi?"IARA":"DAVI",135,441,1,j.Davi?Rosa:Agua);
        }
        else
        {
            a.Placa(117,412,51,47,Tinta,Nevoa);
            a.Texto("VOLTAR",142,432,1,Claro);
        }
        if(drone||mesa)
        {
            bool certo=drone?j.Mira:j.Trava>=1;
            a.Placa(177,412,85,47,certo?Agua:Mar,certo?Claro:Nevoa);
            a.Texto(drone?"FOTO":"NO AR",219,428,2,certo?Tinta:Claro);
        }
        else
        {
            bool on=j.Antena || (j.PodeCabo && !j.Davi) || (j.PodeFoto && j.Davi);
            a.Placa(168,412,44,47,on?Agua:Tinta,on?Claro:Mar);
            string s=j.Antena?"RÁDIO":j.Davi?"DRONE":"CABO";
            a.Texto(s,190,431,1,on?Tinta:Nevoa);
            a.Placa(217,412,45,47,b.Pular?Claro:Ouro,Claro);
            a.Texto("PULO",239,431,1,Tinta);
            for(int i=0;i<(j.Davi?1:2);i++)a.Ret(229+12*i,419,9,4,j.Pulos>i?Rosa:Tinta);
        }
    }
    void Foto()
    {
        a.Placa(22,109,226,235,Tinta,Claro);
        a.Ret(35,126,200,130,Mar);
        a.Parte("escritorio",38,124,194,130,0,108*(j.Fotos-1)+9,132,90);
        a.Mira(38,127,194,126,Ouro);
        a.Texto("PROVA 0"+j.Fotos,135,271,2,Agua);
        a.Texto(Rota.Prova[j.Fotos-1],135,302,1,Claro);
        a.Texto("ENVIADA PARA A RÁDIO",135,320,1,Nevoa);
        if(j.Idade<.08f)a.Ret(0,0,270,480,Claro);
    }
    void Painel()
    {
        a.Placa(12,120,246,205,Tinta,Mar);
        a.Texto("RÁDIO LIVRE",135,140,2,Claro);
        int f=(int)MathF.Round(j.Frequencia);
        a.Texto((f/10)+"."+(f%10),135,184,3,j.Afinado?Agua:Ouro);
        for(int k=0;k<=60;k++) a.Ret(33+k*34/10,225,1,k%5==0?12:5,Nevoa);
        a.Ret(121,219,4,23,Agua);
        a.Ret(32+(int)((j.Frequencia-920)*1.7f),216,3,29,Rosa);
        a.Texto("92",32,247,1,Nevoa);
        a.Texto("97.3",123,247,1,Agua);
        a.Texto("104",236,247,1,Nevoa);
        a.Ret(32,275,206,5,Noite);a.Ret(32,275,(int)(206*j.Trava),5,Agua);
        a.Texto(j.Trava>=1?"CANAL ABERTO":"MANTENHA A SINTONIA",135,299,1,Claro);
    }
    public void Desenhar(float tempo,bool som,Entrada b)
    {
        t=tempo;
        if(j.Tela==Cena.Titulo || j.Tela==Cena.Final)
        {
            Capa(j.Tela==Cena.Final);return;
        }
        fundo.CenaUrbana(t);
        Cabecalho(som);
        if(j.Tela==Cena.Pausa)
        {
            a.Placa(14,110,242,244,Tinta,Agua);
            a.Texto("PAUSA",135,130,2,Ouro);
            a.Texto("A/D OU SETAS / MOVER",135,168,1,Claro);
            a.Texto("ESPAÇO / SALTAR",135,188,1,Claro);
            a.Texto("Q / TROCAR OU VOLTAR",135,208,1,Claro);
            a.Texto("E / USAR, FOTO OU TRANSMITIR",135,228,1,Claro);
            a.Texto("P / PAUSA      M / SOM",135,248,1,Nevoa);
            Botao(135,311,195,"CONTINUAR",Agua);
            return;
        }
        if(j.Tela==Cena.Foto) { Foto();return; }
        if(j.Tela==Cena.Mesa)Painel();
        Guia(b);
    }
}