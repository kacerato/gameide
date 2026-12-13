using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

/// <summary>
/// Teste automático no MonoGame nativo: dotnet run -- --teste tools/roteiro-teste.txt --prints docs
/// Cada linha do roteiro: "duração comando args". Comandos: novo, continuar, sala &lt;id&gt; &lt;alvo&gt;,
/// pos &lt;x&gt; &lt;y&gt; [esq|dir], seg &lt;Acao,Acao&gt; (segura as ações pela duração), espera, print &lt;nome&gt;, log, fim.
/// Linhas começando com # são comentários.
/// </summary>
public class Roteiro
{
    class Passo { public float Dur; public string Cmd = ""; public string[] Args = new string[0]; }

    Game1 jogo;
    List<Passo> passos = new List<Passo>();
    int i = -1;
    float t;
    string pastaPrints = "docs";
    string printPendente;
    int quadros;

    public static Roteiro Criar(string[] args, Game1 jogo)
    {
        int k = Array.IndexOf(args, "--teste");
        if (k < 0 || k + 1 >= args.Length) return null;
        var r = new Roteiro();
        r.jogo = jogo;
        int p = Array.IndexOf(args, "--prints");
        if (p >= 0 && p + 1 < args.Length) r.pastaPrints = args[p + 1];
        foreach (var linha0 in File.ReadAllLines(args[k + 1]))
        {
            var linha = linha0.Trim();
            if (linha == "" || linha.StartsWith("#")) continue;
            var partes = linha.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            var ps = new Passo();
            double d;
            Json.TryNumber(partes[0], out d);
            ps.Dur = (float)d;
            ps.Cmd = partes.Length > 1 ? partes[1] : "espera";
            ps.Args = new string[Math.Max(0, partes.Length - 2)];
            for (int a = 2; a < partes.Length; a++) ps.Args[a - 2] = partes[a];
            r.passos.Add(ps);
        }
        Console.WriteLine("[teste] roteiro com " + r.passos.Count + " passos");
        return r;
    }

    void Limpar() { for (int a = 0; a < Entrada.Forcar.Length; a++) Entrada.Forcar[a] = false; }

    public void Atualizar(float dt)
    {
        quadros++;
        t -= dt;
        if (i >= 0 && t > 0) return;
        Limpar();
        i++;
        if (i >= passos.Count) { Log("fim do roteiro"); jogo.Exit(); return; }
        var p = passos[i];
        t = p.Dur;
        var m = jogo.MundoAtual;
        switch (p.Cmd)
        {
            case "novo": jogo.ComecarJogo(false); break;
            case "continuar": jogo.ComecarJogo(true); break;
            case "sala": m.Entrar(p.Args[0], p.Args.Length > 1 ? p.Args[1] : "", true); break;
            case "pos":
                {
                    double x, y;
                    Json.TryNumber(p.Args[0], out x);
                    Json.TryNumber(p.Args[1], out y);
                    m.Rei.X = (float)x; m.Rei.Y = (float)y; m.Rei.Vx = 0; m.Rei.Vy = 0;
                    if (p.Args.Length > 2) m.Rei.Dir = p.Args[2] == "esq" ? -1 : 1;
                    break;
                }
            case "seg":
                foreach (var nome in p.Args[0].Split(','))
                {
                    Acao a;
                    if (Enum.TryParse(nome, out a)) Entrada.Forcar[(int)a] = true;
                }
                break;
            case "print": printPendente = p.Args[0]; break;
            case "vida": { int v = int.Parse(p.Args[0]); m.Rei.VidaMax = v; m.Rei.Vida = v; break; }
            case "chefevida":
                if (m.Chefe != null) { m.Chefe.Vida = int.Parse(p.Args[0]); }
                break;
            case "bombachefe":
                if (m.Chefe != null) m.Adicionar(new Bomba(m.Chefe.X, m.Chefe.Y - 20, true, 0.15f));
                break;
            case "pegacoroa":
                foreach (var e in m.Entidades) { var it = e as Item; if (it != null && it.Tipo == "coroa") { m.Rei.X = it.X; m.Rei.Y = it.Y; } }
                break;
            case "estadochefe": Log("chefe " + (m.Chefe == null ? "nenhum" : m.Chefe.Estado + " vida=" + m.Chefe.Vida + " fase=" + m.Chefe.Fase)); break;
            case "log": Log(string.Join(" ", p.Args)); break;
            case "fim": jogo.Exit(); break;
        }
    }

    void Log(string msg)
    {
        var m = jogo.MundoAtual;
        string estado = m != null && m.Sala != null && m.Rei != null
            ? $"sala={m.Sala.Id} rei=({m.Rei.X:0},{m.Rei.Y:0}) vida={m.Rei.Vida} moedas={m.Moedas} chaves={m.Chaves} entidades={m.Entidades.Count} inimigos={ContarInimigos(m)} quebrados={m.Quebrados.Count} check={m.CheckSala}/{m.CheckNome} tela={jogo.TelaAtual} sons={Som.Carregados}/{Som.Faltando}"
            : "tela=" + jogo.TelaAtual;
        Console.WriteLine("[teste] " + msg + " | " + estado);
    }

    static int ContarInimigos(Mundo m)
    {
        int n = 0;
        foreach (var e in m.Entidades) if (e.EhInimigo) n++;
        return n;
    }

    public void DepoisDeDesenhar(GraphicsDevice gd)
    {
        if (printPendente == null) return;
        var nome = printPendente;
        printPendente = null;
        var pp = gd.PresentationParameters;
        int w = pp.BackBufferWidth, h = pp.BackBufferHeight;
        var dados = new Color[w * h];
        gd.GetBackBufferData(dados);
        using var tex = new Texture2D(gd, w, h);
        tex.SetData(dados);
        Directory.CreateDirectory(pastaPrints);
        var caminho = Path.Combine(pastaPrints, nome + ".png");
        using (var f = File.Create(caminho)) tex.SaveAsPng(f, w, h);
        Log("print " + caminho);
    }
}
