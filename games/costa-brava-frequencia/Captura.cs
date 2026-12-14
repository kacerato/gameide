#if !WEB
using System;
using System.Diagnostics;
using System.IO;
using Microsoft.Xna.Framework.Graphics;

namespace FrequenciaPirata;

// O percurso só usa o mesmo conjunto de ações lido no teclado e nas telas de toque.
public class Percurso
{
    int tick,meta,exposicao,subida;
    int faseAnterior=-1;
    int atraso;
    bool musica;
    float destino;
    public int Passos=>tick;
    public Entrada Jogar(Travessia j)
    {
        var b=new Entrada();
        tick++;
        if(j.Tela==Cena.Titulo)b.Usar=tick==168;
        if(j.Tela==Cena.Cobertura)
        {
            if(faseAnterior!=j.Bairro)
            {
                faseAnterior=j.Bairro;
                meta=j.Piso;
                atraso=61;subida=0;exposicao=0;
                musica=j.Bairro!=1;
            }
            if(atraso>0)atraso--;
            else if(j.Antena && j.TocaChao)
            {
                b.Usar=true;
            }
            else if(j.Estacao && j.Base && j.TocaChao)
            {
                if(j.PodeFoto)
                {
                    if(!j.Davi)
                    {
                        b.Trocar=true;atraso=70;
                    }
                    else b.Usar=true;
                }
                else if(j.PodeCabo)
                {
                    if(j.Davi)
                    {
                        b.Trocar=true;atraso=49;
                    }
                    else b.Usar=true;
                }
            }
            else if(musica)
            {
                destino=Rota.DiscoX[j.Bairro];
                b.X=MathF.Sign(destino-j.X);
                if(j.Vinil[j.Bairro]){musica=false;atraso=13;}
            }
            else
            {
                if(j.TocaChao && j.Piso==meta)
                {
                    if(j.Piso==13)destino=Rota.Centro[13];
                    else
                    {
                        meta++;destino=Rota.Centro[meta];
                        if(meta==4)destino=55;
                        subida=0;
                    }
                }
                float dx=destino-j.X;
                b.X=MathF.Abs(dx)>4 ? MathF.Sign(dx):0;
                if(subida==0 && j.TocaChao && MathF.Abs(dx)<103)
                {
                    b.Pular=true;subida=1;
                }
                if(subida==1 && j.VY<21 && !j.TocaChao)
                {
                    b.Pular=true;subida=2;
                }
                if(j.TocaChao && j.Piso!=meta && subida==2)
                {
                    meta=j.Piso;subida=0;
                }
            }
        }
        else if(j.Tela==Cena.Drone)
        {
            float dx=Rota.FotoX[j.Bairro]-j.DroneX;
            float dy=Rota.FotoY[j.Bairro]-j.DroneY;
            if(j.Idade>.55f && MathF.Abs(dx)>1)b.X=MathF.Sign(dx)*.66f;
            if(j.Idade>1.3f && MathF.Abs(dy)>1)b.Y=MathF.Sign(dy)*.61f;
            if(j.Mira && ++exposicao>=58)b.Usar=true;
        }
        else if(j.Tela==Cena.Foto)
        {
            atraso=34;
        }
        else if(j.Tela==Cena.Mesa)
        {
            if(j.Idade>.69f && j.Frequencia<973)b.X=1;
            if(j.Trava>=1 && j.Idade>4)b.Usar=true;
        }
        j.Passo(1f/60,b);
        return b;
    }
}

public class Captura
{
    readonly string pasta;
    RenderTarget2D alvo;
    Process encoder;
    StreamWriter sinais;
    byte[] pixels=new byte[540*960*4];
    Percurso piloto=new Percurso();
    public float Instante=>piloto.Passos/60f;
    public Captura(string path)
    {
        pasta=Path.GetFullPath(path);
        Directory.CreateDirectory(pasta);
    }
    public void Abrir(GraphicsDevice gpu)
    {
        alvo=new RenderTarget2D(gpu,540,960);
        sinais=File.CreateText(Path.Combine(pasta,"sons.tsv"));
        var si=new ProcessStartInfo("ffmpeg","-v error -y -f rawvideo -pixel_format rgba -framerate 30 -video_size 540x960 -i pipe:0 -c:v h264_nvenc -preset p5 -cq 12 -b:v 0 -pix_fmt yuv420p -an filme.mp4");
        si.CreateNoWindow=true;
        si.WorkingDirectory=pasta;
        si.RedirectStandardInput=true;si.UseShellExecute=false;
        encoder=Process.Start(si);
    }
    public Entrada Avancar(Travessia jogo,GraphicsDevice gpu)
    {
        Entrada tela=new Entrada();
        for(int k=0;k<2;k++)
        {
            var b=piloto.Jogar(jogo);
            if(jogo.Som!="")sinais.WriteLine(piloto.Passos+"\t"+jogo.Som);
            tela.X=b.X;tela.Y=b.Y;tela.Pular|=b.Pular;
        }
        gpu.SetRenderTarget(alvo);
        return tela;
    }
    public bool Gravar(Travessia jogo,GraphicsDevice gpu)
    {
        gpu.SetRenderTarget(null);
        alvo.GetData(pixels);
        encoder.StandardInput.BaseStream.Write(pixels);
        if(Instante>89)throw new InvalidOperationException("Piloto não chegou à transmissão.");
        if(jogo.Tela!=Cena.Final||jogo.Idade<4)return false;
        sinais.WriteLine(piloto.Passos+"\tfim");
        Fechar();
        return true;
    }
    public void Fechar()
    {
        if(encoder==null)return;
        sinais.Dispose();
        encoder.StandardInput.Close();
        encoder.WaitForExit();
        if(encoder.ExitCode!=0)throw new IOException("Falha ao gravar vídeo.");
        encoder.Dispose();
        encoder=null;
        alvo.Dispose();
    }
    static void Exigir(bool ok,string motivo)
    {
        if(!ok)throw new InvalidOperationException(motivo);
    }
    public static void Testar()
    {
        var j=new Travessia();
        var piloto=new Percurso();
        for(int n=0;n<5100;n++)
        {
            var antes=j.Tela;
            piloto.Jogar(j);
            if(antes!=j.Tela || j.Som!="" || n%120==0)
                Console.WriteLine($"{n/60f:F2}s {j.Tela} {j.Som} x={j.X:F0} y={j.Y:F0} h={j.Piso} Davi={j.Davi} {j.Discos}/4, {j.Fotos}/3");
            if(j.Tela==Cena.Final && j.Idade>=4)break;
        }
        Exigir(j.Tela==Cena.Final && j.Fotos==3 && j.Bairro==3,"Rota de transmissão incompleta.");
        Exigir(j.Discos==4,"Faltou um disco.");
        j.Passo(.016f,new Entrada{Pular=true});
        Exigir(j.Fotos==0 && j.Discos==0 && j.Piso==0 && !j.Davi,"Reinício incompleto.");
        j.Passo(.016f,new Entrada{Pausa=true});
        var parado=j.X;
        j.Passo(.016f,new Entrada{X=-1});
        Exigir(j.X==parado && j.Tela==Cena.Pausa,"Movimento na pausa.");
        j.Passo(.016f,new Entrada{Pausa=true});
        for(int i=0;i<180 && j.Som!="queda";i++)j.Passo(.016f,new Entrada{X=1});
        Exigir(j.Som=="queda" && j.Seguro==0 && j.Y==0,"Sem recuperação na queda.");
        Console.WriteLine("Fim da rota em "+piloto.Passos+" passos. Queda, pausa e reinício conferidos.");
    }
}
#endif