using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CoroaDeFerrugem;

public class Balao
{
    public Entidade Dono;
    public string Texto;
    public float Vida, Decorrido;
}

/// <summary>explosão visível (o dano é aplicado na hora em Mundo.Explodir)</summary>
public class Explosao : Entidade
{
    public Explosao(float x, float y)
    {
        X = x; Y = y; UsaTiles = false;
        Anim = new Animador("explosao", "boom");
    }
    public override void Atualizar(float dt) { Anim.Atualizar(dt); if (Anim.Acabou) Removido = true; }
    public override void Desenhar(SpriteBatch sb) { Anim.Desenhar(sb, new Vector2(X, Y), false, Color.White); }
}

/// <summary>o castelo: sala atual, entidades, câmera, transições, checkpoint e progresso</summary>
public class Mundo
{
    public static Mundo M;
    public const int TelaW = 320, TelaH = 180;

    public Sala Sala;
    public Rei Rei;
    public List<Entidade> Entidades = new List<Entidade>();
    List<Entidade> novas = new List<Entidade>();
    public List<Balao> Baloes = new List<Balao>();
    public Vector2 Cam;
    public float Tempo;

    // progresso
    public int Moedas, Chaves, Mortes, Derrotados, Joias;
    public int VidaMaxSalva = 3;
    public Chefe Chefe;
    public bool FimDeJogo;
    public bool CoroaNaMao;
    /// <summary>rooms/mapa.json: posição de cada sala no mapa e totais de coletáveis</summary>
    public static JsonValue Mapa;
    public float TempoJogo;
    public HashSet<string> Coletados = new HashSet<string>();
    public HashSet<string> Quebrados = new HashSet<string>();
    public HashSet<string> Destrancadas = new HashSet<string>();
    public HashSet<string> Bandeiras = new HashSet<string>();
    public HashSet<string> Visitadas = new HashSet<string>();
    public string CheckSala = "sala01", CheckNome = "inicio";

    // transição entre salas
    public bool EmTransicao;
    float fade = 1f;
    int fadeDir = -1;
    string destSala, destAlvo;
    bool renascer;
    public float BannerT;
    public bool FimDeFase;
    public string Aviso = "";
    public float AvisoT;

    public Mundo()
    {
        M = this;
        if (Mapa == null) Mapa = Arte.LerJson("rooms/mapa.json") ?? JsonValue.Obj();
    }

    public int TotalMoedas => Mapa.Get("totais").Get("moedas").AsInt(0);
    public int TotalJoias => Mapa.Get("totais").Get("joias").AsInt(0);

    public void NovoJogo()
    {
        Save.Apagar();
        CheckSala = "sala01"; CheckNome = "inicio";
        Entrar(CheckSala, CheckNome, true);
    }

    public void Continuar()
    {
        if (!Save.Carregar(this)) { NovoJogo(); return; }
        Entrar(CheckSala, CheckNome, true);
    }

    /// <summary>carrega a sala e põe o rei no objeto chamado alvo</summary>
    public void Entrar(string id, string alvo, bool reiniciarRei)
    {
        if (Sala != null) Sala.Liberar();
        Sala = CoroaDeFerrugem.Sala.Carregar(id);
        Entidades.Clear();
        novas.Clear();
        Baloes.Clear();
        Fx.Limpar();
        Chefe = null;
        foreach (var k in Quebrados)
        {
            if (!k.StartsWith(id + ":")) continue;
            int idx;
            if (int.TryParse(k.Substring(id.Length + 1), out idx)) Sala.Remover(idx);
        }
        Vector2 pos = new Vector2(48, 48);
        bool achou = false;
        foreach (var d in Sala.Objetos)
        {
            if ((d.Nome == alvo || d.Id == alvo) && !achou) { pos = new Vector2(d.X, d.Y); achou = true; if (d.Tipo == "passagem") pos = new Vector2(d.X, d.Y + d.H / 2); }
            Criar(d);
        }
        if (!achou)
            foreach (var d in Sala.Objetos) if (d.Tipo == "inicio" || d.Tipo == "entrada") { pos = new Vector2(d.X, d.Y); break; }
        if (Rei == null) { Rei = new Rei(pos.X, pos.Y); Rei.VidaMax = VidaMaxSalva; }
        if (reiniciarRei) Rei.Renascer(pos.X, pos.Y);
        else { Rei.X = pos.X; Rei.Y = pos.Y; Rei.Vx = 0; Rei.Vy = 0; Rei.UltimoSeguro = pos; if (Rei.Carregando != null) Rei.Carregando = null; }
        Entidades.Add(Rei);
        Cam = AlvoCamera(true);
        if (!Visitadas.Contains(id))
        {
            Visitadas.Add(id);
            if (Sala.Fala != "") Falar(Rei, Sala.Fala, 2.6f);
        }
        BannerT = 2.2f;
    }

    void Criar(ObjDef d)
    {
        int dir = d.PInt("dir", -1);
        string chave = Sala.Id + ":" + (d.Id != "" ? d.Id : d.Nome);
        switch (d.Tipo)
        {
            case "porco": Adicionar(new Porco(d.X, d.Y, dir)); break;
            case "bombardeiro": Adicionar(new PorcoBomba(d.X, d.Y, dir)); break;
            case "canhao": Adicionar(new Canhao(d.X, d.Y, dir, d.PFloat("intervalo", 2.4f), d.PBool("sempre"))); break;
            case "corvo": Adicionar(new Corvo(d.X, d.Y, d.PFloat("raio", 40f))); break;
            case "moeda": case "coracao": case "chave": case "joia": case "vida":
                if (!Coletados.Contains(chave)) Adicionar(new Item(d.Tipo == "moeda" ? "moeda" : d.Tipo, d.X, d.Y, chave));
                break;
            case "bandeira": Adicionar(new Bandeira(d.X, d.Y, d.Nome, Bandeiras.Contains(Sala.Id + ":" + d.Nome))); break;
            case "porta":
                {
                    var p = new Porta(d);
                    if (p.Tipo == "trancada" && Destrancadas.Contains(chave)) p.Tipo = "normal";
                    if (p.Tipo == "normal") p.Anim.Tocar("fechada");
                    Adicionar(p);
                    break;
                }
            case "placa": Adicionar(new Placa(d.X, d.Y, d.P("texto"))); break;
            case "barril": Adicionar(new Barril(d.X, d.Y)); break;
            case "bomba": Adicionar(new Bomba(d.X, d.Y, false)); break;
            case "passagem": Adicionar(new Passagem(d)); break;
            case "javali": Adicionar(new Javali(d.X, d.Y, dir)); break;
            case "npc": Adicionar(new Npc(d)); break;
            case "chefe":
                if (!Coletados.Contains(Sala.Id + ":chefe")) { Chefe = new Chefe(d.X, d.Y, dir); Adicionar(Chefe); }
                else if (!CoroaNaMao) Adicionar(new Item("coroa", d.X, d.Y - 8, null));
                break;
        }
    }

    public void Adicionar(Entidade e) { novas.Add(e); }

    Vector2 AlvoCamera(bool imediato)
    {
        float olhar = Rei.Dir * 20f;
        var a = new Vector2(Rei.X + olhar - TelaW / 2f, Rei.Y - 24 - TelaH / 2f);
        var tela = Layout.Tela;
        if (Sala.LarguraPx <= tela.Width) a.X = (Sala.LarguraPx - TelaW) / 2f;
        else a.X = MathHelper.Clamp(a.X, -tela.Left, Sala.LarguraPx - tela.Right);
        if (Sala.AlturaPx <= tela.Height) a.Y = (Sala.AlturaPx - TelaH) / 2f;
        else a.Y = MathHelper.Clamp(a.Y, -tela.Top, Sala.AlturaPx - tela.Bottom);
        return a;
    }

    public void Atualizar(float dt)
    {
        Tempo += dt;
        if (BannerT > 0) BannerT -= dt;
        if (AvisoT > 0) AvisoT -= dt;

        // transição (fade)
        if (fadeDir != 0)
        {
            fade += fadeDir * dt * 5f;
            if (fadeDir > 0 && fade >= 1f)
            {
                fade = 1f;
                if (renascer)
                {
                    renascer = false;
                    Mortes++;
                    Entrar(CheckSala, CheckNome, true);
                }
                else if (destSala != null) Entrar(destSala, destAlvo, false);
                destSala = null;
                fadeDir = -1;
            }
            else if (fadeDir < 0 && fade <= 0f) { fade = 0f; fadeDir = 0; EmTransicao = false; }
            if (fadeDir > 0) return;
        }

        if (Fx.HitStop > 0) { Fx.HitStop -= dt; Fx.Atualizar(dt * 0.2f, Sala); return; }
        TempoJogo += dt;

        foreach (var e in Entidades) if (!e.Removido) e.Atualizar(dt);
        if (novas.Count > 0) { Entidades.AddRange(novas); novas.Clear(); }
        for (int i = Entidades.Count - 1; i >= 0; i--) if (Entidades[i].Removido) Entidades.RemoveAt(i);
        EmpurrarDeCanhoes();

        // portas
        if (!EmTransicao && !Rei.Morto && Entrada.Apertou(Acao.Cima) && Rei.Carregando == null)
        {
            foreach (var e in Entidades)
            {
                var p = e as Porta;
                if (p == null || !p.Perto(Rei)) continue;
                UsarPorta(p);
                break;
            }
        }

        // morte -> volta para a bandeira
        if (Rei.Morto && Rei.TempoMorto > 1.6f && !EmTransicao) { EmTransicao = true; renascer = true; fadeDir = 1; }

        for (int i = Baloes.Count - 1; i >= 0; i--)
        {
            var b = Baloes[i];
            b.Vida -= dt;
            b.Decorrido += dt;
            if (b.Vida <= 0 || b.Dono.Removido || (b.Dono.Morto && b.Dono != Rei)) Baloes.RemoveAt(i);
        }

        Fx.Atualizar(dt, Sala);
        var alvo = AlvoCamera(false);
        Cam = Vector2.Lerp(Cam, alvo, Math.Min(1f, 7f * dt));
    }

    /// <summary>canhões vivos são sólidos para o rei (dá para subir neles, não atravessar)</summary>
    void EmpurrarDeCanhoes()
    {
        foreach (var e in Entidades)
        {
            var c = e as Canhao;
            if (c == null || c.Morto) continue;
            var a = c.Caixa;
            if (!Entidade.Sobrepoe(a, Rei.Caixa)) continue;
            if (Rei.Vy >= 0 && Rei.Y - a.Top <= 6f) { Rei.Y = a.Top; Rei.Vy = 0; Rei.NoChao = true; continue; }
            if (Rei.X < c.X) Rei.X = a.Left - Rei.Lw / 2f;
            else Rei.X = a.Right + Rei.Lw / 2f;
            Rei.Vx = 0;
        }
    }

    /// <summary>o chefe acordou: fecha a arena com a grade (objetos "grade" da cena)</summary>
    public void IniciarChefe(Chefe c)
    {
        c.Acordar();
        foreach (var d in Sala.Objetos)
        {
            if (d.Tipo != "grade") continue;
            int x0 = (int)Math.Floor((d.X - d.W / 2) / Sala.T), y0 = (int)Math.Floor((d.Y - d.H / 2) / Sala.T);
            for (int ty = y0; ty < y0 + (int)(d.H / Sala.T); ty++)
                for (int tx = x0; tx < x0 + (int)(d.W / Sala.T); tx++) Sala.Colocar(tx, ty, 16);
            Fx.Poeira(d.X, d.Y + d.H / 2, 8, 50f);
        }
        Fx.Tremer(3f, 0.3f);
        Som.Tocar("grade");
    }

    public void ChefeDerrotado(Chefe c)
    {
        Coletados.Add(Sala.Id + ":chefe");
        foreach (var d in Sala.Objetos)
        {
            if (d.Tipo != "grade") continue;
            int x0 = (int)Math.Floor((d.X - d.W / 2) / Sala.T), y0 = (int)Math.Floor((d.Y - d.H / 2) / Sala.T);
            for (int ty = y0; ty < y0 + (int)(d.H / Sala.T); ty++)
                for (int tx = x0; tx < x0 + (int)(d.W / Sala.T); tx++) Sala.Remover(ty * Sala.L + tx);
        }
        var coroa = new Item("coroa", c.X, c.Y - 30, null);
        coroa.Cai = true; coroa.Vy = -200f;
        coroa.NaoSome = true;
        Adicionar(coroa);
        Falar(Rei, "MINHA COROA!", 2f);
        Chefe = null;
        Som.Tocar("vitoria");
    }

    void UsarPorta(Porta p)
    {
        if (p.Tipo == "trancada")
        {
            if (Chaves <= 0) { Falar(Rei, "PRECISO DE UMA CHAVE.", 1.6f); return; }
            Chaves--;
            Destrancadas.Add(Sala.Id + ":" + (p.Def.Id != "" ? p.Def.Id : p.Def.Nome));
            p.Destrancar();
            Som.Tocar("chave");
            return;
        }
        if (p.Tipo == "saida")
        {
            FimDeFase = true;
            CheckSala = Sala.Id; CheckNome = p.Nome;
            Save.Salvar(this);
            Som.Tocar("vitoria");
            return;
        }
        if (string.IsNullOrEmpty(p.Destino)) { Falar(Rei, "EMPERRADA.", 1.2f); return; }
        p.Anim.Tocar("aberta");
        Som.Tocar("porta");
        IrPara(p.Destino, p.Alvo);
    }

    public void IrPara(string sala, string alvo)
    {
        if (EmTransicao || string.IsNullOrEmpty(sala)) return;
        EmTransicao = true;
        destSala = sala; destAlvo = alvo;
        fadeDir = 1;
    }

    public void Explodir(float x, float y, float raio, Bomba fonte)
    {
        if (fonte != null)
        {
            if (fonte.Explodindo) return;
            fonte.Explodindo = true;
            fonte.Removido = true;
            if (Rei.Carregando == fonte) Rei.Carregando = null;
        }
        Adicionar(new Explosao(x, y));
        Fx.Tremer(4f, 0.3f);
        Fx.Parar(0.05f);
        Fx.Piscar(new Color(255, 230, 170), 0.06f);
        Fx.Faiscas(x, y, 18, new Color(255, 220, 120), 200f);
        Fx.Fumaca(x, y, 8);
        Som.Tocar("explosao");
        // blocos
        int r = (int)Math.Ceiling(raio / Sala.T) + 1;
        int cx = (int)Math.Floor(x / Sala.T), cy = (int)Math.Floor(y / Sala.T);
        for (int ty = cy - r; ty <= cy + r; ty++)
            for (int tx = cx - r; tx <= cx + r; tx++)
            {
                float d = Vector2.Distance(new Vector2(tx * Sala.T + 8, ty * Sala.T + 8), new Vector2(x, y));
                if (d <= raio + 8f) QuebrarTile(tx, ty);
            }
        // entidades
        foreach (var e in Entidades)
        {
            if (e == fonte || e.Removido) continue;
            var c = e.Centro;
            float d = Vector2.Distance(c, new Vector2(x, y));
            if (d > raio + Math.Max(e.Lw, e.Lh) / 2f) continue;
            float dir = Math.Sign(c.X - x);
            if (dir == 0) dir = 1;
            if (e == Rei) Rei.Machucar(1, dir);
            else e.Atingir(2, dir, "explosao");
        }
        foreach (var e in novas)
        {
            var b = e as Bomba;
            if (b != null && b != fonte && Vector2.Distance(b.Centro, new Vector2(x, y)) < raio + 6f) b.Atingir(2, 1, "explosao");
        }
    }

    public bool QuebrarTile(int tx, int ty)
    {
        var t = Sala.TipoEm(tx, ty);
        if (!Sala.Quebrar(tx, ty)) return false;
        Quebrados.Add(Sala.Id + ":" + (ty * Sala.L + tx));
        float px = tx * Sala.T + 8, py = ty * Sala.T + 8;
        Fx.Destrocos(px, py, 7, t == Tile.Caixa ? new Color(143, 90, 50) : new Color(110, 97, 133));
        Fx.Poeira(px, py + 6, 4, 30f);
        Fx.Tremer(1.5f, 0.1f);
        Som.Tocar("quebra");
        return true;
    }

    public void Coletar(Item it)
    {
        if (it.Removido) return;
        it.Removido = true;
        if (it.Chave != null) Coletados.Add(it.Chave);
        if (it.Tipo == "moeda") { Moedas++; Fx.Flutuar("+1", it.X, it.Y - 16, new Color(255, 210, 107)); Som.Tocar("moeda"); }
        else if (it.Tipo == "coracao") { if (Rei.Vida < Rei.VidaMax) Rei.Vida++; Fx.Flutuar("+1", it.X, it.Y - 16, new Color(239, 106, 90)); Som.Tocar("cura"); }
        else if (it.Tipo == "chave") { Chaves++; Falar(Rei, "UMA CHAVE!", 1.2f); Som.Tocar("chave"); }
        else if (it.Tipo == "joia") { Joias++; Falar(Rei, "UMA JOIA DA COROA! (" + Joias + "/" + TotalJoias + ")", 1.8f); Fx.Piscar(new Color(120, 220, 255), 0.1f); Som.Tocar("joia"); }
        else if (it.Tipo == "vida") { Rei.VidaMax++; VidaMaxSalva = Rei.VidaMax; Rei.Vida = Rei.VidaMax; Falar(Rei, "SINTO-ME MAIS FORTE!", 1.6f); Som.Tocar("cura"); }
        else if (it.Tipo == "coroa")
        {
            CoroaNaMao = true;
            FimDeJogo = true;
            CheckSala = Sala.Id; CheckNome = "inicio";
            Save.Salvar(this);
            Som.Tocar("vitoria");
        }
        Fx.Faiscas(it.X, it.Y - 5, 6, new Color(255, 242, 176), 60f);
    }

    public void Checkpoint(Bandeira b)
    {
        CheckSala = Sala.Id;
        CheckNome = b.Nome;
        Bandeiras.Add(Sala.Id + ":" + b.Nome);
        Rei.Vida = Rei.VidaMax;
        Save.Salvar(this);
        Falar(Rei, "PROGRESSO SALVO.", 1.4f);
        Fx.Faiscas(b.X + 8, b.Y - 26, 14, new Color(255, 210, 107), 90f);
        Som.Tocar("bandeira");
    }

    public void InimigoDerrotado(Inimigo i)
    {
        Derrotados++;
        if (Fx.Rnd.Next(3) == 0)
        {
            var m = new Item(Fx.Rnd.Next(4) == 0 ? "coracao" : "moeda", i.X, i.Y - 8, null);
            m.Cai = true;
            m.Vy = -150f; m.Vx = Fx.R(-40, 40);
            Adicionar(m);
        }
    }

    public void Falar(Entidade dono, string texto, float tempo)
    {
        for (int i = Baloes.Count - 1; i >= 0; i--) if (Baloes[i].Dono == dono) Baloes.RemoveAt(i);
        var b = new Balao();
        b.Dono = dono; b.Texto = texto; b.Vida = tempo;
        int linhas = Texto.Linhas(Hud.Quebrar(texto, Layout.Segura.Width - 28));
        if (linhas > 3) b.Vida = Math.Max(tempo, 2.8f * ((linhas + 2) / 3));
        Baloes.Add(b);
    }

    public void Calar(Entidade dono)
    {
        for (int i = Baloes.Count - 1; i >= 0; i--) if (Baloes[i].Dono == dono) Baloes.RemoveAt(i);
    }

    public float Fade => fade;

    void Camada(SpriteBatch sb, string nome, Vector2 cam, float fx, float fy)
    {
        var tex = Arte.Tex(nome);
        float ox = -((cam.X * fx) % tex.Width);
        var tela = Layout.Tela;
        int y = (int)Math.Round(-cam.Y * fy);
        int x = (int)Math.Round(ox + Math.Floor((tela.Left - ox) / tex.Width) * tex.Width);
        for (; x < tela.Right; x += tex.Width)
        {
            if (nome == "parallax-1")
            {
                if (y > tela.Top) sb.Draw(tex, new Rectangle(x,tela.Top,tex.Width,y-tela.Top), new Rectangle(0,0,tex.Width,1), Color.White);
                int fim = y + tex.Height;
                if (fim < tela.Bottom) sb.Draw(tex, new Rectangle(x,fim,tex.Width,tela.Bottom-fim), new Rectangle(0,tex.Height-1,tex.Width,1), Color.White);
            }
            sb.Draw(tex, new Vector2(x,y), Color.White);
        }
    }

    /// <summary>desenha o mundo; base = matriz da tela (escala + tarja)</summary>
    public void Desenhar(SpriteBatch sb, Matrix baseM, bool mostrarFalas = true)
    {
        Sala.Preparar(sb);
        var shake = Fx.Deslocamento();
        var cam = new Vector2((float)Math.Round(Cam.X), (float)Math.Round(Cam.Y));

        // fundo com parallax
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: baseM);
        // parallax-1 (longe) e parallax-2 (meio) atrás dos tiles; parallax-3 (perto) é opcional
        Camada(sb, "parallax-1", cam, 0.1f, 0.05f);
        Camada(sb, "parallax-2", cam, 0.35f, 0.2f);
        if (Arte.Tem("parallax-3")) Camada(sb, "parallax-3", cam, 0.6f, 0.4f);
        sb.End();

        var m = Matrix.CreateTranslation(-cam.X + shake.X, -cam.Y + shake.Y, 0) * baseM;
        sb.Begin(samplerState: SamplerState.PointClamp, transformMatrix: m);
        Sala.Desenhar(sb);
        // portas e cenário primeiro, rei e projéteis por cima
        // ordem: cenário (portas, bandeiras, placas, NPCs) -> itens e inimigos -> rei -> projéteis -> explosões
        foreach (var e in Entidades) if (e is Porta || e is Bandeira || e is Placa || e is Npc) e.Desenhar(sb);
        foreach (var e in Entidades) if (e != Rei && !(e is Porta || e is Bandeira || e is Placa || e is Npc || e is Bomba || e is Bala || e is Explosao || e is Onda || e is Pedra)) e.Desenhar(sb);
        Rei.Desenhar(sb);
        foreach (var e in Entidades) if (e is Bomba || e is Bala || e is Onda || e is Pedra) e.Desenhar(sb);
        foreach (var e in Entidades) if (e is Explosao) e.Desenhar(sb);
        Fx.Desenhar(sb);
        if (mostrarFalas)
            foreach (var b in Baloes) Hud.DesenharBalao(sb, b, cam);
        sb.End();
    }
}
