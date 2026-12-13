import type { ExtensionContext } from '../../core/types';
import { h, icon } from '../../ui/dom';

/**
 * Runtime loaders: small self-contained modules the game ships, which read a
 * `.scene.json` (or the object layer of a `.tilemap.json`) while the game runs.
 * They complement the code generators: a world with many rooms loads each room's
 * data on demand instead of compiling one scene class per room.
 *
 * Lua (LÖVE and Solar2D, and plain Lua): lib/gameide_scene.lua
 * C# (MonoGame):                         GameIDE/SceneData.cs  (namespace GameIDE)
 */

export const LUA_LOADER_PATH = 'lib/gameide_scene.lua';
export const CS_LOADER_PATH = 'GameIDE/SceneData.cs';

export type LoaderLang = 'lua' | 'csharp';

export function loaderLang(ctx: ExtensionContext): LoaderLang | null {
  const ext = ctx.project.framework?.sourceExtensions[0]?.toLowerCase();
  if (ext === '.lua') return 'lua';
  if (ext === '.cs') return 'csharp';
  return null;
}

export function loaderPath(lang: LoaderLang): string { return lang === 'lua' ? LUA_LOADER_PATH : CS_LOADER_PATH; }

export async function installLoader(ctx: ExtensionContext, lang: LoaderLang): Promise<string> {
  const path = loaderPath(lang);
  await ctx.fs.write(ctx.project.abs(path), lang === 'lua' ? LUA_LOADER : CS_LOADER);
  return path;
}

/** usage snippet for a scene (or tilemap) path */
export function loaderUsage(lang: LoaderLang, dataPath: string, tilemapLayer?: string): string {
  const isMap = /\.tilemap\.json$/i.test(dataPath);
  if (lang === 'lua') {
    const load = isMap
      ? `local sala = Cena.fromTilemap("${dataPath}", "${tilemapLayer ?? 'Entidades'}")`
      : `local sala = Cena.load("${dataPath}")`;
    return `local Cena = require("lib.gameide_scene")
${load}

for _, e in ipairs(sala.entities) do       -- todas, já em coordenadas do mundo
  -- e.name, e.type, e.x, e.y, e.w, e.h, e.rotation, e.props, e.tags, e.layer
  if e.props.tipo == "porta" then
    -- criar a porta do seu jogo aqui
  end
end

local jogador = sala:find("Jogador")        -- por nome
local inimigos = sala:withTag("inimigo")    -- por tag
local portas = sala:withProp("tipo", "porta")`;
  }
  const load = isMap
    ? `var sala = SceneData.FromTilemap("${dataPath}", "${tilemapLayer ?? 'Entidades'}");`
    : `var sala = SceneData.Load("${dataPath}");`;
  return `using GameIDE;   // ${CS_LOADER_PATH}

${load}
foreach (var e in sala.Entities)        // todas, já em coordenadas do mundo
{
    // e.Name, e.Type, e.X, e.Y, e.Width, e.Height, e.Rotation, e.Props, e.Tags, e.Layer
    if (e.GetString("tipo") == "porta") { /* criar a porta */ }
}
var jogador = sala.Find("Jogador");
var velocidade = jogador != null ? jogador.GetFloat("velocidade", 120f) : 120f;`;
}

/* ===================================================================== Lua */

export const LUA_LOADER = String.raw`-- gameide_scene.lua — gerado pela GameIDE (editor de cenas). Pode copiar e editar.
-- Lê .scene.json (e a camada de objetos de .tilemap.json) em tempo de execução.
-- Funciona no LÖVE, no Solar2D e em Lua puro. Sem dependências.
--
--   local Cena = require("lib.gameide_scene")
--   local sala = Cena.load("rooms/sala01.scene.json")
--   for _, e in ipairs(sala.entities) do print(e.name, e.type, e.x, e.y, e.props.tipo) end
--   sala:find("Jogador")  sala:byId(id)  sala:withTag("inimigo")  sala:ofType("sprite")  sala:withProp("tipo", "porta")
--   local mapa = Cena.fromTilemap("maps/bosque.tilemap.json", "Entidades")   -- mesma forma
--
-- Entidade (coordenadas do MUNDO, filhos já compostos com o pai):
--   id, name, type, x, y (pivô), left, top (canto da caixa sem rotação), w, h (tamanho já escalado),
--   rotation (graus), scaleX, scaleY, originX, originY, opacity, visible, color = {r,g,b,a} (0..1),
--   tags, props, sprite, text, tilemap, emitter, collider, script, layer (nome), parent, children,
--   localX, localY (relativos ao pai), raw (objeto original do JSON)

local M = {}

-------------------------------------------------------------------------- JSON
local function decodeJSON(s)
  local i = 1
  local function err(msg) error("JSON inválido (" .. msg .. ") na posição " .. i, 0) end
  local function ws() i = s:find("[^ \t\r\n]", i) or #s + 1 end
  local value
  local function str()
    i = i + 1
    local out, start = {}, i
    while true do
      local c = s:sub(i, i)
      if c == "" then err("texto sem fim") end
      if c == '"' then out[#out + 1] = s:sub(start, i - 1); i = i + 1; break end
      if c == "\\" then
        out[#out + 1] = s:sub(start, i - 1)
        local e = s:sub(i + 1, i + 1)
        local map = { b = "\b", f = "\f", n = "\n", r = "\r", t = "\t", ['"'] = '"', ["\\"] = "\\", ["/"] = "/" }
        if e == "u" then
          local cp = tonumber(s:sub(i + 2, i + 5), 16) or 63
          i = i + 6
          if cp >= 0xD800 and cp <= 0xDBFF and s:sub(i, i + 1) == "\\u" then
            local lo = tonumber(s:sub(i + 2, i + 5), 16) or 0
            cp = 0x10000 + (cp - 0xD800) * 0x400 + (lo - 0xDC00); i = i + 6
          end
          if cp < 0x80 then out[#out + 1] = string.char(cp)
          elseif cp < 0x800 then out[#out + 1] = string.char(0xC0 + math.floor(cp / 64), 0x80 + cp % 64)
          elseif cp < 0x10000 then out[#out + 1] = string.char(0xE0 + math.floor(cp / 4096), 0x80 + math.floor(cp / 64) % 64, 0x80 + cp % 64)
          else out[#out + 1] = string.char(0xF0 + math.floor(cp / 262144), 0x80 + math.floor(cp / 4096) % 64, 0x80 + math.floor(cp / 64) % 64, 0x80 + cp % 64) end
        else
          out[#out + 1] = map[e] or e; i = i + 2
        end
        start = i
      else
        i = i + 1
      end
    end
    return table.concat(out)
  end
  function value()
    ws()
    local c = s:sub(i, i)
    if c == "{" then
      local t = {}; i = i + 1; ws()
      if s:sub(i, i) == "}" then i = i + 1; return t end
      while true do
        ws(); if s:sub(i, i) ~= '"' then err("esperava chave") end
        local k = str(); ws()
        if s:sub(i, i) ~= ":" then err("esperava ':'") end
        i = i + 1
        t[k] = value(); ws()
        local d = s:sub(i, i); i = i + 1
        if d == "}" then return t elseif d ~= "," then err("esperava ',' ou '}'") end
      end
    elseif c == "[" then
      local t = {}; i = i + 1; ws()
      if s:sub(i, i) == "]" then i = i + 1; return t end
      while true do
        t[#t + 1] = value(); ws()
        local d = s:sub(i, i); i = i + 1
        if d == "]" then return t elseif d ~= "," then err("esperava ',' ou ']'") end
      end
    elseif c == '"' then return str()
    elseif s:sub(i, i + 3) == "true" then i = i + 4; return true
    elseif s:sub(i, i + 4) == "false" then i = i + 5; return false
    elseif s:sub(i, i + 3) == "null" then i = i + 4; return nil
    else
      local num = s:match("^-?%d+%.?%d*[eE]?[-+]?%d*", i)
      if not num or num == "" then err("valor inesperado '" .. c .. "'") end
      i = i + #num
      return tonumber(num)
    end
  end
  local v = value()
  return v
end
M.decodeJSON = decodeJSON

-------------------------------------------------------------------- arquivos
local function readFile(path)
  if love and love.filesystem and love.filesystem.read then
    local data = love.filesystem.read(path)
    if data then return data end
  end
  local full = path
  if system and system.pathForFile then full = system.pathForFile(path, system.ResourceDirectory) or path end
  local f = io.open(full, "r")
  if not f then return nil, "arquivo não encontrado: " .. tostring(path) end
  local data = f:read("*a"); f:close()
  return data
end
M.readFile = readFile

----------------------------------------------------------------------- cores
local function color(hex)
  if type(hex) ~= "string" then return { 1, 1, 1, 1 } end
  local h = hex:gsub("#", "")
  local function c(a) local v = tonumber(h:sub(a, a + 1), 16); return v and v / 255 or 1 end
  return { c(1), c(3), c(5), #h >= 8 and c(7) or 1 }
end
M.color = color

----------------------------------------------------------------- consultas
local Scene = {}
Scene.__index = Scene
function Scene:find(name) for _, e in ipairs(self.entities) do if e.name == name then return e end end end
function Scene:byId(id) return self.ids[id] end
function Scene:withTag(tag)
  local out = {}
  for _, e in ipairs(self.entities) do for _, t in ipairs(e.tags) do if t == tag then out[#out + 1] = e; break end end end
  return out
end
function Scene:ofType(kind)
  local out = {}
  for _, e in ipairs(self.entities) do if e.type == kind then out[#out + 1] = e end end
  return out
end
function Scene:withProp(key, value)
  local out = {}
  for _, e in ipairs(self.entities) do
    local v = e.props[key]
    if v ~= nil and (value == nil or v == value) then out[#out + 1] = e end
  end
  return out
end
function Scene:layer(name) for _, l in ipairs(self.layers) do if l.name == name then return l end end end

------------------------------------------------------------------- .scene.json
local function entity(o, parent, layer, scene)
  local lx, ly = o.x or 0, o.y or 0
  local rot, sx, sy = o.rotation or 0, o.scaleX or 1, o.scaleY or 1
  local x, y = lx, ly
  if parent then
    local r = math.rad(parent.rotation)
    local px, py = lx * parent.scaleX, ly * parent.scaleY
    x = parent.x + px * math.cos(r) - py * math.sin(r)
    y = parent.y + px * math.sin(r) + py * math.cos(r)
    rot, sx, sy = parent.rotation + rot, parent.scaleX * sx, parent.scaleY * sy
  end
  local w, h = (o.width or 0) * math.abs(sx), (o.height or 0) * math.abs(sy)
  local e = {
    id = o.id, name = o.name or "", type = o.type or "empty",
    x = x, y = y, localX = lx, localY = ly, rotation = rot, scaleX = sx, scaleY = sy,
    originX = o.originX or 0.5, originY = o.originY or 0.5, w = w, h = h,
    left = x - (o.originX or 0.5) * w, top = y - (o.originY or 0.5) * h,
    opacity = (o.opacity or 1) * (parent and parent.opacity or layer.opacity or 1),
    visible = o.visible ~= false and (parent == nil or parent.visible),
    color = color(o.color), tags = o.tags or {}, props = o.props or {},
    sprite = o.sprite, text = o.text, tilemap = o.tilemap and o.tilemap.asset, emitter = o.emitter and o.emitter.asset,
    collider = o.collider, script = o.script, layer = layer.name, parent = parent, children = {}, raw = o,
  }
  scene.entities[#scene.entities + 1] = e
  layer.entities[#layer.entities + 1] = e
  if e.id then scene.ids[e.id] = e end
  if parent then parent.children[#parent.children + 1] = e end
  for _, c in ipairs(o.children or {}) do entity(c, e, layer, scene) end
  return e
end

--- monta a cena a partir de uma tabela já decodificada
function M.fromData(d)
  local scene = setmetatable({
    name = d.name, width = d.width or 0, height = d.height or 0, background = color(d.background),
    gravity = d.gravity or { x = 0, y = 980 }, camera = d.camera or {}, layers = {}, entities = {}, ids = {}, raw = d,
  }, Scene)
  for _, l in ipairs(d.layers or {}) do
    local layer = { id = l.id, name = l.name, visible = l.visible ~= false, locked = l.locked, opacity = l.opacity or 1,
      parallaxX = l.parallaxX or 1, parallaxY = l.parallaxY or 1, entities = {} }
    scene.layers[#scene.layers + 1] = layer
    for _, o in ipairs(l.objects or {}) do entity(o, nil, layer, scene) end
  end
  return scene
end

function M.load(path)
  local text, e = readFile(path)
  if not text then error(e, 2) end
  return M.fromData(decodeJSON(text))
end

-------------------------------------------------------- .tilemap.json (objetos)
--- layerName: nome da camada de objetos (nil = todas as camadas de objetos)
function M.fromTilemap(path, layerName)
  local text, e = readFile(path)
  if not text then error(e, 2) end
  local m = decodeJSON(text)
  local tw, th = m.tileWidth or m.tilewidth or 16, m.tileHeight or m.tileheight or 16
  local scene = setmetatable({ name = path, width = (m.width or 0) * tw, height = (m.height or 0) * th,
    tileWidth = tw, tileHeight = th, layers = {}, entities = {}, ids = {}, raw = m }, Scene)
  for _, l in ipairs(m.layers or {}) do
    if (l.type == "object" or l.type == "objectgroup") and (layerName == nil or l.name == layerName) then
      local layer = { id = l.id, name = l.name, visible = l.visible ~= false, opacity = l.opacity or 1, entities = {} }
      scene.layers[#scene.layers + 1] = layer
      for _, o in ipairs(l.objects or {}) do
        local props = {}
        if type(o.properties) == "table" then
          if o.properties[1] and o.properties[1].name then for _, p in ipairs(o.properties) do props[p.name] = p.value end -- Tiled .tmj
          else props = o.properties end
        end
        local w, h = o.width or 0, o.height or 0
        local ent = { id = o.id, name = o.name or "", type = o.type or o.class or "", x = o.x or 0, y = o.y or 0,
          left = o.x or 0, top = o.y or 0, w = w, h = h, cx = (o.x or 0) + w / 2, cy = (o.y or 0) + h / 2,
          rotation = o.rotation or 0, scaleX = 1, scaleY = 1, originX = 0, originY = 0, opacity = 1, visible = o.visible ~= false,
          tags = { o.type or o.class }, props = props, layer = l.name, children = {}, raw = o }
        scene.entities[#scene.entities + 1] = ent
        layer.entities[#layer.entities + 1] = ent
        if ent.id then scene.ids[ent.id] = ent end
      end
    end
  end
  return scene
end

return M
`;

/* ====================================================================== C# */

export const CS_LOADER = String.raw`// SceneData.cs — gerado pela GameIDE (editor de cenas). Pode copiar e editar.
// Lê .scene.json (e a camada de objetos de .tilemap.json) em tempo de execução,
// sem System.Text.Json: roda igual no .NET e no preview web da IDE.
//
//   using GameIDE;
//   var sala = SceneData.Load("rooms/sala01.scene.json");      // TitleContainer (caminho relativo ao jogo)
//   foreach (var e in sala.Entities) { e.Name, e.Type, e.X, e.Y, e.GetString("tipo") ... }
//   var mapa = SceneData.FromTilemap("maps/bosque.tilemap.json", "Entidades");
//
// Entidades em coordenadas do MUNDO (filhos já compostos com o pai). X/Y = pivô;
// Left/Top = canto da caixa sem rotação; Width/Height já escalados; Rotation em graus.
// Props guarda o texto de cada valor; use GetString/GetFloat/GetInt/GetBool.
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Microsoft.Xna.Framework;

namespace GameIDE;

public enum JsonKind { Null, Bool, Number, String, Array, Object }

public class JsonNode
{
    public JsonKind Kind;
    public double Number;
    public string Text = "";
    public bool Flag;
    public List<JsonNode> Items = new List<JsonNode>();
    public Dictionary<string, JsonNode> Fields = new Dictionary<string, JsonNode>();
    public List<string> Keys = new List<string>();
    public static readonly JsonNode Null = new JsonNode();

    public JsonNode Get(string key)
    {
        if (Kind == JsonKind.Object && Fields.ContainsKey(key)) return Fields[key];
        return Null;
    }
    public bool Has(string key) { return Kind == JsonKind.Object && Fields.ContainsKey(key); }
    public float AsFloat(float def) { return Kind == JsonKind.Number ? (float)Number : def; }
    public int AsInt(int def) { return Kind == JsonKind.Number ? (int)Math.Round(Number) : def; }
    public bool AsBool(bool def) { return Kind == JsonKind.Bool ? Flag : def; }
    public string AsString(string def) { return Kind == JsonKind.String ? Text : def; }
    /// <summary>valor como texto (números em formato invariante)</summary>
    public string Raw()
    {
        if (Kind == JsonKind.String) return Text;
        if (Kind == JsonKind.Bool) return Flag ? "true" : "false";
        if (Kind == JsonKind.Number) return Json.FormatNumber(Number);
        return "";
    }
}

public static class Json
{
    public static JsonNode Parse(string s)
    {
        int i = 0;
        var v = Value(s, ref i);
        return v;
    }

    static void Ws(string s, ref int i)
    {
        while (i < s.Length && (s[i] == ' ' || s[i] == '\t' || s[i] == '\r' || s[i] == '\n')) i++;
    }

    static JsonNode Value(string s, ref int i)
    {
        Ws(s, ref i);
        if (i >= s.Length) return JsonNode.Null;
        char c = s[i];
        if (c == '{')
        {
            var o = new JsonNode(); o.Kind = JsonKind.Object; i++;
            Ws(s, ref i);
            if (i < s.Length && s[i] == '}') { i++; return o; }
            while (i < s.Length)
            {
                Ws(s, ref i);
                string key = Str(s, ref i);
                Ws(s, ref i);
                i++; // ':'
                var val = Value(s, ref i);
                if (!o.Fields.ContainsKey(key)) o.Keys.Add(key);
                o.Fields[key] = val;
                Ws(s, ref i);
                if (i < s.Length && s[i] == ',') { i++; continue; }
                i++; // '}'
                break;
            }
            return o;
        }
        if (c == '[')
        {
            var a = new JsonNode(); a.Kind = JsonKind.Array; i++;
            Ws(s, ref i);
            if (i < s.Length && s[i] == ']') { i++; return a; }
            while (i < s.Length)
            {
                a.Items.Add(Value(s, ref i));
                Ws(s, ref i);
                if (i < s.Length && s[i] == ',') { i++; continue; }
                i++; // ']'
                break;
            }
            return a;
        }
        if (c == '"') { var t = new JsonNode(); t.Kind = JsonKind.String; t.Text = Str(s, ref i); return t; }
        if (s.Length - i >= 4 && s.Substring(i, 4) == "true") { i += 4; var b = new JsonNode(); b.Kind = JsonKind.Bool; b.Flag = true; return b; }
        if (s.Length - i >= 5 && s.Substring(i, 5) == "false") { i += 5; var b = new JsonNode(); b.Kind = JsonKind.Bool; b.Flag = false; return b; }
        if (s.Length - i >= 4 && s.Substring(i, 4) == "null") { i += 4; return JsonNode.Null; }
        int start = i;
        while (i < s.Length && "+-0123456789.eE".IndexOf(s[i]) >= 0) i++;
        var n = new JsonNode(); n.Kind = JsonKind.Number; n.Number = ParseNumber(s.Substring(start, i - start));
        return n;
    }

    static string Str(string s, ref int i)
    {
        var sb = new StringBuilder();
        i++; // opening quote
        while (i < s.Length)
        {
            char c = s[i];
            if (c == '"') { i++; break; }
            if (c == '\\' && i + 1 < s.Length)
            {
                char e = s[i + 1];
                if (e == 'u' && i + 5 < s.Length)
                {
                    sb.Append((char)Hex(s.Substring(i + 2, 4)));
                    i += 6;
                    continue;
                }
                if (e == 'n') sb.Append('\n');
                else if (e == 't') sb.Append('\t');
                else if (e == 'r') sb.Append('\r');
                else if (e == 'b') sb.Append('\b');
                else if (e == 'f') sb.Append('\f');
                else sb.Append(e);
                i += 2;
                continue;
            }
            sb.Append(c);
            i++;
        }
        return sb.ToString();
    }

    /// <summary>inteiro hexadecimal (sem Convert: roda também no preview web)</summary>
    public static int Hex(string t)
    {
        int v = 0;
        foreach (char c in t)
        {
            int d = c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : 0;
            v = v * 16 + d;
        }
        return v;
    }

    /// <summary>número invariante (independe da cultura do sistema)</summary>
    public static double ParseNumber(string t)
    {
        if (string.IsNullOrEmpty(t)) return 0;
        int i = 0; double sign = 1;
        if (t[0] == '-') { sign = -1; i = 1; } else if (t[0] == '+') i = 1;
        double v = 0;
        while (i < t.Length && t[i] >= '0' && t[i] <= '9') { v = v * 10 + (t[i] - '0'); i++; }
        if (i < t.Length && t[i] == '.')
        {
            i++;
            double f = 0.1;
            while (i < t.Length && t[i] >= '0' && t[i] <= '9') { v += (t[i] - '0') * f; f *= 0.1; i++; }
        }
        if (i < t.Length && (t[i] == 'e' || t[i] == 'E'))
        {
            i++;
            int es = 1;
            if (i < t.Length && t[i] == '-') { es = -1; i++; } else if (i < t.Length && t[i] == '+') i++;
            int ex = 0;
            while (i < t.Length && t[i] >= '0' && t[i] <= '9') { ex = ex * 10 + (t[i] - '0'); i++; }
            v *= Math.Pow(10, es * ex);
        }
        return sign * v;
    }

    public static string FormatNumber(double v)
    {
        // feito à mão: sem CultureInfo (vírgula decimal em pt-BR) e compatível com o preview web
        if (Math.Abs(v - Math.Round(v)) < 1e-9) return ((long)Math.Round(v)).ToString();
        var sb = new StringBuilder();
        if (v < 0) { sb.Append('-'); v = -v; }
        long ip = (long)Math.Floor(v);
        double frac = v - ip;
        long digits = (long)Math.Round(frac * 1000000);
        if (digits >= 1000000) { ip++; digits -= 1000000; }
        sb.Append(ip.ToString());
        if (digits > 0)
        {
            string f = digits.ToString();
            while (f.Length < 6) f = "0" + f;
            while (f.EndsWith("0")) f = f.Substring(0, f.Length - 1);
            sb.Append('.').Append(f);
        }
        return sb.ToString();
    }
}

public class ColliderData
{
    public string Shape = "rect";   // rect | circle | polygon | edge
    public string Body = "static";  // static | dynamic | kinematic
    public float Width, Height, Radius, OffsetX, OffsetY;
    public float[] Points = new float[0];
    public bool Sensor, FixedRotation;
    public float Friction = 0.5f, Restitution, Density = 1f;
}

public class SceneEntity
{
    public string Id = "", Name = "", Type = "", Layer = "";
    public float X, Y, LocalX, LocalY, Left, Top, Width, Height, Rotation, ScaleX = 1, ScaleY = 1, OriginX = 0.5f, OriginY = 0.5f, Opacity = 1;
    public bool Visible = true;
    /// <summary>cor do objeto (com alfa); chamada Tint para não colidir com o tipo Color</summary>
    public Color Tint = Color.White;
    public List<string> Tags = new List<string>();
    public Dictionary<string, string> Props = new Dictionary<string, string>();
    /// <summary>caminho do sprite (imagem ou atlas), frame e animação; vazio quando não há</summary>
    public string Sprite = "", Frame = "", Animation = "", Text = "", Script = "", Asset = "";
    public ColliderData Collider;
    public SceneEntity Parent;
    public List<SceneEntity> Children = new List<SceneEntity>();
    public JsonNode Raw;

    public Vector2 Position => new Vector2(X, Y);
    public Rectangle Bounds => new Rectangle((int)Math.Round(Left), (int)Math.Round(Top), (int)Math.Round(Width), (int)Math.Round(Height));
    public bool HasTag(string tag) { return Tags.Contains(tag); }
    public bool Has(string key) { return Props.ContainsKey(key); }
    public string GetString(string key, string def = "") { return Props.ContainsKey(key) ? Props[key] : def; }
    public float GetFloat(string key, float def = 0f) { return Props.ContainsKey(key) && Props[key].Length > 0 ? (float)Json.ParseNumber(Props[key]) : def; }
    public int GetInt(string key, int def = 0) { return Props.ContainsKey(key) && Props[key].Length > 0 ? (int)Math.Round(Json.ParseNumber(Props[key])) : def; }
    public bool GetBool(string key, bool def = false) { return Props.ContainsKey(key) ? Props[key] == "true" : def; }
}

public class SceneLayerData
{
    public string Id = "", Name = "";
    public bool Visible = true, Locked;
    public float Opacity = 1, ParallaxX = 1, ParallaxY = 1;
    public List<SceneEntity> Entities = new List<SceneEntity>();
}

public class SceneData
{
    public string Name = "";
    public int Width, Height;
    public Color Background = Color.Black;
    public Vector2 Gravity = new Vector2(0, 980);
    public Vector2 Camera;
    public float CameraZoom = 1, CameraRotation;
    public string CameraFollow = "";
    public bool CameraBounds;
    public List<SceneLayerData> Layers = new List<SceneLayerData>();
    public List<SceneEntity> Entities = new List<SceneEntity>();
    public JsonNode Raw;

    public static string ReadText(string path)
    {
        using (var s = Microsoft.Xna.Framework.TitleContainer.OpenStream(path))
        using (var r = new StreamReader(s)) return r.ReadToEnd();
    }

    public static SceneData Load(string path) { return FromJson(ReadText(path)); }

    public static Color ParseColor(string hex, Color def)
    {
        if (string.IsNullOrEmpty(hex)) return def;
        var h = hex.Replace("#", "");
        if (h.Length < 6) return def;
        int r = Json.Hex(h.Substring(0, 2)), g = Json.Hex(h.Substring(2, 2)), b = Json.Hex(h.Substring(4, 2));
        int a = h.Length >= 8 ? Json.Hex(h.Substring(6, 2)) : 255;
        return new Color(r, g, b, a);
    }

    public static SceneData FromJson(string text)
    {
        var d = Json.Parse(text);
        var scene = new SceneData();
        scene.Raw = d;
        scene.Name = d.Get("name").AsString("");
        scene.Width = d.Get("width").AsInt(0);
        scene.Height = d.Get("height").AsInt(0);
        scene.Background = ParseColor(d.Get("background").AsString(""), Color.Black);
        var g = d.Get("gravity");
        if (g.Kind == JsonKind.Object) scene.Gravity = new Vector2(g.Get("x").AsFloat(0), g.Get("y").AsFloat(980));
        var cam = d.Get("camera");
        scene.Camera = new Vector2(cam.Get("x").AsFloat(scene.Width / 2f), cam.Get("y").AsFloat(scene.Height / 2f));
        scene.CameraZoom = cam.Get("zoom").AsFloat(1);
        scene.CameraRotation = cam.Get("rotation").AsFloat(0);
        scene.CameraFollow = cam.Get("follow").AsString("");
        scene.CameraBounds = cam.Get("bounds").AsBool(false);
        foreach (var l in d.Get("layers").Items)
        {
            var layer = new SceneLayerData();
            layer.Id = l.Get("id").AsString("");
            layer.Name = l.Get("name").AsString("");
            layer.Visible = l.Get("visible").AsBool(true);
            layer.Locked = l.Get("locked").AsBool(false);
            layer.Opacity = l.Get("opacity").AsFloat(1);
            layer.ParallaxX = l.Get("parallaxX").AsFloat(1);
            layer.ParallaxY = l.Get("parallaxY").AsFloat(1);
            scene.Layers.Add(layer);
            foreach (var o in l.Get("objects").Items) scene.AddEntity(o, null, layer);
        }
        return scene;
    }

    void AddEntity(JsonNode o, SceneEntity parent, SceneLayerData layer)
    {
        var e = new SceneEntity();
        e.Raw = o;
        e.Id = o.Get("id").AsString("");
        e.Name = o.Get("name").AsString("");
        e.Type = o.Get("type").AsString("empty");
        e.Layer = layer.Name;
        e.LocalX = o.Get("x").AsFloat(0);
        e.LocalY = o.Get("y").AsFloat(0);
        float rot = o.Get("rotation").AsFloat(0), sx = o.Get("scaleX").AsFloat(1), sy = o.Get("scaleY").AsFloat(1);
        e.X = e.LocalX; e.Y = e.LocalY;
        if (parent != null)
        {
            double r = parent.Rotation * Math.PI / 180.0;
            float px = e.LocalX * parent.ScaleX, py = e.LocalY * parent.ScaleY;
            e.X = parent.X + (float)(px * Math.Cos(r) - py * Math.Sin(r));
            e.Y = parent.Y + (float)(px * Math.Sin(r) + py * Math.Cos(r));
            rot += parent.Rotation; sx *= parent.ScaleX; sy *= parent.ScaleY;
        }
        e.Rotation = rot; e.ScaleX = sx; e.ScaleY = sy;
        e.OriginX = o.Get("originX").AsFloat(0.5f);
        e.OriginY = o.Get("originY").AsFloat(0.5f);
        e.Width = o.Get("width").AsFloat(0) * Math.Abs(sx);
        e.Height = o.Get("height").AsFloat(0) * Math.Abs(sy);
        e.Left = e.X - e.OriginX * e.Width;
        e.Top = e.Y - e.OriginY * e.Height;
        e.Opacity = o.Get("opacity").AsFloat(1) * (parent != null ? parent.Opacity : layer.Opacity);
        e.Visible = o.Get("visible").AsBool(true) && (parent == null || parent.Visible);
        e.Tint = ParseColor(o.Get("color").AsString(""), Color.White);
        foreach (var t in o.Get("tags").Items) e.Tags.Add(t.AsString(""));
        var props = o.Get("props");
        foreach (var k in props.Keys) e.Props[k] = props.Get(k).Raw();
        var sp = o.Get("sprite");
        if (sp.Kind == JsonKind.Object)
        {
            e.Sprite = sp.Get("asset").AsString("");
            e.Frame = sp.Get("frame").Raw();
            e.Animation = sp.Get("animation").AsString("");
        }
        e.Text = o.Get("text").Get("value").AsString("");
        e.Script = o.Get("script").AsString("");
        if (o.Get("tilemap").Kind == JsonKind.Object) e.Asset = o.Get("tilemap").Get("asset").AsString("");
        if (o.Get("emitter").Kind == JsonKind.Object) e.Asset = o.Get("emitter").Get("asset").AsString("");
        if (e.Type == "sound") e.Asset = e.GetString("asset");
        var c = o.Get("collider");
        if (c.Kind == JsonKind.Object)
        {
            var cd = new ColliderData();
            cd.Shape = c.Get("shape").AsString("rect");
            cd.Body = c.Get("body").AsString("static");
            cd.Width = c.Get("width").AsFloat(0); cd.Height = c.Get("height").AsFloat(0); cd.Radius = c.Get("radius").AsFloat(0);
            cd.OffsetX = c.Get("offsetX").AsFloat(0); cd.OffsetY = c.Get("offsetY").AsFloat(0);
            cd.Sensor = c.Get("sensor").AsBool(false); cd.FixedRotation = c.Get("fixedRotation").AsBool(false);
            cd.Friction = c.Get("friction").AsFloat(0.5f); cd.Restitution = c.Get("restitution").AsFloat(0); cd.Density = c.Get("density").AsFloat(1);
            var pts = c.Get("points").Items;
            cd.Points = new float[pts.Count];
            for (int i = 0; i < pts.Count; i++) cd.Points[i] = pts[i].AsFloat(0);
            e.Collider = cd;
        }
        e.Parent = parent;
        if (parent != null) parent.Children.Add(e);
        Entities.Add(e);
        layer.Entities.Add(e);
        foreach (var ch in o.Get("children").Items) AddEntity(ch, e, layer);
    }

    /// <summary>objetos da camada de objetos de um .tilemap.json (layerName vazio = todas)</summary>
    public static SceneData FromTilemap(string path, string layerName = "")
    {
        var m = Json.Parse(ReadText(path));
        var scene = new SceneData();
        scene.Raw = m;
        scene.Name = path;
        int tw = m.Get("tileWidth").AsInt(m.Get("tilewidth").AsInt(16)), th = m.Get("tileHeight").AsInt(m.Get("tileheight").AsInt(16));
        scene.Width = m.Get("width").AsInt(0) * tw;
        scene.Height = m.Get("height").AsInt(0) * th;
        foreach (var l in m.Get("layers").Items)
        {
            var kind = l.Get("type").AsString("");
            if (kind != "object" && kind != "objectgroup") continue;
            var name = l.Get("name").AsString("");
            if (layerName != "" && name != layerName) continue;
            var layer = new SceneLayerData();
            layer.Id = l.Get("id").Raw(); layer.Name = name;
            layer.Visible = l.Get("visible").AsBool(true); layer.Opacity = l.Get("opacity").AsFloat(1);
            scene.Layers.Add(layer);
            foreach (var o in l.Get("objects").Items)
            {
                var e = new SceneEntity();
                e.Raw = o;
                e.Id = o.Get("id").Raw();
                e.Name = o.Get("name").AsString("");
                e.Type = o.Get("type").AsString(o.Get("class").AsString(""));
                e.Layer = name;
                e.X = e.Left = e.LocalX = o.Get("x").AsFloat(0);
                e.Y = e.Top = e.LocalY = o.Get("y").AsFloat(0);
                e.Width = o.Get("width").AsFloat(0); e.Height = o.Get("height").AsFloat(0);
                e.Rotation = o.Get("rotation").AsFloat(0);
                e.OriginX = 0; e.OriginY = 0;
                if (e.Type != "") e.Tags.Add(e.Type);
                var p = o.Get("properties");
                if (p.Kind == JsonKind.Object) { foreach (var k in p.Keys) e.Props[k] = p.Get(k).Raw(); }
                else foreach (var it in p.Items) e.Props[it.Get("name").AsString("")] = it.Get("value").Raw(); // Tiled .tmj
                e.Sprite = e.GetString("sprite");
                e.Frame = e.GetString("frame");
                scene.Entities.Add(e);
                layer.Entities.Add(e);
            }
        }
        return scene;
    }

    public SceneEntity Find(string name) { foreach (var e in Entities) if (e.Name == name) return e; return null; }
    public SceneEntity ById(string id) { foreach (var e in Entities) if (e.Id == id) return e; return null; }
    public SceneLayerData Layer(string name) { foreach (var l in Layers) if (l.Name == name) return l; return null; }
    public List<SceneEntity> WithTag(string tag) { var r = new List<SceneEntity>(); foreach (var e in Entities) if (e.Tags.Contains(tag)) r.Add(e); return r; }
    public List<SceneEntity> OfType(string type) { var r = new List<SceneEntity>(); foreach (var e in Entities) if (e.Type == type) r.Add(e); return r; }
    public List<SceneEntity> WithProp(string key, string value = null)
    {
        var r = new List<SceneEntity>();
        foreach (var e in Entities) if (e.Props.ContainsKey(key) && (value == null || e.Props[key] == value)) r.Add(e);
        return r;
    }
}
`;

/* ======================================================================= UI */

/** sheet: install the runtime loader and copy a usage snippet for `dataPath` */
export function showLoaderSheet(ctx: ExtensionContext, dataPath: string, tilemapLayer?: string) {
  const lang = loaderLang(ctx);
  ctx.workbench.sheet('Ler a cena no jogo', (el) => {
    if (!lang) {
      el.append(h('p', { class: 'muted' }, 'O framework do projeto não usa Lua nem C#: não há loader de runtime para ele.'));
      return;
    }
    const path = loaderPath(lang);
    const usage = loaderUsage(lang, dataPath, tilemapLayer);
    const status = h('small', { class: 'muted' }, '');
    const install = h('button', { class: 'btn small primary pixel', onclick: async () => {
      await installLoader(ctx, lang);
      status.textContent = `${path} gravado.`;
      install.replaceChildren(icon('check'), 'Loader instalado');
    } }, icon('download'), 'Instalar loader');
    void ctx.fs.exists(ctx.project.abs(path)).then((ok) => { if (ok) { install.replaceChildren(icon('restart'), 'Atualizar loader'); status.textContent = `${path} já existe no projeto.`; } });
    const code = h('pre', { class: 'se-code' }, usage);
    const copy = h('button', { class: 'btn small', onclick: async () => {
      try { await navigator.clipboard.writeText(usage); copy.replaceChildren(icon('check'), 'Copiado'); } catch { ctx.notify.info('Selecione o texto e copie'); }
    } }, icon('copy'), 'Copiar');
    el.append(
      h('p', { class: 'muted', style: { margin: '6px 0' } },
        `O loader (${path}) lê ${/\.tilemap\.json$/i.test(dataPath) ? 'a camada de objetos do mapa' : 'o .scene.json'} enquanto o jogo roda: entidades, posições no mundo, tags e propriedades. Bom para mundos com várias salas.`),
      h('div', { class: 'se-row', style: { margin: '8px 0' } }, install, status),
      code,
      h('div', { class: 'se-row', style: { margin: '8px 0' } }, copy),
    );
  });
}
