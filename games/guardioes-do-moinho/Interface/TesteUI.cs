#if !ANDROID
using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>
/// Teste automático de layout:  dotnet run -- --teste-ui [pasta]
/// Desenha cada tela em várias proporções (16:9, 19,5:9, 20:9, 21:9, 4:3, 16:10 e com recorte de câmera)
/// e verifica: alvos de toque dentro da área segura, com 28 px lógicos ou mais e sem sobreposição;
/// textos dentro da tela e da caixa a que pertencem. Não mexe no save.
/// </summary>
public partial class Game1
{
    void TestarUI(string pasta)
    {
        var falhas = new List<string>();
        var alvos = new List<Rectangle>();
        var nomesAlvos = new List<string>();
        string cena = "";
        int telas = 0, textos = 0, toques = 0;
        void Falha(string m) { if (falhas.Count < 200) falhas.Add(cena + ": " + m); }
        Ui.AuditarAlvo = (r, nome) =>
        {
            toques++;
            if (!Layout.Segura.Contains(r)) Falha("alvo fora da área segura '" + nome + "' " + r);
            if (r.Width < 28 || r.Height < 28) Falha("alvo pequeno '" + nome + "' " + r);
            for (int k = 0; k < alvos.Count; k++) if (alvos[k].Intersects(r)) Falha("alvos sobrepostos '" + nome + "' e '" + nomesAlvos[k] + "'");
            alvos.Add(r); nomesAlvos.Add(nome);
        };
        Texto.Auditar = (s, r) =>
        {
            textos++;
            var tela0 = new Rectangle(0, 0, Layout.W, Layout.H);
            if (!tela0.Contains(r)) Falha("texto fora da tela '" + s + "' " + r);
            if (Ui.Limite.HasValue && !Ui.Limite.Value.Contains(r)) Falha("texto fora da caixa '" + s + "' " + r + " em " + Ui.Limite.Value);
        };
        var tamanhos = new[] { new Point(1920, 1080), new Point(2772, 1280), new Point(2400, 1080), new Point(2520, 1080), new Point(1600, 1200), new Point(1280, 800), new Point(960, 540), new Point(2560, 1600) };
        int[] recortes = { -1, -1, -1, 30, -1, -1, -1, -1 };
        bool salvar = pasta != null;
        if (salvar) Directory.CreateDirectory(pasta);
        Som.Efeitos = false; Som.Musica = false;
        for (int n = 0; n < tamanhos.Length; n++)
        {
            var tam = tamanhos[n];
            Layout.RecorteTeste = recortes[n];
            AjustarEscala(tam.X, tam.Y);
            string pre = tam.X + "x" + tam.Y + (recortes[n] >= 0 ? "-recorte" : "");
            void Render(string id)
            {
                cena = pre + " " + id;
                alvos.Clear(); nomesAlvos.Clear();
                telas++;
                DesenharTela();
                GraphicsDevice.SetRenderTarget(null);
                if (salvar && (n == 0 || n == 1 || n == 3 || n == 4))
                {
                    using var f = File.Create(Path.Combine(pasta, pre + "-" + id + ".png"));
                    tela.SaveAsPng(f, tela.Width, tela.Height);
                }
            }
            TelaAtual = Tela.Titulo; Render("titulo");
            IrPara(Tela.Mapas); Render("mapas");
            foreach (var mapa in Dados.Mapas)
            {
                Jogar(mapa);
                P.Farinha = 99999; P.Vidas = 20;
                Render(mapa + "-inicio");
                // menu de construir no lote de maior uso e menu de torre ao lado
                int lote = -1;
                for (int k = 0; k < P.M.Tipo.Length; k++) if (P.M.Tipo[k] == 2) { lote = k; break; }
                P.SelCx = lote % P.M.L; P.SelCy = lote / P.M.L; P.MenuAbertoQuadro = 10;
                Render(mapa + "-construir");
                // lotes nas quatro bordas do mapa: o menu tem de caber
                foreach (var k in new[] { 0, 1, 2, 3 })
                {
                    int melhor = -1; float nota = -99999;
                    for (int j = 0; j < P.M.Tipo.Length; j++)
                    {
                        if (P.M.Tipo[j] != 2) continue;
                        int cx = j % P.M.L, cy = j / P.M.L;
                        float v = k == 0 ? -cy : k == 1 ? cy : k == 2 ? -cx : cx;
                        if (v > nota) { nota = v; melhor = j; }
                    }
                    P.FecharMenus();
                    P.Construir(k, melhor % P.M.L, melhor / P.M.L);
                    P.SelTorre = P.M.Ocupado[melhor]; P.MenuAbertoQuadro = 10;
                    if (P.SelTorre != null) { P.SelTorre.Nivel = 2; Render(mapa + "-torre-borda" + k); P.SelTorre.Nivel = 0; }
                    P.SelCx = melhor % P.M.L; P.SelCy = melhor / P.M.L; P.SelTorre = null;
                    P.M.Ocupado[melhor] = null; P.Torres.Clear();
                    Render(mapa + "-construir-borda" + k);
                }
                P.FecharMenus();
                P.Farinha = 123456; P.Onda = 9; P.ChamarOnda();
                for (int k = 0; k < 120; k++) P.Atualizar(1f / 30f);
                P.FaixaT = 0.8f;
                if (P.Chefe == null) foreach (var e in P.Inimigos) if (e.Def.Chefe) P.Chefe = e;
                Render(mapa + "-chefe");
                Pausado = true; Render(mapa + "-pausa"); Pausado = false;
                P.Estado = EstadoPartida.Vitoria; P.TFim = 5f; P.Vidas = 20; Render(mapa + "-vitoria");
                P.Estado = EstadoPartida.Derrota; P.TFim = 5f; P.Vidas = 0; Render(mapa + "-derrota");
            }
        }
        Layout.RecorteTeste = -1;
        Ui.AuditarAlvo = null;
        Texto.Auditar = null;
        Console.WriteLine("[teste-ui] " + telas + " telas, " + toques + " alvos e " + textos + " linhas de texto verificados em " + tamanhos.Length + " resoluções");
        foreach (var f in falhas) Console.WriteLine("[teste-ui] FALHA " + f);
        Console.WriteLine(falhas.Count == 0 ? "[teste-ui] OK" : "[teste-ui] " + falhas.Count + " falhas");
        Environment.ExitCode = falhas.Count == 0 ? 0 : 1;
        Exit();
    }
}
#endif
