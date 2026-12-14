using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace GuardioesDoMoinho;

/// <summary>
/// Configuração de emissor lida de um .particles.json do EDITOR DE PARTÍCULAS da IDE
/// (formato gameide-particles: ângulos em graus na tela, y para baixo; tamanhos multiplicam a textura).
/// </summary>
public class ConfigParticulas
{
    public Texture2D Tex;
    public int Max;
    public float Taxa;
    public float VidaEmissor;
    public float Vida0, Vida1, Vel0, Vel1, Direcao, Abertura;
    public Vector2 Gravidade;
    public float Rad0, Rad1, Tan0, Tan1, Amortecer;
    public float[] Tamanhos;
    public float VarTamanho;
    public float Rot0, Rot1, Giro0, Giro1;
    public Color[] Cores;
    public bool Somar;
    public string Area = "none";
    public float AreaX, AreaY;

    static Color Cor(string h)
    {
        var s = h.Replace("#", "");
        if (s.Length == 6) s += "ff";
        int a = Byte(s, 6);
        // pré-multiplicado, como o SpriteBatch espera
        return new Color(Byte(s, 0) * a / 255, Byte(s, 2) * a / 255, Byte(s, 4) * a / 255, a);
    }

    static int Byte(string s, int i)
    {
        const string H = "0123456789abcdef";
        return H.IndexOf(s.Substring(i, 1).ToLowerInvariant()) * 16 + H.IndexOf(s.Substring(i + 1, 1).ToLowerInvariant());
    }

    public static ConfigParticulas Ler(string caminho)
    {
        var j = Arte.LerJson(caminho);
        var c = new ConfigParticulas();
        string tex = j["texture"].S("");
        c.Tex = tex == "" ? Arte.Tex("assets/fx/pixel.png") : Arte.Tex(tex);
        c.Max = j["maxParticles"].Int(200);
        c.Taxa = j["emissionRate"].F(30);
        c.VidaEmissor = j["emitterLifetime"].F(-1);
        c.Vida0 = j["lifetime"].Em(0).F(1); c.Vida1 = j["lifetime"].Em(1).F(1);
        c.Vel0 = j["speed"].Em(0).F(40); c.Vel1 = j["speed"].Em(1).F(60);
        c.Direcao = j["direction"].F(-90); c.Abertura = j["spread"].F(30);
        c.Gravidade = new Vector2(j["gravity"]["x"].F(0), j["gravity"]["y"].F(0));
        c.Rad0 = j["radialAcceleration"].Em(0).F(0); c.Rad1 = j["radialAcceleration"].Em(1).F(0);
        c.Tan0 = j["tangentialAcceleration"].Em(0).F(0); c.Tan1 = j["tangentialAcceleration"].Em(1).F(0);
        c.Amortecer = j["linearDamping"].F(0);
        var tm = j["sizes"];
        c.Tamanhos = new float[Math.Max(1, tm.Qtd)];
        for (int i = 0; i < tm.Qtd; i++) c.Tamanhos[i] = tm.Em(i).F(1);
        if (tm.Qtd == 0) c.Tamanhos[0] = 1;
        c.VarTamanho = j["sizeVariation"].F(0);
        c.Rot0 = j["rotation"].Em(0).F(0); c.Rot1 = j["rotation"].Em(1).F(0);
        c.Giro0 = j["spin"].Em(0).F(0); c.Giro1 = j["spin"].Em(1).F(0);
        var cs = j["colors"];
        c.Cores = new Color[Math.Max(1, cs.Qtd)];
        for (int i = 0; i < cs.Qtd; i++) c.Cores[i] = Cor(cs.Em(i).S("#ffffffff"));
        if (cs.Qtd == 0) c.Cores[0] = Color.White;
        c.Somar = j["blend"].S("alpha") == "add";
        c.Area = j["area"]["distribution"].S("none");
        c.AreaX = j["area"]["dx"].F(0); c.AreaY = j["area"]["dy"].F(0);
        return c;
    }
}

public class Particula
{
    public ConfigParticulas C;
    public float X, Y, Vx, Vy, Idade, Vida, Tam, Rot, Giro, Rad, Tan, Ox, Oy;
}

/// <summary>emissor: rajada (VidaEmissor &gt; 0) ou contínuo (clima)</summary>
public class Emissor
{
    public ConfigParticulas C;
    public Vector2 Pos;
    public float Tempo, Acum;
    public bool Vivo = true;
    public float TaxaMult = 1f;
    public float AreaXExtra = -1f;
}

/// <summary>todas as partículas vivas, com teto global para o preview web continuar leve</summary>
public static class Particulas
{
    static Dictionary<string, ConfigParticulas> configs = new Dictionary<string, ConfigParticulas>();
    public static List<Particula> Vivas = new List<Particula>();
    public static List<Emissor> Emissores = new List<Emissor>();
    public static int Teto = 180;
    static Random r = new Random(3);

    public static ConfigParticulas Config(string nome)
    {
        ConfigParticulas c;
        if (!configs.TryGetValue(nome, out c)) { c = ConfigParticulas.Ler("assets/fx/" + nome + ".particles.json"); configs[nome] = c; }
        return c;
    }

    static float Rnd(float a, float b) { return a + (float)r.NextDouble() * (b - a); }

    public static void Limpar() { Vivas.Clear(); Emissores.Clear(); }

    /// <summary>rajada única: n partículas de uma vez</summary>
    public static void Rajada(string nome, Vector2 pos, int n, float dirExtra = 0f)
    {
        var c = Config(nome);
        for (int i = 0; i < n; i++) Nascer(c, pos, dirExtra, -1f);
    }

    public static Emissor Emitir(string nome, Vector2 pos)
    {
        var e = new Emissor();
        e.C = Config(nome);
        e.Pos = pos;
        Emissores.Add(e);
        return e;
    }

    static void Nascer(ConfigParticulas c, Vector2 o, float dirExtra, float areaX)
    {
        if (Vivas.Count >= Teto) return;
        var p = new Particula();
        p.C = c;
        float ax = areaX >= 0 ? areaX : c.AreaX;
        float x = o.X, y = o.Y;
        if (c.Area == "uniform") { x += Rnd(-ax, ax); y += Rnd(-c.AreaY, c.AreaY); }
        else if (c.Area == "ellipse") { double a = r.NextDouble() * Math.PI * 2; float k = (float)Math.Sqrt(r.NextDouble()); x += (float)Math.Cos(a) * ax * k; y += (float)Math.Sin(a) * c.AreaY * k; }
        else if (c.Area == "normal") { x += Rnd(-ax, ax) * 0.6f; y += Rnd(-c.AreaY, c.AreaY) * 0.6f; }
        p.X = x; p.Y = y; p.Ox = o.X; p.Oy = o.Y;
        double ang = (c.Direcao + dirExtra + Rnd(-c.Abertura / 2, c.Abertura / 2)) * Math.PI / 180.0;
        float v = Rnd(c.Vel0, c.Vel1);
        p.Vx = (float)Math.Cos(ang) * v; p.Vy = (float)Math.Sin(ang) * v;
        p.Vida = Rnd(c.Vida0, c.Vida1);
        p.Tam = 1f + Rnd(-c.VarTamanho, c.VarTamanho);
        p.Rot = Rnd(c.Rot0, c.Rot1) * (float)Math.PI / 180f;
        p.Giro = Rnd(c.Giro0, c.Giro1) * (float)Math.PI / 180f;
        p.Rad = Rnd(c.Rad0, c.Rad1); p.Tan = Rnd(c.Tan0, c.Tan1);
        Vivas.Add(p);
    }

    public static void Atualizar(float dt)
    {
        for (int i = Emissores.Count - 1; i >= 0; i--)
        {
            var e = Emissores[i];
            e.Tempo += dt;
            if (!e.Vivo || (e.C.VidaEmissor > 0 && e.Tempo > e.C.VidaEmissor)) { Emissores.RemoveAt(i); continue; }
            e.Acum += dt * e.C.Taxa * e.TaxaMult;
            while (e.Acum >= 1f) { e.Acum -= 1f; Nascer(e.C, e.Pos, 0f, e.AreaXExtra); }
        }
        for (int i = Vivas.Count - 1; i >= 0; i--)
        {
            var p = Vivas[i];
            p.Idade += dt;
            if (p.Idade >= p.Vida) { Vivas.RemoveAt(i); continue; }
            var c = p.C;
            float ax = c.Gravidade.X, ay = c.Gravidade.Y;
            if (p.Rad != 0 || p.Tan != 0)
            {
                float dx = p.X - p.Ox, dy = p.Y - p.Oy;
                float d = (float)Math.Sqrt(dx * dx + dy * dy);
                if (d > 0.01f) { dx /= d; dy /= d; ax += dx * p.Rad - dy * p.Tan; ay += dy * p.Rad + dx * p.Tan; }
            }
            p.Vx += ax * dt; p.Vy += ay * dt;
            if (c.Amortecer > 0) { float k = 1f / (1f + c.Amortecer * dt); p.Vx *= k; p.Vy *= k; }
            p.X += p.Vx * dt; p.Y += p.Vy * dt;
            p.Rot += p.Giro * dt;
        }
    }

    static Color CorEm(Color[] cs, float t)
    {
        if (cs.Length == 1) return cs[0];
        // passos de 1/8: poucas cores distintas (o preview web guarda um tingimento por cor)
        t = (float)Math.Floor(t * 8f) / 8f;
        float f = t * (cs.Length - 1);
        int i = Math.Min(cs.Length - 2, (int)f);
        return Color.Lerp(cs[i], cs[i + 1], f - i);
    }

    static float TamEm(float[] ts, float t)
    {
        if (ts.Length == 1) return ts[0];
        float f = t * (ts.Length - 1);
        int i = Math.Min(ts.Length - 2, (int)f);
        return MathHelper.Lerp(ts[i], ts[i + 1], f - i);
    }

    /// <summary>desenha as de mistura normal; as aditivas vão num segundo Begin (BlendState.Additive)</summary>
    public static void Desenhar(SpriteBatch sb, bool aditivas)
    {
        foreach (var p in Vivas)
        {
            var c = p.C;
            if (c.Somar != aditivas) continue;
            float t = p.Idade / p.Vida;
            float s = TamEm(c.Tamanhos, t) * p.Tam;
            if (s <= 0.05f) continue;
            sb.Draw(c.Tex, new Vector2((float)Math.Round(p.X), (float)Math.Round(p.Y)), null, CorEm(c.Cores, t), p.Rot, new Vector2(c.Tex.Width / 2f, c.Tex.Height / 2f), s, SpriteEffects.None, 0f);
        }
    }
}
