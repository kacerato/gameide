#if !WEB
using System;
using System.IO;
using Microsoft.Xna.Framework.Graphics;

namespace OrbitaDeMel;

// Para montagem, o piloto só controla o botão de voo e confirma as telas.
// Dois passos de simulação de 1/60 s por quadro, sem relógio externo.
public class Captura
{
    readonly string pasta;
    RenderTarget2D alvo;
    StreamWriter eventos;
    int tick;
    public float Instante => tick / 60f;

    public Captura(string destino)
    {
        pasta = Path.GetFullPath(destino);
        Directory.CreateDirectory(pasta);
        if (Directory.GetFiles(pasta,"*.png").Length > 0)
            throw new IOException("Use uma pasta sem quadros para evitar substituir uma captura.");
    }

    public void Abrir(GraphicsDevice gpu)
    {
        alvo = new RenderTarget2D(gpu,1280,720);
        eventos = File.CreateText(Path.Combine(pasta,"sons.tsv"));
    }

    static void Piloto(Voo jogo, int n)
    {
        if ((jogo.Cena==Tela.Titulo && n==150) || (jogo.Cena==Tela.Etapa && jogo.Idade >= 1.35f))
            jogo.Acao();
        bool apertar = jogo.Cena == Tela.Jardim && jogo.Modo == Movimento.Orbita &&
                       jogo.Diferenca < .10f && jogo.Diferenca > .012f;
        jogo.Atualizar(Voo.Passo, apertar);
    }

    public void Avancar(Voo jogo, GraphicsDevice gpu)
    {
        for(int i=0; i<2; i++)
        {
            Piloto(jogo,tick);
            if (jogo.Som != "") eventos.WriteLine(tick+"\t"+jogo.Som);
            jogo.Som="";
            tick++;
        }
        gpu.SetRenderTarget(alvo);
    }

    public void Fechar()
    {
        if (eventos != null) eventos.Dispose();
        if (alvo != null) alvo.Dispose();
    }

    public bool Gravar(Voo jogo, GraphicsDevice gpu)
    {
        gpu.SetRenderTarget(null);
        using var arq=File.Create(Path.Combine(pasta,(tick/2-1).ToString("D4")+".png"));
        alvo.SaveAsPng(arq,1280,720);
        if (tick>2400) throw new InvalidOperationException("O piloto não chegou ao jardim final.");
        if (!Terminou(jogo)) return false;
        eventos.WriteLine(tick+"\tfim");
        eventos.Flush();
        return true;
    }

    static bool Terminou(Voo jogo) => jogo.Cena==Tela.Final && jogo.Idade>=3.5f;

    static void Conferir(bool ok, string msg)
    {
        if (!ok) throw new InvalidOperationException(msg);
    }

    public static void Testar()
    {
        Conferir(Folha.Indice(8, 8, "loop") == 0, "A animação não recomeçou");
        Conferir(Folha.Indice(8, 8, "once") == 7, "A animação não parou");
        Conferir(Folha.Indice(8, 8, "pingpong") == 6 && Folha.Indice(3, 1, "pingpong") == 0, "Quadro de volta incorreto");
        var v = new Voo();
        v.Acao();
        v.Atualizar(Voo.Passo,false);
        v.Pausar();
        var alvo = v.Alvo;
        for(int j=0; j<120; j++) v.Atualizar(Voo.Passo,true);
        Conferir(v.Cena==Tela.Pausa && v.Alvo==alvo,"Pausa alterou a órbita");
        v.Pausar();
        for (int j=0; j<3; j++)
        {
            v.Atualizar(Voo.Passo,false);
            v.Atualizar(Voo.Passo,true);
            for (int t=0;t<80;t++) v.Atualizar(Voo.Passo,false);
            Conferir(v.Energia==2-j && v.Atual==0,"Falha sem retorno");
        }
        Conferir(v.Cena==Tela.Resgate,"Faltou resgate");
        v.Acao();
        Conferir(v.Cena==Tela.Jardim && v.Energia==3,"Recomeço da fase");
        v = new Voo();
        int tick = 0, pousos = 0;
        while (!Terminou(v) && tick<2400)
        {
            Piloto(v,tick);
            if (v.Som=="perfeito" || v.Som=="pouso") pousos++;
            if (v.Som!="") Console.WriteLine($"{tick/60.0:F2}  {v.Som}  {v.Nome}  {v.Atual}");
            v.Som="";
            tick++;
        }
        Console.WriteLine($"{tick/60.0:F2} segundos · {pousos} pousos · {v.Pontos} pontos.");
        Conferir(v.Cena==Tela.Final && v.Pontos==1800 && v.Precisos==12 && pousos==12,"Rota incompleta");
        v.Acao();
        Conferir(v.Fase==0 && v.Pontos==0 && v.Energia==3,"Reinício incompleto");
    }
}
#endif
