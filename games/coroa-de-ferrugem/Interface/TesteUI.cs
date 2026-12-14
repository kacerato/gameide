#if !ANDROID
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using System;
using System.Collections.Generic;
using System.IO;

namespace CoroaDeFerrugem;

public partial class Game1
{
    // Fora da simulação de partida. Não chama NovoJogo, que apagaria o save.
    void TestarUI(string pasta)
    {
        var falhas = new HashSet<string>();
        var telas = new List<Rectangle>();
        int total = 0;
        string nome = "";
        Rectangle area = default;
        void Exigir(bool ok, string motivo) { if (!ok) falhas.Add(nome + " " + motivo); }
        void Alvo(Rectangle r)
        {
            Exigir(area.Contains(r), "fora da área segura " + r);
            Exigir(r.Width >= 22 && r.Height >= 22, "alvo pequeno " + r);
            foreach (var ant in telas) Exigir(!r.Intersects(ant), "sobreposição " + r + " e " + ant);
            telas.Add(r);
        }
        Entrada.UsouToque = true;
        Hud.AuditarAlvo = Alvo;
        Texto.Auditar = (s, r) =>
        {
            Exigir((Hud.Limite ?? area).Contains(r), "texto fora da caixa " + s + " " + r);
            Exigir(tela == Tela.Jogo || s != "PASSAGEM SECRETA", "fala sob o menu");
        };
        foreach (var tam in new[] { new Point(1920,1080), new Point(2772,1280), new Point(2520,1080), new Point(1600,1200) })
        {
            CalcularEscala(tam.X, tam.Y);
            area = Layout.Segura;
            mundo = new Mundo();
            mundo.Entrar("sala01", "inicio", true);
            mundo.Sala.Preparar(sb);
            mundo.Rei.Invuln = 0;
            mundo.Moedas = 123456789;
            mundo.Joias = 120;
            mundo.Chaves = 12;
            mundo.Mortes = 99999;
            mundo.TempoJogo = 124567;
            mundo.Baloes.Clear();
            tFinal = 3;
            t = 0;
            using var alvo = new RenderTarget2D(GraphicsDevice, tam.X, tam.Y);
            void Cena(Tela estado, string id)
            {
                nome = tam.X + "-" + id;
                total++;
                tela = estado;
                telas.Clear();
                Hud.Limite = null;
                GraphicsDevice.SetRenderTarget(alvo);
                DesenharCena(true);
                GraphicsDevice.SetRenderTarget(null);
                if (estado == Tela.Jogo)
                    foreach (var b in Entrada.Botoes)
                    {
                        int raio = (int)b.Raio;
                        Alvo(new Rectangle((int)b.Centro.X - raio, (int)b.Centro.Y - raio, raio*2, raio*2));
                    }
                if (pasta != null)
                {
                    Directory.CreateDirectory(pasta);
                    using var f = File.Create(Path.Combine(pasta, nome + ".png"));
                    alvo.SaveAsPng(f, tam.X, tam.Y);
                }
            }
            temSave = false;
            Cena(Tela.Titulo, "titulo");
            temSave = true;
            Cena(Tela.Titulo, "continuar");
            Cena(Tela.Jogo, "hud");
            mundo.BannerT = 0;
            mundo.Falar(mundo.Rei, "PASSAGEM SECRETA", 3);
            Cena(Tela.Jogo, "dialogo");
            mundo.Falar(mundo.Rei, "HÁ UMA PORTA NO CASTELO. " + new string('W', 49), 3);
            Cena(Tela.Jogo, "longo");
            mundo.Falar(mundo.Rei, new string('W', 360), 3);
            mundo.Baloes[0].Decorrido = 3;
            Cena(Tela.Jogo, "pagina2");
            mundo.Baloes.Clear();
            mundo.Chefe = new Chefe(220, 100, -1) { Estado = Chefe.EstChefe.Andar };
            Cena(Tela.Jogo, "chefe");
            mundo.Chefe = null;
            mundo.Falar(mundo.Rei, "PASSAGEM SECRETA", 3);
            Cena(Tela.Pausa, "pausa");
            Exigir(mundo.Baloes.Count == 1, "pausa descartou a fala");
            for (int i=1; i<=15; i++) mundo.Visitadas.Add("sala" + i.ToString("00"));
            Cena(Tela.Mapa, "mapa");
            Cena(Tela.Fim, "fim");
            Cena(Tela.Final, "final");
            mundo.Sala.Liberar();
        }
        Console.WriteLine($"UI: {total} cenas, {falhas.Count} falhas");
        foreach (var erro in falhas) Console.WriteLine(erro);
        Environment.ExitCode = falhas.Count == 0 ? 0 : 1;
        Exit();
    }
}
#endif
