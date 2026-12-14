using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace GuardioesDoMoinho;

public enum EstadoPartida { Preparando, Jogando, Vitoria, Derrota }

/// <summary>inimigo agendado para nascer durante a onda</summary>
public class Pendente
{
    public float T;
    public string Tipo;
    public int Spawn;
    public float Vida;
}

/// <summary>Uma partida num mapa: ondas, torres, inimigos, farinha, vidas, seleção e desenho do mundo.</summary>
public class Partida
{
    public Mapa M;
    public Vector2 Origem;
    public List<Torre> Torres = new List<Torre>();
    public List<Inimigo> Inimigos = new List<Inimigo>();
    public List<Projetil> Projeteis = new List<Projetil>();
    public List<Anel> Aneis = new List<Anel>();
    List<Pendente> pendentes = new List<Pendente>();
    public int Farinha, Vidas, VidasMax, Onda, TotalOndas;
    public EstadoPartida Estado = EstadoPartida.Preparando;
    public float EntreOndas = -1f;
    public const float Intervalo = 16f;
    public int Velocidade = 1;
    public float Relogio, TOnda, TFim;
    public float CeleiroTremor, VidaPulso, FarinhaPulso;
    public Inimigo Chefe;
    public string Faixa = "";
    public float FaixaT;
    public string FaixaSub = "";
    Jv ondas;
    int proxSpawn;
    int bonusPendente;
    Emissor clima;
    public int Abatidos, Construidas;
    public float TempoTotal;

    // seleção e construção
    public int SelCx = -1, SelCy = -1;
    public Torre SelTorre;
    public int Arrastando = -1;
    public int Escolhido = -1;
    public int MenuAbertoQuadro;

    public Partida(string mapaId)
    {
        M = Mapa.Carregar(mapaId);
        ondas = Dados.Ondas[mapaId];
        Farinha = ondas["farinha"].Int(200);
        Vidas = VidasMax = ondas["vidas"].Int(20);
        TotalOndas = ondas["ondas"].Qtd;
        Particulas.Limpar();
        Fx.Limpar();
        string c = M.Estacao == "inverno" ? "neve" : M.Estacao == "outono" ? "folhas" : "petalas";
        clima = Particulas.Emitir(c, new Vector2(M.Largura / 2, -40));
        clima.AreaXExtra = 360;
    }

    public void Preparar(GraphicsDevice gd, SpriteBatch sb) { M.PrepararChao(gd, sb); }

    public int Estrelas { get { return Vidas >= VidasMax ? 3 : Vidas >= (int)Math.Ceiling(VidasMax * 0.6f) ? 2 : Vidas > 0 ? 1 : 0; } }
    public bool Terminou { get { return Estado == EstadoPartida.Vitoria || Estado == EstadoPartida.Derrota; } }

    // ------------------------------------------------------------------ ondas
    public Jv ProximaOnda { get { return Onda < TotalOndas ? ondas["ondas"].Em(Onda) : Jv.Nulo; } }
    /// <summary>inimigos da onda que ainda não caíram (vivos + a nascer)</summary>
    public int Restantes { get { return Inimigos.Count + pendentes.Count; } }
    public bool PodeChamar { get { return !Terminou && Onda < TotalOndas && pendentes.Count == 0; } }

    public void ChamarOnda()
    {
        if (!PodeChamar) return;
        if (EntreOndas > 0 && Onda > 0)
        {
            int bonus = (int)Math.Ceiling(EntreOndas) * 2;
            if (bonus > 0) { Farinha += bonus; FarinhaPulso = 1f; Fx.Num("+" + bonus + " ADIANTADO", HudFarinha() + new Vector2(0, 26), Ui.Ouro, true); }
        }
        var o = ondas["ondas"].Em(Onda);
        float mult = o["vida"].F(1f);
        var grupos = o["grupos"];
        bool temChefe = false;
        for (int g = 0; g < grupos.Qtd; g++)
        {
            var gr = grupos.Em(g);
            int qtd = gr["qtd"].Int(1);
            for (int i = 0; i < qtd; i++)
            {
                var p = new Pendente();
                p.T = gr["atraso"].F(0) + i * gr["intervalo"].F(1);
                p.Tipo = gr["tipo"].S("besouro");
                p.Spawn = gr["spawn"].Int(-1);
                p.Vida = mult;
                pendentes.Add(p);
                if (Dados.Inimigos.ContainsKey(p.Tipo) && Dados.Inimigos[p.Tipo].Chefe) temChefe = true;
            }
        }
        pendentes.Sort((a, b) => a.T.CompareTo(b.T));
        PagarBonus();
        bonusPendente = o["bonus"].Int(0);
        Onda++;
        TOnda = 0;
        EntreOndas = -1;
        Estado = EstadoPartida.Jogando;
        Faixa = Onda == TotalOndas ? "ÚLTIMA ONDA!" : "ONDA " + Onda;
        FaixaSub = temChefe ? "UM CHEFE SE APROXIMA" : "";
        FaixaT = 0;
        Som.Tocar(temChefe ? "chefe" : "onda", 0.9f);
    }

    /// <summary>atalho de teste: começa direto na onda n (limpa o que estava em campo)</summary>
    public void PularPara(int n)
    {
        pendentes.Clear();
        Inimigos.Clear();
        Projeteis.Clear();
        bonusPendente = 0;
        Chefe = null;
        Onda = Math.Max(0, Math.Min(TotalOndas - 1, n - 1));
        EntreOndas = -1;
        ChamarOnda();
    }

    /// <summary>farinha extra quando a onda é limpa</summary>
    void PagarBonus()
    {
        if (bonusPendente <= 0) return;
        int b = bonusPendente;
        bonusPendente = 0;
        Farinha += b;
        FarinhaPulso = 1f;
        Fx.Num("ONDA LIMPA +" + b, M.Celeiro + new Vector2(0, -60), Ui.Ouro, true);
        Som.Tocar("onda_limpa", 0.8f);
    }

    void Nascer(Pendente p)
    {
        InimigoDef d;
        if (!Dados.Inimigos.TryGetValue(p.Tipo, out d)) return;
        Spawn s;
        if (p.Spawn >= 0 && p.Spawn < M.Spawns.Count) s = M.Spawns[p.Spawn];
        else { s = M.Spawns[proxSpawn % M.Spawns.Count]; proxSpawn++; }
        Rota r;
        if (d.Voa) r = M.RotaAerea(s);
        else
        {
            string nome = s.Rotas[s.Prox % s.Rotas.Length];
            s.Prox++;
            if (!M.Rotas.TryGetValue(nome, out r)) return;
        }
        var e = new Inimigo(d, r, p.Vida, d.Voa ? 0f : -14f);
        if (!d.Voa) { e.Dist = 0; }
        Inimigos.Add(e);
        if (d.Chefe)
        {
            Chefe = e;
            Faixa = d.Nome.ToUpperInvariant();
            FaixaSub = "CHEFE DO MAPA";
            FaixaT = 0;
            Fx.Tremer(4f);
            Som.Tocar("chefe", 1f);
        }
    }

    // ------------------------------------------------------------------ combate
    public float Ferir(Inimigo e, float dano, Torre t, bool semNumero = false)
    {
        if (!e.Vivo) return 0;
        float ef = e.Ferir(dano);
        if (!semNumero || ef >= 2) Fx.Num(((int)Math.Round(ef)).ToString(), e.Centro + new Vector2(0, -6), ef >= 20 ? Ui.Ouro : (e.Def.Armadura > 0 && ef <= 3 ? Ui.Apagado : Ui.Creme));
        if (e.Morto) Matar(e, t);
        return ef;
    }

    void Matar(Inimigo e, Torre t)
    {
        Abatidos++;
        if (t != null) t.Abates++;
        int valor = e.Def.Farinha;
        Fx.Saco(e.Centro + Origem, HudFarinha(), valor);
        Fx.Num("+" + valor, e.Centro + new Vector2(0, -14), Ui.Ouro);
        Fx.Efeito("poeira", "puf", e.Pos + new Vector2(0, -4), e.Def.Chefe ? 2.5f : 1f);
        Particulas.Rajada("faiscas", e.Centro, e.Def.Chefe ? 24 : 6);
        Particulas.Rajada("engrenagens", e.Centro, e.Def.Chefe ? 14 : 3);
        Som.Tocar(e.Def.Chefe ? "chefe_cai" : "quebra", e.Def.Chefe ? 1f : 0.6f);
        if (e.Def.Chefe)
        {
            Fx.Tremer(7f);
            Fx.Piscar(Color.White, 0.6f);
            for (int i = 0; i < 4; i++) Fx.Efeito("splat", "boom", e.Centro + new Vector2(Fx.R(-12, 12), Fx.R(-10, 6)), 1.2f);
            Aneis.Add(new Anel(e.Centro, 60, 0.6f, Color.White));
            Faixa = "CHEFE DERROTADO!";
            FaixaSub = "+" + valor + " DE FARINHA";
            FaixaT = 0;
            if (Chefe == e) Chefe = null;
        }
        if (e.Def.Divide > 0 && Dados.Inimigos.ContainsKey(e.Def.Filho))
        {
            var fd = Dados.Inimigos[e.Def.Filho];
            for (int i = 0; i < e.Def.Divide; i++)
            {
                var f = new Inimigo(fd, e.Rota, e.VidaMax / e.Def.Vida, Math.Max(0, e.Dist - 6 + i * 10));
                f.Empurrao = 4 + i * 6;
                Inimigos.Add(f);
            }
            Som.Tocar("divide", 0.7f);
        }
    }

    public void Explodir(Vector2 pos, float raio, float dano, Torre t)
    {
        Fx.Efeito("splat", "boom", pos, raio / 16f);
        Particulas.Rajada("abobora", pos, 10);
        Particulas.Rajada("palha", pos, 4);
        Fx.Tremer(1.6f);
        Som.Tocar("explode", 0.8f);
        for (int i = Inimigos.Count - 1; i >= 0; i--)
        {
            var e = Inimigos[i];
            if (!e.Vivo || e.Voa) continue;
            float d = Vector2.Distance(e.Pos, pos);
            if (d > raio + e.Raio) continue;
            float k = d < raio * 0.5f ? 1f : 0.6f;
            Ferir(e, dano * k, t);
        }
    }

    /// <summary>quantos de cada tipo chegaram ao celeiro (balanço)</summary>
    public Dictionary<string, int> Vazaram = new Dictionary<string, int>();

    void Chegou(Inimigo e)
    {
        Vazaram[e.Def.Id] = (Vazaram.ContainsKey(e.Def.Id) ? Vazaram[e.Def.Id] : 0) + 1;
        Vidas = Math.Max(0, Vidas - e.Def.Dano);
        VidaPulso = 1f;
        CeleiroTremor = 0.4f;
        Fx.Tremer(e.Def.Chefe ? 8f : 3f);
        Fx.Piscar(new Color(255, 60, 40), 0.35f);
        Fx.Num("-" + e.Def.Dano, M.Celeiro + new Vector2(0, -50), Ui.Vermelho, true);
        Particulas.Rajada("palha", M.Celeiro + new Vector2(0, -20), 12);
        Som.Tocar("celeiro", 1f);
        if (e == Chefe) Chefe = null;
        if (Vidas <= 0 && Estado != EstadoPartida.Derrota)
        {
            Estado = EstadoPartida.Derrota;
            TFim = 0;
            Som.Tocar("derrota", 1f);
            Particulas.Rajada("palha", M.Celeiro + new Vector2(0, -24), 40);
        }
    }

    // ------------------------------------------------------------------ construção
    public bool PodeConstruir(int cx, int cy) { return M.Dentro(cx, cy) && M.Tipo[M.Idx(cx, cy)] == 2 && M.Ocupado[M.Idx(cx, cy)] == null; }

    public bool Construir(int tipo, int cx, int cy)
    {
        if (tipo < 0 || tipo >= Dados.Torres.Count || !PodeConstruir(cx, cy)) return false;
        var d = Dados.Torres[tipo];
        if (Farinha < d.Custo[0]) { Negar(); return false; }
        Farinha -= d.Custo[0];
        var t = new Torre(d, cx, cy);
        Torres.Add(t);
        M.Ocupado[M.Idx(cx, cy)] = t;
        Construidas++;
        Fx.Efeito("poeira", "puf", t.Pos + new Vector2(-5, 0), 1f);
        Fx.Efeito("poeira", "puf", t.Pos + new Vector2(5, 0), 1f);
        Particulas.Rajada("palha", t.Pos + new Vector2(0, -8), 10);
        Fx.Num("-" + d.Custo[0], t.Pos + new Vector2(0, -34), Ui.Apagado);
        Som.Tocar("construir", 0.9f);
        FarinhaPulso = 0.5f;
        SelCx = SelCy = -1;
        return true;
    }

    public bool Melhorar(Torre t)
    {
        if (t == null || t.Nivel >= 2) return false;
        int c = t.CustoMelhoria;
        if (Farinha < c) { Negar(); return false; }
        Farinha -= c;
        t.Melhorar();
        Particulas.Rajada("brilho", t.Centro, 14);
        Fx.Efeito("estalo", "pa", t.Centro + new Vector2(0, -8), 1.4f);
        Fx.Num("NÍVEL " + (t.Nivel + 1), t.Pos + new Vector2(0, -36), Ui.Verde);
        Som.Tocar("melhorar", 0.9f);
        return true;
    }

    public void Vender(Torre t)
    {
        if (t == null) return;
        int v = t.Venda;
        Farinha += v;
        FarinhaPulso = 1f;
        Torres.Remove(t);
        M.Ocupado[M.Idx(t.Cx, t.Cy)] = null;
        Fx.Efeito("poeira", "puf", t.Pos, 1.3f);
        Particulas.Rajada("palha", t.Pos + new Vector2(0, -8), 14);
        Fx.Num("+" + v, t.Pos + new Vector2(0, -30), Ui.Ouro);
        Som.Tocar("vender", 0.9f);
        if (SelTorre == t) SelTorre = null;
    }

    public float NegarT;
    void Negar() { NegarT = 0.5f; Som.Tocar("negado", 0.8f); }

    // ------------------------------------------------------------------ laço
    public Vector2 HudFarinha() { return new Vector2(Layout.Segura.X + 60, Layout.Segura.Y + 15); }

    public void Calcular()
    {
        var s = Layout.Segura;
        int painelX = s.Right - Hud.PainelW;
        int espaco = painelX - 2 - s.X;
        int x = espaco >= M.Largura ? s.X + (espaco - M.Largura) / 2 : painelX - 2 - M.Largura;
        int y = 46 + Math.Max(0, (Layout.H - 270) / 2);
        Origem = new Vector2(x, y);
    }

    /// <summary>simulação (dt já multiplicado pela velocidade)</summary>
    public void Simular(float dt)
    {
        Relogio += dt;
        if (Estado == EstadoPartida.Jogando) TempoTotal += dt;
        if (CeleiroTremor > 0) CeleiroTremor -= dt;
        if (Estado == EstadoPartida.Jogando)
        {
            TOnda += dt;
            while (pendentes.Count > 0 && pendentes[0].T <= TOnda)
            {
                var p = pendentes[0];
                pendentes.RemoveAt(0);
                Nascer(p);
            }
            if (pendentes.Count == 0 && Onda < TotalOndas)
            {
                if (EntreOndas < 0) EntreOndas = Intervalo;
                else
                {
                    EntreOndas -= dt;
                    if (EntreOndas <= 0) ChamarOnda();
                }
            }
        }
        foreach (var t in Torres) t.Atualizar(dt, this);
        for (int i = Inimigos.Count - 1; i >= 0; i--)
        {
            var e = Inimigos[i];
            e.Atualizar(dt);
            if (e.Chegou && !e.Morto) { Chegou(e); Inimigos.RemoveAt(i); continue; }
            if (e.Morto) Inimigos.RemoveAt(i);
        }
        for (int i = Projeteis.Count - 1; i >= 0; i--)
        {
            Projeteis[i].Atualizar(dt, this);
            if (Projeteis[i].Fim) Projeteis.RemoveAt(i);
        }
        for (int i = Aneis.Count - 1; i >= 0; i--) { Aneis[i].T += dt; if (Aneis[i].T >= Aneis[i].Dur) Aneis.RemoveAt(i); }
        if (Chefe != null && !Chefe.Vivo) Chefe = null;
        if (bonusPendente > 0 && pendentes.Count == 0 && Inimigos.Count == 0 && Vidas > 0) PagarBonus();
        if (Estado == EstadoPartida.Jogando && Onda >= TotalOndas && pendentes.Count == 0 && Inimigos.Count == 0 && Vidas > 0)
        {
            Estado = EstadoPartida.Vitoria;
            TFim = 0;
            Som.Tocar("vitoria", 1f);
            Fx.Piscar(new Color(255, 240, 180), 0.4f);
            for (int i = 0; i < 6; i++) Particulas.Rajada("brilho", M.Celeiro + new Vector2(Fx.R(-30, 30), Fx.R(-50, -10)), 6);
        }
    }

    public void Atualizar(float dtReal)
    {
        Calcular();
        FaixaT += dtReal;
        if (VidaPulso > 0) VidaPulso -= dtReal * 2;
        if (FarinhaPulso > 0) FarinhaPulso -= dtReal * 2;
        if (NegarT > 0) NegarT -= dtReal;
        MenuAbertoQuadro++;
        if (Terminou) TFim += dtReal;
        float dt = Math.Min(dtReal, 0.05f);
        int passos = Terminou ? 1 : Velocidade;
        for (int i = 0; i < passos; i++) Simular(dt);
        clima.Pos = new Vector2(Layout.W / 2 - Origem.X, -Origem.Y - 8);
        clima.TaxaMult = Layout.W / 480f;
        Particulas.Atualizar(dt * passos);
        Fx.Atualizar(dt * passos, (v) => { Farinha += v; FarinhaPulso = 0.6f; Som.Tocar("farinha", 0.35f, 0.1f, 0.05f); });
        if (SelTorre != null && !Torres.Contains(SelTorre)) SelTorre = null;
    }

    // ------------------------------------------------------------------ entrada no mapa
    public Point Celula(Vector2 tela)
    {
        var w = tela - Origem;
        return new Point((int)Math.Floor(w.X / Mapa.T), (int)Math.Floor(w.Y / Mapa.T));
    }

    public Rectangle RetMapa { get { return new Rectangle((int)Origem.X, (int)Origem.Y, M.Largura, M.Altura); } }

    public void FecharMenus() { SelCx = SelCy = -1; SelTorre = null; }

    /// <summary>toque no mapa (já sabido que não caiu em botão do HUD)</summary>
    public void TocarMapa(Vector2 p)
    {
        var c = Celula(p);
        if (!M.Dentro(c.X, c.Y)) { FecharMenus(); Escolhido = -1; return; }
        var t = M.Ocupado[M.Idx(c.X, c.Y)];
        if (t != null)
        {
            SelTorre = SelTorre == t ? null : t;
            SelCx = SelCy = -1;
            MenuAbertoQuadro = 0;
            Som.Tocar("menu", 0.5f);
            return;
        }
        if (PodeConstruir(c.X, c.Y))
        {
            if (Escolhido >= 0) { Construir(Escolhido, c.X, c.Y); return; }
            SelTorre = null;
            if (SelCx == c.X && SelCy == c.Y) { SelCx = SelCy = -1; return; }
            SelCx = c.X; SelCy = c.Y;
            MenuAbertoQuadro = 0;
            Som.Tocar("menu", 0.5f);
            return;
        }
        FecharMenus();
    }

    // ------------------------------------------------------------------ desenho do mundo
    public void DesenharCeu(SpriteBatch sb)
    {
        var f = Arte.F("ceu_" + M.Estacao);
        var topo = Arte.Manifesto("ceu_" + M.Estacao)["topo"].S("#8fd0f8");
        Arte.Ret(sb, new Rectangle(0, 0, Layout.W, (int)Origem.Y + 20), CorHex(topo));
        int baseY = (int)Origem.Y + 12 - f.Tex.Height;
        int desloc = (int)(Relogio * 2f) % f.Tex.Width;
        for (int x = -desloc - f.Tex.Width; x < Layout.W; x += f.Tex.Width) sb.Draw(f.Tex, new Vector2(x, baseY), Color.White);
    }

    public static Color CorHex(string h)
    {
        var s = h.Replace("#", "");
        const string H = "0123456789abcdef";
        s = s.ToLowerInvariant();
        int r = H.IndexOf(s.Substring(0, 1)) * 16 + H.IndexOf(s.Substring(1, 1));
        int g = H.IndexOf(s.Substring(2, 1)) * 16 + H.IndexOf(s.Substring(3, 1));
        int b = H.IndexOf(s.Substring(4, 1)) * 16 + H.IndexOf(s.Substring(5, 1));
        return new Color(r, g, b);
    }

    /// <summary>tudo que fica sobre o chão, em coordenadas do mapa (a matriz já soma Origem e tremor)</summary>
    public void DesenharMundo(SpriteBatch sb, Matrix m)
    {
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: m);
        sb.Draw(M.Chao, new Vector2(-Mapa.Ext, 0), Color.White);
        DesenharTrigo(sb);
        DesenharMarcas(sb);
        DesenharObjetos(sb);
        foreach (var p in Projeteis) p.Desenhar(sb);
        foreach (var a in Aneis)
        {
            float t = a.T / a.Dur;
            float r = a.Raio * (0.25f + 0.75f * (1 - (1 - t) * (1 - t)));
            Arte.Circulo(sb, a.Pos, r, a.Cor * (1 - t), Relogio);
            Arte.Circulo(sb, a.Pos, r - 2, a.Cor * ((1 - t) * 0.5f), -Relogio);
        }
        Fx.DesenharEfeitos(sb);
        Particulas.Desenhar(sb, false);
        sb.End();
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: m, blendState: BlendState.Additive);
        Particulas.Desenhar(sb, true);
        sb.End();
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: m);
        foreach (var e in Inimigos) e.DesenharBarra(sb);
        DesenharSelecao(sb);
        Fx.DesenharNumeros(sb);
        sb.End();
    }

    /// <summary>brisa no trigal: faixas claras que atravessam o campo</summary>
    public static bool SemTrigo, SemObjetos, SemMarcas;
    /// <summary>brisa no trigal: faixas claras que atravessam o campo (só as células candidatas de cada linha)</summary>
    void DesenharTrigo(SpriteBatch sb)
    {
        if (SemTrigo) return;
        float onda = Relogio * 40f;
        int L = M.L;
        for (int cy = 0; cy < M.A; cy++)
        {
            float b = cy * 7 - onda;
            int k0 = (int)Math.Floor((b - 40f) / 180f), k1 = (int)Math.Ceiling((b + L * 16) / 180f);
            for (int k = k0; k <= k1; k++)
            {
                float x0 = k * 180f - b;
                int c0 = Math.Max(0, (int)Math.Ceiling(x0 / 16f)), c1 = Math.Min(L - 1, (int)Math.Floor((x0 + 39.9f) / 16f));
                for (int cx = c0; cx <= c1; cx++)
                {
                    if (!M.Trigo[cy * L + cx]) continue;
                    float fase = cx * 16 - x0;
                    float a = (float)Math.Sin(fase / 40f * Math.PI) * 0.16f;
                    Arte.Ret(sb, cx * 16, cy * 16, 16, 16, new Color(255, 244, 190) * a);
                }
            }
        }
    }

    void DesenharMarcas(SpriteBatch sb)
    {
        if (SemMarcas) return;
        // setas das rotas antes e entre as ondas
        if (!Terminou && pendentes.Count == 0 && Onda < TotalOndas && (Inimigos.Count == 0 || EntreOndas > 0))
        {
            var ui = Arte.F("ui");
            var seta = ui.R("seta");
            var cor = new Color(255, 250, 230) * 0.55f;
            int ini = (int)((Relogio * 30f) % 24f) / 2;
            foreach (var r in M.Rotas.Values)
            {
                int n = r.Amostras.Length - 4;
                for (int i = ini + 4; i < n; i += 12)
                    sb.Draw(ui.Tex, r.Amostras[i], seta, cor, r.Angulos[i], new Vector2(4, 4), 1f, SpriteEffects.None, 0f);
            }
        }
        // lotes livres piscam de leve quando há torre escolhida ou arrastada
        int tipo = Arrastando >= 0 ? Arrastando : Escolhido;
        if (tipo >= 0)
        {
            float a = 0.18f + 0.12f * (float)Math.Sin(Relogio * 6f);
            for (int i = 0; i < M.Tipo.Length; i++)
                if (M.Tipo[i] == 2 && M.Ocupado[i] == null) Arte.Ret(sb, (i % M.L) * 16 + 1, (i / M.L) * 16 + 1, 14, 14, new Color(170, 255, 140) * a);
        }
        if (SelCx >= 0)
        {
            var r = Arte.F("ui").R("selecao");
            sb.Draw(Arte.F("ui").Tex, new Vector2(SelCx * 16 - 1, SelCy * 16 - 1), r, Ui.Creme * (0.75f + 0.25f * (float)Math.Sin(Relogio * 8)));
        }
    }

    class Item { public float Y; public int Tipo; public object O; }
    List<Item> itens = new List<Item>();

    void DesenharObjetos(SpriteBatch sb)
    {
        if (SemObjetos) return;
        itens.Clear();
        foreach (var d in M.Decoracao) itens.Add(new Item { Y = d.Pos.Y, Tipo = 0, O = d });
        itens.Add(new Item { Y = M.Celeiro.Y, Tipo = 1, O = null });
        foreach (var t in Torres) itens.Add(new Item { Y = t.Pos.Y, Tipo = 2, O = t });
        foreach (var e in Inimigos) if (!e.Voa) itens.Add(new Item { Y = e.Pos.Y, Tipo = 3, O = e });
        itens.Sort((a, b) => a.Y.CompareTo(b.Y));
        foreach (var it in itens)
        {
            if (it.Tipo == 0) DesenharDecor(sb, (Decor)it.O);
            else if (it.Tipo == 1) DesenharCeleiro(sb);
            else if (it.Tipo == 2) ((Torre)it.O).Desenhar(sb);
            else ((Inimigo)it.O).Desenhar(sb, Relogio);
        }
        foreach (var e in Inimigos) if (e.Voa) e.Desenhar(sb, Relogio);
    }

    void DesenharDecor(SpriteBatch sb, Decor d)
    {
        var f = Arte.F("decor");
        var r = f.R(d.Sprite);
        if (r.Width == 0) return;
        var p = new Vector2((float)Math.Round(d.Pos.X - r.Width / 2f), (float)Math.Round(d.Pos.Y - r.Height));
        sb.Draw(f.Tex, p, r, Color.White);
        if (d.Sprite.StartsWith("moinho"))
        {
            int q = (int)((Relogio * 0.9f + d.Fase) * 8f) % 8;
            var pr = f.R((d.Sprite.EndsWith("neve") ? "pasneve_" : "pas_") + q);
            sb.Draw(f.Tex, p + new Vector2(20 - pr.Width / 2f, 12 - pr.Height / 2f), pr, Color.White);
        }
    }

    void DesenharCeleiro(SpriteBatch sb)
    {
        var f = Arte.F("decor");
        var r = f.R(M.CeleiroSprite);
        float dx = CeleiroTremor > 0 ? (float)Math.Round(Math.Sin(Relogio * 60) * 2) : 0;
        var p = new Vector2((float)Math.Round(M.Celeiro.X - r.Width / 2f + dx), (float)Math.Round(M.Celeiro.Y - r.Height));
        sb.Draw(f.Tex, p, r, Color.White);
        if (CeleiroTremor > 0) sb.Draw(f.Tex, p, r, new Color(255, 80, 60) * (CeleiroTremor * 1.2f));
    }

    void DesenharSelecao(SpriteBatch sb)
    {
        if (SelTorre != null)
        {
            var c = SelTorre.Pos;
            Arte.Alcance(sb, c, SelTorre.Alcance, Ui.Creme, Relogio);
            var sel = Arte.F("ui").R("selecao");
            sb.Draw(Arte.F("ui").Tex, new Vector2(SelTorre.Cx * 16 - 1, SelTorre.Cy * 16 - 1), sel, Ui.Ouro);
        }
        int tipo = Arrastando;
        Vector2 alvo = Entrada.Pos;
        if (tipo < 0 && Escolhido >= 0 && Entrada.Pairando && !Entrada.UsouToque) tipo = Escolhido;
        if (tipo >= 0)
        {
            if (Entrada.UsouToque && Arrastando >= 0) alvo = alvo + new Vector2(0, -22);
            var cel = Celula(alvo);
            if (!M.Dentro(cel.X, cel.Y)) return;
            bool ok = PodeConstruir(cel.X, cel.Y) && Farinha >= Dados.Torres[tipo].Custo[0];
            var d = Dados.Torres[tipo];
            var centro = new Vector2(cel.X * 16 + 8, cel.Y * 16 + 14);
            Arte.Alcance(sb, centro, d.Alcance[0], ok ? Ui.Verde : Ui.Vermelho, Relogio);
            Arte.Ret(sb, cel.X * 16, cel.Y * 16, 16, 16, (ok ? Ui.Verde : Ui.Vermelho) * 0.35f);
            var f = Arte.F("torre_" + d.Id);
            Arte.Quadro(sb, f, f.A("parado1").Quadros[0], centro, Color.White * 0.75f);
        }
    }
}
