/**
 * Runtime C# comum às cenas geradas (Scenes/GameIdeScene.g.cs): nós, física simples,
 * tilemaps, partículas e animação de atlas. C# puro, sem dependências além do MonoGame,
 * e restrito ao subset que o preview web interpreta.
 */
export const SCENE_RUNTIME_PATH = 'Scenes/GameIdeScene.g.cs';

export function sceneRuntimeCs(ns: string): string {
  return `// Gerado pela GameIDE: runtime comum das cenas (física simples, tilemaps, partículas, animação).
// Não edite: é sobrescrito a cada geração de cena.
using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Audio;
using Microsoft.Xna.Framework.Content;
using Microsoft.Xna.Framework.Graphics;

namespace ${ns};

/// <summary>Objeto da cena. Position = pivô; Origin = pivô em fração (0..1) do tamanho.</summary>
public class SceneNode
{
    public string Id;
    public string Name;
    public Dictionary<string, object> Props = new Dictionary<string, object>();
    public Vector2 Position;
    public Vector2 Scale = Vector2.One;
    public float Rotation;
    public Vector2 Origin;
    public Color Tint = Color.White;
    public bool Visible = true;
    public Vector2 Size;
    public string[] Tags = new string[0];
    public Texture2D Texture;
    public Rectangle? Source;
    public SpriteEffects Effects = SpriteEffects.None;
    public SceneBody Body;
    // animação de atlas (.anim.json)
    public Rectangle[] Frames;
    public float Fps = 8f;
    /// <summary>0 = loop, 1 = once, 2 = pingpong</summary>
    public int Mode;
    public float AnimTime;
    public bool Playing = true;

    public bool HasTag(string tag) { foreach (var t in Tags) if (t == tag) return true; return false; }

    public void Play(Rectangle[] frames, float fps, int mode) { Frames = frames; Fps = fps; Mode = mode; AnimTime = 0; Playing = true; UpdateAnimation(0); }

    public void UpdateAnimation(float dt)
    {
        if (Frames == null || Frames.Length == 0 || !Playing) return;
        AnimTime += dt;
        int n = Frames.Length;
        int step = (int)(AnimTime * Fps);
        int i;
        if (n <= 1) i = 0;
        else if (Mode == 1) i = Math.Min(step, n - 1);
        else if (Mode == 0) i = step % n;
        else { int period = 2 * n - 2; int k = step % period; i = k < n ? k : period - k; }
        Source = Frames[i];
    }

    /// <summary>Sprite (imagem inteira ou frame de atlas).</summary>
    public void DrawSprite(SpriteBatch sb)
    {
        if (!Visible || Texture == null) return;
        Rectangle src = Source ?? Texture.Bounds;
        sb.Draw(Texture, Position, src, Tint, Rotation, new Vector2(src.Width * Origin.X, src.Height * Origin.Y), Scale, Effects, 0f);
    }

    /// <summary>Retângulo/círculo: textura (pixel ou círculo) esticada para Size.</summary>
    public void DrawShape(SpriteBatch sb)
    {
        if (!Visible || Texture == null) return;
        Vector2 s = Size * Scale / new Vector2(Texture.Width, Texture.Height);
        sb.Draw(Texture, Position, null, Tint, Rotation, new Vector2(Texture.Width * Origin.X, Texture.Height * Origin.Y), s, SpriteEffects.None, 0f);
    }
}

/// <summary>Corpo físico: caixa orientada (gira com o nó) ou círculo.</summary>
public class SceneBody
{
    public SceneNode Node;
    public bool IsStatic, IsKinematic, IsSensor, IsCircle;
    public float HalfW, HalfH, Radius;
    /// <summary>deslocamento do centro do colisor em relação ao pivô (já escalado)</summary>
    public Vector2 Offset;
    public Vector2 Velocity;
    public float Restitution;
    public float Friction = 0.5f;
    public int CategoryBits = 1, MaskBits = 65535;
    /// <summary>true quando apoiado em algo neste passo (normal apontando para cima)</summary>
    public bool Grounded;
    public bool IsDynamic => !IsStatic && !IsKinematic;
    public Vector2 Center => Node.Position + Rotate(Offset, Node.Rotation);

    public static Vector2 Rotate(Vector2 v, float a)
    {
        float c = (float)Math.Cos(a), s = (float)Math.Sin(a);
        return new Vector2(v.X * c - v.Y * s, v.X * s + v.Y * c);
    }
}

/// <summary>
/// Física simples: gravidade, corpos estáticos/dinâmicos/cinemáticos, caixas orientadas (SAT) e círculos.
/// Sem rotação dinâmica (corpos não giram com impactos), sem massa (pares dinâmicos dividem a correção).
/// </summary>
public class ScenePhysics
{
    public Vector2 Gravity;
    public List<SceneBody> Bodies = new List<SceneBody>();
    public int Iterations = 4;

    public SceneBody Add(SceneNode node, int kind, bool sensor, bool circle, float halfW, float halfH, float radius, float offX, float offY, float restitution, float friction)
    {
        return AddFiltered(node, kind, sensor, circle, halfW, halfH, radius, offX, offY, restitution, friction, 1, 65535);
    }

    public SceneBody AddFiltered(SceneNode node, int kind, bool sensor, bool circle, float halfW, float halfH, float radius, float offX, float offY, float restitution, float friction, int category, int mask)
    {
        var b = new SceneBody { Node = node, IsStatic = kind == 0, IsKinematic = kind == 2, IsSensor = sensor, IsCircle = circle, HalfW = halfW, HalfH = halfH, Radius = radius, Offset = new Vector2(offX, offY), Restitution = restitution, Friction = friction, CategoryBits = category, MaskBits = mask };
        if (node != null) node.Body = b;
        Bodies.Add(b);
        return b;
    }

    /// <summary>Caixa estática sem nó visível (ex.: tiles com colisão).</summary>
    public SceneBody AddStaticBox(float x, float y, float w, float h)
    {
        var n = new SceneNode { Name = "tile", Position = new Vector2(x + w / 2, y + h / 2), Visible = false };
        return Add(n, 0, false, false, w / 2, h / 2, 0, 0, 0, 0, 0.5f);
    }

    public void Step(float dt)
    {
        if (dt <= 0) return;
        if (dt > 0.05f) dt = 0.05f;
        foreach (var b in Bodies)
        {
            if (b.IsStatic) continue;
            if (b.IsDynamic) { b.Velocity += Gravity * dt; b.Grounded = false; }
            b.Node.Position += b.Velocity * dt;
        }
        for (int it = 0; it < Iterations; it++)
        {
            for (int i = 0; i < Bodies.Count; i++)
            {
                var a = Bodies[i];
                if (!a.IsDynamic || a.IsSensor) continue;
                for (int j = 0; j < Bodies.Count; j++)
                {
                    if (i == j) continue;
                    var b = Bodies[j];
                    if (b.IsSensor || (b.IsDynamic && j < i)) continue;
                    Vector2 n;
                    float depth;
                    if (!CanTouch(a, b) || !Collide(a, b, out n, out depth)) continue;
                    Resolve(a, b, n, depth);
                }
            }
        }
    }

    public static bool CanTouch(SceneBody a, SceneBody b)
    {
        return (a.MaskBits & b.CategoryBits) != 0 && (b.MaskBits & a.CategoryBits) != 0;
    }

    /// <summary>Sobreposição entre corpos que podem interagir (inclui sensores).</summary>
    public bool Overlaps(SceneBody a, SceneBody b)
    {
        Vector2 n;
        float d;
        return CanTouch(a, b) && Collide(a, b, out n, out d);
    }

    void Resolve(SceneBody a, SceneBody b, Vector2 n, float depth)
    {
        float e = Math.Max(a.Restitution, b.Restitution);
        if (b.IsDynamic)
        {
            a.Node.Position += n * (depth / 2);
            b.Node.Position -= n * (depth / 2);
            float rel = Vector2.Dot(a.Velocity - b.Velocity, n);
            if (rel < 0)
            {
                Vector2 imp = n * (-(1 + e) * rel / 2);
                a.Velocity += imp;
                b.Velocity -= imp;
            }
            if (n.Y > 0.5f) b.Grounded = true;
        }
        else
        {
            a.Node.Position += n * depth;
            float vn = Vector2.Dot(a.Velocity - b.Velocity, n);
            if (vn < 0)
            {
                a.Velocity -= n * ((1 + e) * vn);
                Vector2 vt = a.Velocity - n * Vector2.Dot(a.Velocity, n);
                float k = MathHelper.Clamp((a.Friction + b.Friction) * 0.5f * 0.15f, 0f, 1f);
                a.Velocity -= vt * k;
            }
        }
        if (n.Y < -0.5f) a.Grounded = true;
    }

    /// <summary>normal aponta de b para a; depth = penetração</summary>
    public static bool Collide(SceneBody a, SceneBody b, out Vector2 normal, out float depth)
    {
        normal = Vector2.Zero;
        depth = 0;
        if (a.IsCircle && b.IsCircle)
        {
            Vector2 d = a.Center - b.Center;
            float dist = d.Length();
            float r = a.Radius + b.Radius;
            if (dist >= r) return false;
            normal = dist > 0.0001f ? d / dist : new Vector2(0, -1);
            depth = r - dist;
            return true;
        }
        if (a.IsCircle) return CircleBox(a, b, out normal, out depth);
        if (b.IsCircle)
        {
            bool hit = CircleBox(b, a, out normal, out depth);
            normal = -normal;
            return hit;
        }
        return BoxBox(a, b, out normal, out depth);
    }

    static bool CircleBox(SceneBody c, SceneBody box, out Vector2 normal, out float depth)
    {
        normal = Vector2.Zero;
        depth = 0;
        float rot = box.Node.Rotation;
        Vector2 local = SceneBody.Rotate(c.Center - box.Center, -rot);
        Vector2 closest = new Vector2(MathHelper.Clamp(local.X, -box.HalfW, box.HalfW), MathHelper.Clamp(local.Y, -box.HalfH, box.HalfH));
        Vector2 d = local - closest;
        float dist = d.Length();
        Vector2 nl;
        if (dist < 0.0001f)
        {
            float px = box.HalfW - Math.Abs(local.X);
            float py = box.HalfH - Math.Abs(local.Y);
            if (px < py) { nl = new Vector2(local.X < 0 ? -1 : 1, 0); depth = px + c.Radius; }
            else { nl = new Vector2(0, local.Y < 0 ? -1 : 1); depth = py + c.Radius; }
        }
        else
        {
            if (dist >= c.Radius) return false;
            nl = d / dist;
            depth = c.Radius - dist;
        }
        normal = SceneBody.Rotate(nl, rot);
        return true;
    }

    static bool BoxBox(SceneBody a, SceneBody b, out Vector2 normal, out float depth)
    {
        normal = Vector2.Zero;
        depth = float.MaxValue;
        Vector2[] axes = { SceneBody.Rotate(Vector2.UnitX, a.Node.Rotation), SceneBody.Rotate(Vector2.UnitY, a.Node.Rotation), SceneBody.Rotate(Vector2.UnitX, b.Node.Rotation), SceneBody.Rotate(Vector2.UnitY, b.Node.Rotation) };
        Vector2 ca = a.Center;
        Vector2 cb = b.Center;
        foreach (var ax in axes)
        {
            float dist = Vector2.Dot(ca - cb, ax);
            float overlap = Extent(a, ax) + Extent(b, ax) - Math.Abs(dist);
            if (overlap <= 0) return false;
            if (overlap < depth) { depth = overlap; normal = dist < 0 ? -ax : ax; }
        }
        return true;
    }

    static float Extent(SceneBody b, Vector2 axis)
    {
        Vector2 ux = SceneBody.Rotate(Vector2.UnitX, b.Node.Rotation);
        Vector2 uy = SceneBody.Rotate(Vector2.UnitY, b.Node.Rotation);
        return b.HalfW * Math.Abs(Vector2.Dot(ux, axis)) + b.HalfH * Math.Abs(Vector2.Dot(uy, axis));
    }
}

public class SceneTileset
{
    public Texture2D Texture;
    public int FirstGid, Columns, TileCount, TileW, TileH, Margin, Spacing;
}

public class SceneTileLayer
{
    public int[] Data;
    public float Opacity = 1f;
}

/// <summary>Tilemap (.tilemap.json). Desenha só os tiles visíveis. Rotação do objeto é ignorada.</summary>
public class SceneTilemap
{
    public SceneNode Node;
    public int Width, Height, TileW, TileH;
    public List<SceneTileset> Tilesets = new List<SceneTileset>();
    public List<SceneTileLayer> Layers = new List<SceneTileLayer>();

    public static int[] Parse(string csv)
    {
        var parts = csv.Split(',');
        var r = new int[parts.Length];
        for (int i = 0; i < parts.Length; i++) r[i] = int.Parse(parts[i]);
        return r;
    }

    SceneTileset TilesetFor(int gid)
    {
        SceneTileset best = null;
        foreach (var ts in Tilesets) if (gid >= ts.FirstGid && (best == null || ts.FirstGid > best.FirstGid)) best = ts;
        return best != null && gid < best.FirstGid + best.TileCount ? best : null;
    }

    /// <summary>view = área visível em coordenadas do mundo</summary>
    public void Draw(SpriteBatch sb, Rectangle view)
    {
        if (!Node.Visible) return;
        float tw = TileW * Node.Scale.X;
        float th = TileH * Node.Scale.Y;
        float left = Node.Position.X - Width * tw * Node.Origin.X;
        float top = Node.Position.Y - Height * th * Node.Origin.Y;
        int x0 = Math.Max(0, (int)Math.Floor((view.Left - left) / tw));
        int y0 = Math.Max(0, (int)Math.Floor((view.Top - top) / th));
        int x1 = Math.Min(Width - 1, (int)Math.Floor((view.Right - left) / tw));
        int y1 = Math.Min(Height - 1, (int)Math.Floor((view.Bottom - top) / th));
        foreach (var layer in Layers)
        {
            Color c = Node.Tint * layer.Opacity;
            for (int y = y0; y <= y1; y++)
            {
                for (int x = x0; x <= x1; x++)
                {
                    int gid = layer.Data[y * Width + x] & 0x1FFFFFFF;
                    if (gid == 0) continue;
                    var ts = TilesetFor(gid);
                    if (ts == null) continue;
                    int local = gid - ts.FirstGid;
                    var src = new Rectangle(ts.Margin + (local % ts.Columns) * (ts.TileW + ts.Spacing), ts.Margin + (local / ts.Columns) * (ts.TileH + ts.Spacing), ts.TileW, ts.TileH);
                    sb.Draw(ts.Texture, new Vector2(left + x * tw, top + y * th), src, c, 0f, Vector2.Zero, Node.Scale, SpriteEffects.None, 0f);
                }
            }
        }
    }
}

public class SceneParticle
{
    public Vector2 P, V;
    public float Age, Life, Size, Rot, Spin, Rad, Tan;
}

/// <summary>Emissor de partículas (.particles.json) com a mesma semântica do editor de partículas.</summary>
public class SceneEmitter
{
    static readonly Random Rng = new Random();
    public SceneNode Node;
    public Texture2D Texture;
    public bool Additive;
    public bool Emitting = true;
    public int MaxParticles = 400;
    public float EmissionRate = 60, EmitterLifetime = -1;
    public float LifeMin, LifeMax, SpeedMin, SpeedMax, Direction, Spread;
    public Vector2 Gravity;
    public float RadMin, RadMax, TanMin, TanMax, Damping, SizeVariation, RotMin, RotMax, SpinMin, SpinMax;
    /// <summary>0 nenhuma, 1 uniforme, 2 normal, 3 elipse</summary>
    public int Area;
    public float AreaX, AreaY;
    public float[] Sizes = { 1f };
    /// <summary>RGBA 0..1 (não pré-multiplicado), 4 valores por cor</summary>
    public float[] Colors = { 1f, 1f, 1f, 1f };
    public List<SceneParticle> Particles = new List<SceneParticle>();
    float _acc, _t;

    static float R(float a, float b) => a + (float)Rng.NextDouble() * (b - a);
    static float Gauss() { double u = 1 - Rng.NextDouble(), v = Rng.NextDouble(); return (float)(Math.Sqrt(-2 * Math.Log(u)) * Math.Cos(2 * Math.PI * v)); }

    public bool Finished => EmitterLifetime >= 0 && _t > EmitterLifetime && Particles.Count == 0;
    public void Restart() { _t = 0; _acc = 0; Particles.Clear(); }

    void Spawn(Vector2 o)
    {
        float x = o.X, y = o.Y;
        if (Area == 1) { x += R(-1, 1) * AreaX; y += R(-1, 1) * AreaY; }
        else if (Area == 2) { x += Gauss() * AreaX; y += Gauss() * AreaY; }
        else if (Area == 3) { float t = R(0, MathHelper.TwoPi); float r = (float)Math.Sqrt(Rng.NextDouble()); x += (float)Math.Cos(t) * AreaX * r; y += (float)Math.Sin(t) * AreaY * r; }
        float ang = MathHelper.ToRadians(Direction + R(-0.5f, 0.5f) * Spread);
        float sp = R(SpeedMin, SpeedMax);
        Particles.Add(new SceneParticle { P = new Vector2(x, y), V = new Vector2((float)Math.Cos(ang) * sp, (float)Math.Sin(ang) * sp), Life = Math.Max(0.01f, R(LifeMin, LifeMax)), Size = 1 - (float)Rng.NextDouble() * SizeVariation, Rot = MathHelper.ToRadians(R(RotMin, RotMax)), Spin = MathHelper.ToRadians(R(SpinMin, SpinMax)), Rad = R(RadMin, RadMax), Tan = R(TanMin, TanMax) });
    }

    public void Update(float dt)
    {
        _t += dt;
        Vector2 o = Node.Position;
        bool alive = EmitterLifetime < 0 || _t <= EmitterLifetime;
        if (Emitting && alive)
        {
            _acc += dt * EmissionRate;
            while (_acc >= 1) { _acc -= 1; if (Particles.Count < MaxParticles) Spawn(o); }
        }
        float damp = 1f / (1f + dt * Damping);
        for (int i = Particles.Count - 1; i >= 0; i--)
        {
            var p = Particles[i];
            p.Age += dt;
            if (p.Age >= p.Life) { Particles.RemoveAt(i); continue; }
            Vector2 d = p.P - o;
            float len = d.Length();
            if (len < 0.0001f) len = 1;
            d /= len;
            p.V += new Vector2(Gravity.X + d.X * p.Rad - d.Y * p.Tan, Gravity.Y + d.Y * p.Rad + d.X * p.Tan) * dt;
            p.V *= damp;
            p.P += p.V * dt;
            p.Rot += p.Spin * dt;
        }
    }

    static float Lerp1(float[] v, float t)
    {
        if (v.Length == 1) return v[0];
        float f = t * (v.Length - 1);
        int i = Math.Min(v.Length - 2, (int)Math.Floor(f));
        return v[i] + (v[i + 1] - v[i]) * (f - i);
    }

    Color ColorAt(float t)
    {
        int n = Colors.Length / 4;
        float r, g, b, a;
        if (n == 1) { r = Colors[0]; g = Colors[1]; b = Colors[2]; a = Colors[3]; }
        else
        {
            float f = t * (n - 1);
            int i = Math.Min(n - 2, (int)Math.Floor(f));
            float k = f - i;
            r = MathHelper.Lerp(Colors[i * 4], Colors[i * 4 + 4], k);
            g = MathHelper.Lerp(Colors[i * 4 + 1], Colors[i * 4 + 5], k);
            b = MathHelper.Lerp(Colors[i * 4 + 2], Colors[i * 4 + 6], k);
            a = MathHelper.Lerp(Colors[i * 4 + 3], Colors[i * 4 + 7], k);
        }
        a *= Node.Tint.A / 255f;
        // AlphaBlend usa cor pré-multiplicada; Additive (SourceAlpha, One) usa cor reta
        return Additive ? new Color(r, g, b, a) : new Color(r * a, g * a, b * a, a);
    }

    /// <summary>Desenha dentro de um Begin/End já aberto (use BlendState.Additive quando Additive).</summary>
    public void Draw(SpriteBatch sb)
    {
        if (!Node.Visible || Texture == null) return;
        Vector2 center = new Vector2(Texture.Width / 2f, Texture.Height / 2f);
        foreach (var p in Particles)
        {
            float t = p.Age / p.Life;
            sb.Draw(Texture, p.P, null, ColorAt(t), p.Rot, center, Lerp1(Sizes, t) * p.Size, SpriteEffects.None, 0f);
        }
    }
}

/// <summary>Carregamento de assets e texturas geradas.</summary>
public static class SceneAssets
{
    /// <summary>contentName != null: pipeline (Content.mgcb); senão lê o arquivo cru (Texture2D.FromFile).</summary>
    public static Texture2D Texture(ContentManager content, GraphicsDevice gd, string contentName, string rawPath)
    {
        if (contentName != null) return content.Load<Texture2D>(contentName);
        return Texture2D.FromFile(gd, rawPath);
    }

    public static SoundEffect Sound(ContentManager content, string contentName, string rawPath)
    {
        if (contentName != null) return content.Load<SoundEffect>(contentName);
        return SoundEffect.FromFile(rawPath);
    }

    public static Texture2D Pixel(GraphicsDevice gd)
    {
        var t = new Texture2D(gd, 1, 1);
        t.SetData(new[] { Color.White });
        return t;
    }

    /// <summary>Círculo branco cheio de diâmetro d (borda suavizada em 1px).</summary>
    public static Texture2D Circle(GraphicsDevice gd, int d)
    {
        var data = new Color[d * d];
        float r = d / 2f;
        for (int y = 0; y < d; y++)
            for (int x = 0; x < d; x++)
            {
                float dx = x + 0.5f - r, dy = y + 0.5f - r;
                float a = MathHelper.Clamp(r - (float)Math.Sqrt(dx * dx + dy * dy), 0f, 1f);
                data[y * d + x] = Color.White * a;
            }
        var t = new Texture2D(gd, d, d);
        t.SetData(data);
        return t;
    }

    /// <summary>Textura padrão de partícula: brilho suave ou quadrado (pixel).</summary>
    public static Texture2D Particle(GraphicsDevice gd, bool pixel)
    {
        int d = 32;
        var data = new Color[d * d];
        for (int y = 0; y < d; y++)
            for (int x = 0; x < d; x++)
            {
                float a;
                if (pixel) a = x >= 8 && x < 24 && y >= 8 && y < 24 ? 1f : 0f;
                else
                {
                    float dist = (float)Math.Sqrt((x + 0.5f - 16) * (x + 0.5f - 16) + (y + 0.5f - 16) * (y + 0.5f - 16)) / 16f;
                    a = dist >= 1 ? 0f : dist < 0.5f ? 1f - dist * 0.8f : 0.6f * (1f - (dist - 0.5f) * 2f);
                }
                data[y * d + x] = Color.White * a;
            }
        var t = new Texture2D(gd, d, d);
        t.SetData(data);
        return t;
    }
}
`;
}
