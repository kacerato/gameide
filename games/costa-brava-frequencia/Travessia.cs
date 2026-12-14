using System;

namespace FrequenciaPirata;

public enum Cena { Titulo, Cobertura, Drone, Foto, Cabo, Mesa, Pausa, Final }

public class Entrada
{
    public float X, Y;
    public bool Pular, Usar, Trocar, Pausa, Mudo;
}

public class Travessia
{
    public Cena Tela = Cena.Titulo;
    public Cena Retorno;
    public float X, Y, VX, VY, Tempo, Idade, Curso, Frequencia, Trava;
    public float DroneX, DroneY, FotoTempo, RecadoTempo, Giro;
    public int Piso, Seguro, Bairro, Fotos, Discos, Pulos, Proximo;
    public int Lado = 1;
    public bool Davi;
    public bool[] Vinil = new bool[4];
    public string Recado="", Som="";
    public float FocoX, FocoY;
    float tolerancia, memoria, alerta;
    public bool TocaChao => Piso>=0;
    public bool Antena => Piso==13 && MathF.Abs(X-Rota.Centro[13])<35;
    public bool Estacao => Bairro<3 && Piso==Rota.Origem[Bairro];
    public bool Base => Estacao && MathF.Abs(X-Rota.Centro[Piso])<35;
    public bool PodeFoto => Base && Fotos==Bairro;
    public bool PodeCabo => Base && Fotos>Bairro;
    public bool Mira => Tela==Cena.Drone && Distancia(DroneX,DroneY,Rota.FotoX[Bairro],Rota.FotoY[Bairro])<17;
    public bool Afinado => MathF.Abs(Frequencia-Rota.Frequencia)<1.66f;
    public static float Limite(float v,float a,float b) => MathF.Min(MathF.Max(a,v),b);
    public static float Distancia(float x,float y,float a,float b)
    {
        float dx=x-a,dy=y-b;
        return MathF.Sqrt(dx*dx+dy*dy);
    }
    public static float Suave(float t) => t*t*(3-2*t);

    public Travessia() { Posicionar(0); }

    void Posicionar(int piso)
    {
        Piso=piso;
        Seguro=piso;
        X=Rota.Centro[piso];
        Y=Rota.Altura[piso];
        VX=0;VY=0;Pulos=0;
        Proximo=piso+1;
        FocoX=X;
        FocoY=Y;
        tolerancia=.12f;
        memoria=0;
    }

    public void Aviso(string texto,float tempo)
    {
        Recado=texto;
        RecadoTempo=tempo;
    }
    void Mudar(Cena tela)
    {
        Tela=tela; Idade=0;RecadoTempo=0;
    }
    public void Comecar()
    {
        Mudar(Cena.Cobertura);
        Som="troca";Tempo=0;Bairro=0;Fotos=0;Discos=0;Davi=false;Lado=1;
        Vinil = new bool[4];Trava=0;Frequencia=942;
        Posicionar(0);
        Aviso("IARA / DOIS TOQUES PARA SUBIR",2.5f);
    }
    void Pausar()
    {
        if (Tela==Cena.Pausa) { Tela=Retorno;return; }
        Retorno=Tela;Tela=Cena.Pausa;
    }
    public void Passo(float dt,Entrada b)
    {
        Som="";
        if (Tela!=Cena.Pausa) Idade+=dt;
        if (Tela==Cena.Titulo)
        {
            if (b.Pular||b.Usar) Comecar();
            return;
        }
        if (Tela==Cena.Final)
        {
            if ((b.Pular||b.Usar) && Idade>.75f) Comecar();
            return;
        }
        if (b.Pausa || (Tela==Cena.Pausa && (b.Pular||b.Usar)))
        {
            Pausar();Som="troca";return;
        }
        if (Tela==Cena.Pausa) return;
        Tempo+=dt; RecadoTempo-=dt; alerta-=dt;
        if (Tela==Cena.Cobertura) Andar(dt,b);
        else if (Tela==Cena.Drone) Fotografar(dt,b);
        else if (Tela==Cena.Cabo) Linha(dt);
        else if (Tela==Cena.Mesa) Radio(dt,b);
        else if (Tela==Cena.Foto && (Idade>2.5f || (Idade>.45f && (b.Usar||b.Pular))))
        {
            Mudar(Cena.Cobertura);Aviso("IARA, PEGA O CABO!",1.15f);
        }
        float centroX=Tela==Cena.Drone ? DroneX : X;
        float centroY=Tela==Cena.Drone ? DroneY-50 : Y;
        FocoX+=(centroX-FocoX)*MathF.Min(1,dt*6.4f);
        FocoY+=(centroY-FocoY)*MathF.Min(1,dt*7.0f);
    }

    void Andar(float dt,Entrada b)
    {
        if (b.Trocar && TocaChao)
        {
            Davi=!Davi;Som="troca";
            Aviso(Davi?"DAVI / PILOTO DO DRONE":"IARA / SALTO DUPLO",.94f);
        }
        if (b.Usar)
        {
            if (Antena)
            {
                Mudar(Cena.Mesa);Trava=0;Giro=0;Frequencia=940;Som="troca";return;
            }
            if (PodeCabo && !Davi)
            {
                Som="cabo";Mudar(Cena.Cabo);Curso=0;VX=VY=0;Piso=-1;
                Lado=Rota.Centro[Rota.Fim[Bairro]]>X?1:-1;
                return;
            }
            if (PodeFoto && Davi)
            {
                Som="drone";Mudar(Cena.Drone);DroneX=X;DroneY=Y+49;
                Lado=Rota.FotoX[Bairro]>X?1:-1;
                FotoTempo=0;VX=VY=0;return;
            }
            if (PodeFoto) Aviso("TROQUE PARA DAVI",1.25f);
            else if (PodeCabo || Davi) Aviso("TROQUE PARA IARA",1.25f);
            else if (Estacao) Aviso("CHEGUE PERTO DO CABO",1.2f);
            else Aviso("SIGA A SETA AMARELA",1.2f);
        }
        // Tolerância ao sair da beirada e ao antecipar um salto perto do chão.
        if (b.Pular) memoria=.105f; else memoria-=dt;
        if (TocaChao) tolerancia=.1f; else tolerancia-=dt;
        if (memoria>0)
        {
            if (TocaChao || tolerancia>0)
            {
                VY=Rota.Salto;Pulos=1;Piso=-1;tolerancia=0;memoria=0;Som="salto";
            }
            else if (!Davi && Pulos<2 && VY<178)
            {
                VY=Rota.SegundoSalto;Pulos=2;memoria=0;Som="duplo";Giro=.35f;
            }
            else if (Davi && VY<0 && alerta<=0)
            {
                Aviso("IARA SALTA DUAS VEZES",1.25f);alerta=2;
            }
        }
        Giro-=dt;
        float v=Rota.Corrida*b.X;
        VX+=Limite(v-VX,-860*dt,860*dt);
        if (MathF.Abs(VX)>2) Lado=VX>0?1:-1;
        X=Limite(X+VX*dt,12,487);
        float anterior=Y;
        VY-=Rota.Gravidade*dt;
        Y+=VY*dt;
        Piso=-1;
        if (VY<=0)
        {
            int primeiro=Bairro==0?0:Rota.Fim[Bairro-1];
            int ultimo=Bairro==3?13:Rota.Origem[Bairro];
            for(int i=ultimo;i>=primeiro;i--)
            {
                float y=Rota.Altura[i];
                if (anterior>=y && Y<=y && MathF.Abs(X-Rota.Centro[i])<=Rota.Largura[i]*.5f+3)
                {
                    Y=y;VY=0;Piso=i;Seguro=i;Pulos=0;
                    Proximo=Math.Min(i+1,ultimo);break;
                }
            }
        }
        if (Bairro<3 && Piso==-1 && VY<=0 && anterior>=Rota.AtalhoY[Bairro] && Y<=Rota.AtalhoY[Bairro] && MathF.Abs(X-Rota.AtalhoX[Bairro])<28)
        {
            Piso=14+Bairro;Pulos=0;VY=0;Y=Rota.AtalhoY[Bairro];
        }
        if (Y<Rota.Altura[Seguro]-136)
        {
            Posicionar(Seguro);Som="queda";Aviso("MAIS UMA TENTATIVA!",.85f);
        }
        for(int i=0;i<4;i++)
        {
            if (!Vinil[i] && Distancia(X,Y+24,Rota.DiscoX[i],Rota.DiscoY[i])<23)
            {
                Vinil[i]=true;Discos++;Som="disco";Aviso("VINIL COLETADO  "+Discos+"/4",.95f);
            }
        }
    }

    void Fotografar(float dt,Entrada b)
    {
        if (b.Trocar)
        {
            Mudar(Cena.Cobertura);Som="troca";return;
        }
        float dx=DroneX-X+b.X*Rota.VelocidadeDrone*dt;
        float dy=DroneY-Y+b.Y*Rota.VelocidadeDrone*dt;
        float raio=MathF.Max(1,MathF.Sqrt(dx*dx+dy*dy)/190);
        DroneX=Limite(X+dx/raio,9,484);
        DroneY=Y+Limite(dy/raio,17,165);
        if (!Mira) FotoTempo=0;
        else FotoTempo=MathF.Min(1,FotoTempo+dt*2);
        if ((b.Usar||b.Pular) && Mira)
        {
            Fotos++;Som="foto";Mudar(Cena.Foto);
        }
        else if (b.Usar||b.Pular) Aviso("CENTRE O QUADRO AMARELO",1.15f);
    }
    void Linha(float dt)
    {
        Curso=Limite(Curso+dt/2.2f,0,1);
        int i=Rota.Origem[Bairro],j=Rota.Fim[Bairro];
        float u=Suave(Curso);
        X=Rota.Centro[i]+u*(Rota.Centro[j]-Rota.Centro[i]);
        Y=Rota.Altura[i]+u*(Rota.Altura[j]-Rota.Altura[i])-MathF.Sin(u*3.14159f)*5;
        if (Curso>=1)
        {
            Bairro++;
            Posicionar(j);Som="disco";Mudar(Cena.Cobertura);Aviso("PORTO CORAL / "+Rota.Bairros[Bairro],1.15f);
        }
    }
    void Radio(float dt,Entrada b)
    {
        Frequencia=Limite(Frequencia+b.X*21*dt,920,1040);
        if (Afinado) Trava=MathF.Min(1,Trava+dt);else Trava=MathF.Max(0,Trava-2*dt);
        if (b.Trocar) { Mudar(Cena.Cobertura);Som="troca";return; }
        if (b.Usar||b.Pular)
        {
            if (Trava>=1)
            {
                Som="final";Mudar(Cena.Final);
            }
            else Aviso("SEGURE 97.3 POR UM SEGUNDO",1.15f);
        }
    }
}