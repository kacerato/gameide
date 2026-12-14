using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>
/// Teste automático no MonoGame nativo:  dotnet run -- --teste tools/roteiro-x.txt [--prints docs/nativo]
/// Linha do roteiro: "duração comando args" (# comenta). Comandos:
///   titulo | mapas | jogar &lt;mapa&gt; | toque x y | celula cx cy | arrasta x1 y1 x2 y2 | painel i cx cy (arrasta do painel)
///   construir tipo cx cy | melhorar cx cy | vender cx cy | selecionar cx cy | onda | vel n | pausa | despausa
///   farinha n | vidas n | auto (piloto automático liga/desliga) | esperafim | print nome | log texto | simular mapa | fim
/// </summary>
public class Roteiro
{
    class Passo { public float Dur; public string Cmd = ""; public string[] Args = new string[0]; }

    Game1 jogo;
    List<Passo> passos = new List<Passo>();
    int i = -1;
    float t;
    string pasta = "docs/nativo";
    string printPendente;
    bool esperandoFim;
    public bool Auto;
    float tAuto;

    public static Roteiro Criar(string[] args, Game1 jogo)
    {
        int k = Array.IndexOf(args, "--teste");
        int s = Array.IndexOf(args, "--simular");
        if (k < 0 && s < 0) return null;
        var r = new Roteiro();
        r.jogo = jogo;
        int p = Array.IndexOf(args, "--prints");
        if (p >= 0 && p + 1 < args.Length) r.pasta = args[p + 1];
        if (s >= 0)
        {
            string mapas = s + 1 < args.Length ? args[s + 1] : "primavera,outono,inverno";
            foreach (var m in mapas.Split(',')) r.passos.Add(new Passo { Dur = 0, Cmd = "simular", Args = new[] { m } });
            r.passos.Add(new Passo { Dur = 0, Cmd = "fim" });
            return r;
        }
        foreach (var linha0 in File.ReadAllLines(args[k + 1]))
        {
            var linha = linha0.Trim();
            if (linha == "" || linha.StartsWith("#")) continue;
            var partes = linha.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            var ps = new Passo();
            double d;
            Json.Numero(partes[0], out d);
            ps.Dur = (float)d;
            ps.Cmd = partes.Length > 1 ? partes[1] : "espera";
            ps.Args = new string[Math.Max(0, partes.Length - 2)];
            for (int a = 2; a < partes.Length; a++) ps.Args[a - 2] = partes[a];
            r.passos.Add(ps);
        }
        Console.WriteLine("[teste] roteiro com " + r.passos.Count + " passos");
        return r;
    }

    static int N(string s) { double d; Json.Numero(s, out d); return (int)d; }

    Vector2 TelaDaCelula(int cx, int cy)
    {
        var p = jogo.P;
        p.Calcular();
        return p.Origem + new Vector2(cx * 16 + 8, cy * 16 + 8);
    }

    public void Atualizar(float dt)
    {
        if (Auto && jogo.P != null) { tAuto -= dt; if (tAuto <= 0) { tAuto = 0.4f; Piloto(jogo.P, true); } }
        t -= dt;
        if (esperandoFim && jogo.P != null && !(jogo.P.Terminou && jogo.P.TFim > 2.5f) && t > 0) return;
        if (i >= 0 && t > 0 && !esperandoFim) return;
        esperandoFim = false;
        i++;
        if (i >= passos.Count) { Log("fim do roteiro"); jogo.Exit(); return; }
        var p = passos[i];
        t = p.Dur;
        var P = jogo.P;
        switch (p.Cmd)
        {
            case "titulo": jogo.IrPara(Tela.Titulo); break;
            case "mapas": jogo.IrPara(Tela.Mapas); break;
            case "jogar": jogo.Jogar(p.Args[0]); break;
            case "toque": Entrada.Simular(new Vector2(N(p.Args[0]), N(p.Args[1]))); break;
            case "celula": Entrada.Simular(TelaDaCelula(N(p.Args[0]), N(p.Args[1]))); break;
            case "arrasta": Entrada.Simular(new Vector2(N(p.Args[0]), N(p.Args[1])), new Vector2(N(p.Args[2]), N(p.Args[3])), 10); break;
            case "painel":
                {
                    Hud.Calcular(P);
                    var b = Hud.BtTorre[N(p.Args[0])];
                    var alvo = TelaDaCelula(N(p.Args[1]), N(p.Args[2]));
                    if (Entrada.UsouToque) alvo = alvo + new Vector2(0, 22);
                    Entrada.Simular(new Vector2(b.Center.X, b.Center.Y), alvo, 12);
                    break;
                }
            case "construir": P.Construir(N(p.Args[0]), N(p.Args[1]), N(p.Args[2])); break;
            case "melhorar": { var tt = P.M.Ocupado[P.M.Idx(N(p.Args[0]), N(p.Args[1]))]; P.Melhorar(tt); break; }
            case "vender": { var tt = P.M.Ocupado[P.M.Idx(N(p.Args[0]), N(p.Args[1]))]; P.Vender(tt); break; }
            case "selecionar": P.TocarMapa(TelaDaCelula(N(p.Args[0]), N(p.Args[1]))); break;
            case "onda": P.ChamarOnda(); break;
            case "irpara": P.PularPara(N(p.Args[0])); break;
            case "vel": P.Velocidade = N(p.Args[0]); break;
            case "pausa": jogo.Pausar(true); break;
            case "despausa": jogo.Pausar(false); break;
            case "farinha": P.Farinha = N(p.Args[0]); break;
            case "vidas": P.Vidas = N(p.Args[0]); break;
            case "auto": Auto = !Auto; break;
            case "esperafim": esperandoFim = true; break;
            case "print": printPendente = p.Args[0]; break;
            case "log": Log(string.Join(" ", p.Args)); break;
            case "simular": Simular(p.Args[0]); break;
            case "fim": jogo.Exit(); break;
        }
    }

    void Log(string msg)
    {
        var P = jogo.P;
        string e = "tela=" + jogo.TelaAtual;
        if (P != null) e += " mapa=" + P.M.Id + " onda=" + P.Onda + "/" + P.TotalOndas + " vidas=" + P.Vidas + " farinha=" + P.Farinha + " torres=" + P.Torres.Count + " inimigos=" + P.Inimigos.Count + " estado=" + P.Estado + " particulas=" + Particulas.Vivas.Count + " efeitos=" + Fx.Efeitos.Count + " clarao=" + Fx.Clarao.ToString("0.00") + " tremor=" + Fx.Tremor.ToString("0.0") + " layout=" + Layout.W + "x" + Layout.H;
        Console.WriteLine("[teste] " + msg + " | " + e);
    }

    // ------------------------------------------------------------------ piloto automático (balanço)
    List<int> lotes;
    Partida lotesDe;
    int plano;
    static readonly int[] Ordem = { 0, 1, 0, 2, 1, 3, 0, 1, 2, 3, 1, 0 };

    /// <summary>escolha gulosa: cada lote vale pelos trechos de caminho (e de rota aérea) que ainda ninguém cobre</summary>
    void OrdenarLotes(Partida P)
    {
        lotes = new List<int>();
        var alvos = new List<Vector2>();
        for (int j = 0; j < P.M.Tipo.Length; j++) if (P.M.Tipo[j] == 1) alvos.Add(new Vector2((j % P.M.L) * 16 + 8, (j / P.M.L) * 16 + 8));
        var cobertura = new int[alvos.Count];
        var livres = new List<int>();
        for (int k = 0; k < P.M.Tipo.Length; k++) if (P.M.Tipo[k] == 2) livres.Add(k);
        while (livres.Count > 0)
        {
            int melhor = -1; float nota = -1;
            foreach (var k in livres)
            {
                var c = new Vector2((k % P.M.L) * 16 + 8, (k / P.M.L) * 16 + 8);
                float s = 0;
                for (int j = 0; j < alvos.Count; j++)
                    if (Vector2.Distance(c, alvos[j]) < 56) s += cobertura[j] == 0 ? 1f : 0.35f / cobertura[j];
                if (s > nota) { nota = s; melhor = k; }
            }
            lotes.Add(melhor);
            livres.Remove(melhor);
            var cm = new Vector2((melhor % P.M.L) * 16 + 8, (melhor / P.M.L) * 16 + 8);
            for (int j = 0; j < alvos.Count; j++) if (Vector2.Distance(cm, alvos[j]) < 56) cobertura[j]++;
        }
    }

    /// <summary>constrói e melhora com uma ordem fixa; chama a próxima onda assim que possível</summary>
    public void Piloto(Partida P, bool chamar)
    {
        if (lotes == null || lotesDe != P) { OrdenarLotes(P); lotesDe = P; plano = 0; }
        for (int tentativa = 0; tentativa < 3; tentativa++)
        {
            bool construir = P.Torres.Count < 5 || plano % 3 != 2;
            if (construir)
            {
                int tipo = Ordem[plano % Ordem.Length];
                int alvo = -1;
                foreach (var k in lotes) if (P.M.Ocupado[k] == null) { alvo = k; break; }
                if (alvo < 0) construir = false;
                else
                {
                    if (P.Farinha < Dados.Torres[tipo].Custo[0]) return;
                    P.Construir(tipo, alvo % P.M.L, alvo / P.M.L);
                    plano++;
                    continue;
                }
            }
            Torre melhor = null;
            foreach (var k in lotes) { var tt = P.M.Ocupado[k]; if (tt != null && tt.Nivel < 2 && (melhor == null || tt.Nivel < melhor.Nivel)) melhor = tt; }
            if (melhor == null) { plano++; continue; }
            if (P.Farinha < melhor.CustoMelhoria) return;
            P.Melhorar(melhor);
            plano++;
        }
                if (chamar && P.Estado == EstadoPartida.Preparando && P.Torres.Count >= 3) P.ChamarOnda();
    }

    void Simular(string mapa)
    {
        var P = new Partida(mapa);
        lotes = null;
        float dt = 1f / 30f;
        int ondaLog = 0;
        int passosSim = 0;
        while (!P.Terminou && passosSim < 30 * 60 * 25)
        {
            if (passosSim % 12 == 0) Piloto(P, true);
            P.Atualizar(dt);
            passosSim++;
            if (P.Onda != ondaLog)
            {
                ondaLog = P.Onda;
                int niveis = 0; foreach (var tt in P.Torres) niveis += tt.Nivel + 1;
                Console.WriteLine("[simular] " + mapa + " onda " + P.Onda + " t=" + (int)(passosSim * dt) + "s vidas=" + P.Vidas + " farinha=" + P.Farinha + " torres=" + P.Torres.Count + " niveis=" + niveis);
            }
        }
        Console.WriteLine("[simular] " + mapa + " FIM " + P.Estado + " vidas=" + P.Vidas + "/" + P.VidasMax + " estrelas=" + P.Estrelas + " abates=" + P.Abatidos + " tempo=" + (int)(passosSim * dt) + "s");
        var vaz = "";
        foreach (var k in P.Vazaram.Keys) vaz += k + "=" + P.Vazaram[k] + " ";
        Console.WriteLine("[simular] " + mapa + " vazaram: " + (vaz == "" ? "nenhum" : vaz));
        Particulas.Limpar();
        Fx.Limpar();
    }

    public void DepoisDeDesenhar(GraphicsDevice gd)
    {
        if (printPendente == null) return;
        var nome = printPendente;
        printPendente = null;
        Directory.CreateDirectory(pasta);
        var caminho = Path.Combine(pasta, nome + ".png");
        // do render target lógico, ampliado: ler o back buffer de uma janela encoberta devolve lixo (branco)
        jogo.Capturar(caminho);
        Log("print " + caminho);
    }
}
