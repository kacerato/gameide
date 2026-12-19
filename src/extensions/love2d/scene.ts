import { colliderFilters } from '../../tools/scene-editor/collider-filters';
import { resolveSceneClip } from '../../tools/scene-editor/scene-animation';
import type { FileTemplate, ProjectContext, SceneCodegen, SceneDocument, SceneObject } from '../../core/types';

/** serialize a JS value as a Lua literal */
export function toLua(v: unknown, indent = ''): string {
  if (v === null || v === undefined) return 'nil';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : '0';
  if (typeof v === 'string') return JSON.stringify(v).replace(/\\u([0-9a-f]{4})/gi, (_m, h) => `\\u{${h}}`);
  if (Array.isArray(v)) {
    if (!v.length) return '{}';
    const simple = v.every((x) => typeof x !== 'object' || x === null);
    if (simple) return '{ ' + v.map((x) => toLua(x)).join(', ') + ' }';
    const ni = indent + '  ';
    return '{\n' + v.map((x) => ni + toLua(x, ni)).join(',\n') + '\n' + indent + '}';
  }
  if (typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
    if (!entries.length) return '{}';
    const ni = indent + '  ';
    return '{\n' + entries.map(([k, x]) => ni + (/^[A-Za-z_]\w*$/.test(k) && !LUA_KW.has(k) ? k : `[${JSON.stringify(k)}]`) + ' = ' + toLua(x, ni)).join(',\n') + '\n' + indent + '}';
  }
  return 'nil';
}
const LUA_KW = new Set(['and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function', 'goto', 'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then', 'true', 'until', 'while']);

function color(hex?: string): number[] {
  const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex ?? '');
  if (!m) return [1, 1, 1, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, m[2] ? parseInt(m[2], 16) / 255 : 1].map((x) => Math.round(x * 1000) / 1000);
}

export function modulePath(scenePath: string): string {
  return scenePath.replace(/\.scene\.json$/i, '').replace(/\.json$/i, '') + '.lua';
}
function requireName(luaPath: string): string { return luaPath.replace(/\.lua$/, '').replace(/\//g, '.'); }

interface Atlas { image: string; frames: { name: string; x: number; y: number; w: number; h: number }[] }
interface AnimFile { atlas: string; clips: { name: string; frames: string[]; fps: number; mode: string }[] }

/** project files read once per generation */
class Assets {
  private cache = new Map<string, unknown>();
  private list: string[] | null = null;
  constructor(private project: ProjectContext) {}
  async files(): Promise<string[]> { return (this.list ??= await this.project.listFiles()); }
  async json<T>(path: string): Promise<T | null> {
    if (!this.cache.has(path)) {
      try { this.cache.set(path, JSON.parse(await this.project.readText(path))); } catch { this.cache.set(path, null); }
    }
    return this.cache.get(path) as T | null;
  }
  async has(path: string) { return (await this.files()).includes(path); }
}

const stemOf = (p: string) => p.replace(/^.*\//, '').replace(/\.[^/]*$/, '').replace(/\.(atlas|anim|tilemap|particles|scene)$/, '');
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');
const FONT_FILE = /\.(ttf|otf|fnt|woff2?)$/i;

/** clip of an atlas animation: frame rects resolved from the atlas */
async function animationClip(atlasPath: string, atlas: Atlas, clipName: string, assets: Assets) {
  const files = await assets.files();
  const candidates = new Set([dirOf(atlasPath) + stemOf(atlasPath) + '.anim.json', ...files.filter((f) => f.endsWith('.anim.json'))]);
  const clips: AnimFile['clips'] = [];
  for (const f of candidates) {
    const anim = await assets.json<AnimFile>(f);
    if (anim?.atlas === atlasPath && Array.isArray(anim.clips)) clips.push(...anim.clips);
  }
  const { clip, frames } = resolveSceneClip(clips, clipName, atlas.frames);
  return { frames: frames.map(fr => [fr.x, fr.y, fr.w, fr.h]), fps: clip.fps, mode: clip.mode };
}

async function convertObject(o: SceneObject, assets: Assets): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {
    id: o.id, name: o.name, type: o.type, x: o.x, y: o.y, r: (o.rotation * Math.PI) / 180,
    sx: o.scaleX, sy: o.scaleY, ox: o.originX, oy: o.originY, w: o.width, h: o.height,
    opacity: o.opacity, visible: o.visible, color: color(o.color), tags: o.tags, props: o.props, script: o.script,
  };
  if (o.sprite?.asset) {
    const asset = o.sprite.asset;
    if (asset.endsWith('.atlas.json')) {
      const a = await assets.json<Atlas>(asset);
      if (a) {
        const fr = typeof o.sprite.frame === 'number' ? a.frames[o.sprite.frame] : a.frames.find((f) => f.name === o.sprite!.frame) ?? a.frames[0];
        const anim = o.sprite.animation ? await animationClip(asset, a, o.sprite.animation, assets) : null;
        out.sprite = { image: a.image, quad: fr ? [fr.x, fr.y, fr.w, fr.h] : undefined, flipX: o.sprite.flipX, flipY: o.sprite.flipY, anim };
      }
    } else out.sprite = { image: asset, flipX: o.sprite.flipX, flipY: o.sprite.flipY };
  }
  if (o.text) {
    // the editor accepts a family name or a file: only files are loaded with newFont
    const font = o.text.font && FONT_FILE.test(o.text.font) ? o.text.font : undefined;
    out.text = { value: o.text.value, font, size: o.text.size ?? 16, align: o.text.align ?? 'left' };
  }
  if (o.tilemap?.asset) {
    const t = o.tilemap.asset;
    const mod = dirOf(t) + stemOf(t) + '_love.lua';
    if (await assets.has(mod)) out.tilemap = { module: requireName(mod) };
    else {
      // no exported module: embed the map data
      const m = await assets.json<any>(t);
      if (m) out.tilemap = {
        width: m.width, height: m.height, tw: m.tileWidth, th: m.tileHeight,
        tilesets: (m.tilesets ?? []).map((ts: any) => ({ image: ts.image, firstgid: ts.firstGid, columns: ts.columns, count: ts.tileCount, tw: ts.tileWidth, th: ts.tileHeight, margin: ts.margin ?? 0, spacing: ts.spacing ?? 0 })),
        layers: (m.layers ?? []).filter((l: any) => l.type === 'tile' && l.visible !== false && !l.collision).map((l: any) => ({ opacity: l.opacity ?? 1, data: l.data })),
      };
    }
  }
  if (o.emitter?.asset) {
    const p = await assets.json<any>(o.emitter.asset);
    if (p) out.emitter = {
      texture: p.texture || undefined, pixel: !!p.pixelTexture, max: p.maxParticles ?? 400, rate: p.emissionRate ?? 60, life: p.emitterLifetime ?? -1,
      lifetime: p.lifetime ?? [1, 1], speed: p.speed ?? [0, 0], dir: ((p.direction ?? 0) * Math.PI) / 180, spread: ((p.spread ?? 0) * Math.PI) / 180,
      gravity: [p.gravity?.x ?? 0, p.gravity?.y ?? 0], radial: p.radialAcceleration ?? [0, 0], tangential: p.tangentialAcceleration ?? [0, 0],
      damping: p.linearDamping ?? 0, sizes: (p.sizes ?? [1]).slice(0, 8), sizeVar: p.sizeVariation ?? 0,
      rotation: (p.rotation ?? [0, 0]).map((d: number) => (d * Math.PI) / 180), spin: (p.spin ?? [0, 0]).map((d: number) => (d * Math.PI) / 180),
      colors: (p.colors ?? ['#ffffffff']).slice(0, 8).flatMap((c: string) => color(c.length === 7 ? c + 'ff' : c)),
      blend: p.blend === 'add' ? 'add' : 'alpha', area: [p.area?.distribution ?? 'none', p.area?.dx ?? 0, p.area?.dy ?? 0],
    };
  }
  if (o.collider) out.collider = { ...o.collider, ...colliderFilters(o.collider, o.name) };
  if (o.children?.length) out.children = await Promise.all(o.children.map((c) => convertObject(c, assets)));
  return out;
}

const RUNTIME = String.raw`
local lg = love.graphics
local scene = { data = data, objects = {}, byId = {}, layers = {}, images = {}, fonts = {}, sounds = {}, world = nil }
scene.camera = { x = data.camera.x, y = data.camera.y, zoom = data.camera.zoom, rotation = data.camera.rotation, follow = data.camera.follow, bounds = data.camera.bounds }

local function image(path)
  if not path then return nil end
  local img = scene.images[path]
  if img == nil then
    local ok, res = pcall(lg.newImage, path)
    img = ok and res or false
    if not ok then print("[cena] imagem não encontrada: " .. tostring(path)) end
    scene.images[path] = img
  end
  return img or nil
end

local function font(size, path)
  local key = (path or "") .. ":" .. size
  local f = scene.fonts[key]
  if not f then
    f = path and lg.newFont(path, size) or lg.newFont(size)
    scene.fonts[key] = f
  end
  return f
end

-- atlas animation: current frame rect
local function animFrame(o, dt)
  local a = o.sprite.anim
  o.animT = (o.animT or 0) + dt
  local n = #a.frames
  local i = math.floor(o.animT * a.fps)
  if a.mode == "once" then i = math.min(i, n - 1)
  elseif a.mode == "pingpong" and n > 1 then local p = i % (2 * n - 2) i = p < n and p or 2 * n - 2 - p
  else i = i % n end
  return a.frames[i + 1]
end

local function blankTexture(pixel)
  local size = pixel and 2 or 16
  local d = love.image.newImageData(size, size)
  d:mapPixel(function(x, y)
    if pixel then return 1, 1, 1, 1 end
    local dx, dy = (x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2)
    local a = math.max(0, 1 - math.sqrt(dx * dx + dy * dy))
    return 1, 1, 1, a
  end)
  return lg.newImage(d)
end

local function makeEmitter(e)
  local tex = e.texture and image(e.texture) or blankTexture(e.pixel)
  local ps = lg.newParticleSystem(tex, e.max)
  ps:setEmissionRate(e.rate)
  ps:setEmitterLifetime(e.life)
  ps:setParticleLifetime(e.lifetime[1], e.lifetime[2])
  ps:setDirection(e.dir)
  ps:setSpread(e.spread)
  ps:setSpeed(e.speed[1], e.speed[2])
  ps:setLinearAcceleration(e.gravity[1], e.gravity[2], e.gravity[1], e.gravity[2])
  ps:setRadialAcceleration(e.radial[1], e.radial[2])
  ps:setTangentialAcceleration(e.tangential[1], e.tangential[2])
  ps:setLinearDamping(e.damping, e.damping)
  ps:setSizes(table.unpack(e.sizes))
  ps:setSizeVariation(e.sizeVar)
  ps:setRotation(e.rotation[1], e.rotation[2])
  ps:setSpin(e.spin[1], e.spin[2])
  ps:setColors(table.unpack(e.colors))
  ps:setEmissionArea(e.area[1], e.area[2], e.area[3])
  ps:start()
  return ps
end

-- embedded tilemap (when the <mapa>_love.lua module was not exported)
local function drawTilemap(m)
  if not m.ready then
    for _, ts in ipairs(m.tilesets) do
      ts.img = image(ts.image)
      if ts.img then
        ts.img:setFilter("nearest", "nearest")
        local iw, ih = ts.img:getDimensions()
        ts.quads = {}
        for t = 0, ts.count - 1 do
          local cx, cy = t % ts.columns, math.floor(t / ts.columns)
          ts.quads[t] = lg.newQuad(ts.margin + cx * (ts.tw + ts.spacing), ts.margin + cy * (ts.th + ts.spacing), ts.tw, ts.th, iw, ih)
        end
      end
    end
    m.ready = true
  end
  local r, g, b, a = lg.getColor()
  for _, l in ipairs(m.layers) do
    lg.setColor(r, g, b, a * l.opacity)
    for i, gid in ipairs(l.data) do
      if gid > 0 then
        for k = #m.tilesets, 1, -1 do
          local ts = m.tilesets[k]
          if gid >= ts.firstgid and ts.quads then
            local q = ts.quads[gid - ts.firstgid]
            if q then
              local x, y = (i - 1) % m.width, math.floor((i - 1) / m.width)
              lg.draw(ts.img, q, x * m.tw, (y + 1) * m.th - ts.th)
            end
            break
          end
        end
      end
    end
  end
  lg.setColor(r, g, b, a)
end

-- world transform of an object (parent chain)
local function worldTransform(o)
  local t = love.math.newTransform()
  local chain = {}
  local p = o
  while p do table.insert(chain, 1, p) p = p.parent end
  for _, q in ipairs(chain) do t:translate(q.x, q.y):rotate(q.r):scale(q.sx, q.sy) end
  return t
end
scene.worldTransform = worldTransform

local function index(list, parent)
  for _, o in ipairs(list) do
    o.parent = parent
    scene.byId[o.id] = o
    if scene.objects[o.name] == nil then scene.objects[o.name] = o end
    if o.children then index(o.children, o) end
  end
end

local function addCollider(o)
  local c = o.collider
  local t = worldTransform(o)
  local x, y = t:transformPoint(0, 0)
  local angle = 0
  local q = o
  while q do angle = angle + q.r q = q.parent end
  local body = love.physics.newBody(scene.world, x, y, c.body)
  body:setAngle(angle)
  local sx, sy = o.sx, o.sy
  local ox, oy = (c.offsetX or 0) * sx, (c.offsetY or 0) * sy
  local shape
  if c.shape == "circle" then
    shape = love.physics.newCircleShape(ox, oy, (c.radius or 16) * math.max(math.abs(sx), math.abs(sy)))
  elseif c.shape == "polygon" or c.shape == "edge" then
    local pts = {}
    for i = 1, #(c.points or {}), 2 do pts[#pts + 1] = c.points[i] * sx + ox pts[#pts + 1] = c.points[i + 1] * sy + oy end
    if c.shape == "edge" then
      if #pts == 4 then shape = love.physics.newEdgeShape(pts[1], pts[2], pts[3], pts[4]) else shape = love.physics.newChainShape(false, pts) end
    else
      shape = love.physics.newPolygonShape(pts)
    end
  else
    shape = love.physics.newRectangleShape(ox, oy, (c.width or o.w or 32) * math.abs(sx), (c.height or o.h or 32) * math.abs(sy), 0)
  end
  local fixture = love.physics.newFixture(body, shape, c.density or 1)
  fixture:setFriction(c.friction or 0.2)
  fixture:setRestitution(c.restitution or 0)
  fixture:setSensor(c.sensor or false)
  fixture:setFilterData(c.category, c.mask, 0)
  if c.fixedRotation then body:setFixedRotation(true) end
  fixture:setUserData(o)
  body:setUserData(o)
  o.body, o.shape, o.fixture = body, shape, fixture
end

function scene.load()
  index(data.layers_flat, nil)
  local hasPhysics = false
  local function scan(list) for _, o in ipairs(list) do if o.collider then hasPhysics = true end if o.children then scan(o.children) end end end
  for _, l in ipairs(data.layers) do scan(l.objects) end
  if hasPhysics then
    love.physics.setMeter(64)
    scene.world = love.physics.newWorld(data.gravity.x, data.gravity.y, true)
    local function make(list) for _, o in ipairs(list) do if o.collider then addCollider(o) end if o.children then make(o.children) end end end
    for _, l in ipairs(data.layers) do make(l.objects) end
  end
  for _, o in pairs(scene.byId) do
    if o.emitter then o.ps = makeEmitter(o.emitter) end
    if o.tilemap and o.tilemap.module then
      local ok, m = pcall(require, o.tilemap.module)
      if ok then o.map = m else print("[cena] tilemap " .. o.tilemap.module .. ": " .. tostring(m)) end
    end
  end
  for _, l in ipairs(data.layers) do
    for _, o in ipairs(l.objects) do
      if o.type == "sound" and o.props and o.props.asset and o.props.asset ~= "" then
        local ok, src = pcall(love.audio.newSource, o.props.asset, "static")
        if ok then
          src:setVolume(o.props.volume or 1)
          src:setLooping(o.props.loop and true or false)
          if o.props.autoplay then src:play() end
          scene.sounds[o.id] = src
          o.source = src
        end
      end
      if o.script and o.script ~= "" then
        local ok, behaviour = pcall(require, (o.script:gsub("%.lua$", ""):gsub("/", ".")))
        if ok and type(behaviour) == "table" then
          o.behaviour = behaviour
          if behaviour.load then behaviour.load(o, scene) end
        elseif not ok then print("[cena] script " .. o.script .. ": " .. tostring(behaviour)) end
      end
    end
  end
  return scene
end

function scene.update(dt)
  if scene.world then
    scene.world:update(dt)
    for _, o in pairs(scene.byId) do
      if o.body and not o.parent and o.body:getType() ~= "static" then
        o.x, o.y = o.body:getPosition()
        o.r = o.body:getAngle()
      end
    end
  end
  for _, o in pairs(scene.byId) do
    if o.ps then o.ps:update(dt) end
    if o.sprite and o.sprite.anim then animFrame(o, dt) end
    if o.behaviour and o.behaviour.update then o.behaviour.update(o, dt, scene) end
  end
  local cam = scene.camera
  if cam.follow and scene.byId[cam.follow] then
    local f = scene.byId[cam.follow]
    cam.x, cam.y = worldTransform(f):transformPoint(0, 0)
  end
  if cam.bounds then
    local hw, hh = lg.getWidth() / 2 / cam.zoom, lg.getHeight() / 2 / cam.zoom
    cam.x = math.max(hw, math.min(data.width - hw, cam.x))
    cam.y = math.max(hh, math.min(data.height - hh, cam.y))
  end
end

local function drawObject(o, alpha)
  if not o.visible then return end
  lg.push()
  lg.translate(o.x, o.y)
  lg.rotate(o.r)
  lg.scale(o.sx, o.sy)
  local a = alpha * (o.opacity or 1)
  local c = o.color
  local w, h = o.w or 0, o.h or 0
  local bx, by = -(o.ox or 0) * w, -(o.oy or 0) * h
  if o.type == "rect" then
    lg.setColor(c[1], c[2], c[3], c[4] * a)
    lg.rectangle("fill", bx, by, w, h)
  elseif o.type == "circle" then
    lg.setColor(c[1], c[2], c[3], c[4] * a)
    lg.ellipse("fill", bx + w / 2, by + h / 2, w / 2, h / 2)
  elseif o.type == "sprite" and o.sprite then
    local img = image(o.sprite.image)
    if img then
      lg.setColor(c[1], c[2], c[3], c[4] * a)
      local fx, fy = o.sprite.flipX and -1 or 1, o.sprite.flipY and -1 or 1
      local rect = o.sprite.anim and animFrame(o, 0) or o.sprite.quad
      if rect then
        o.quadObj = o.quadObj or lg.newQuad(rect[1], rect[2], rect[3], rect[4], img:getDimensions())
        o.quadObj:setViewport(rect[1], rect[2], rect[3], rect[4], img:getDimensions())
        local qw, qh = rect[3], rect[4]
        lg.draw(img, o.quadObj, 0, 0, 0, fx, fy, (o.ox or 0) * qw, (o.oy or 0) * qh)
      else
        lg.draw(img, 0, 0, 0, fx, fy, (o.ox or 0) * img:getWidth(), (o.oy or 0) * img:getHeight())
      end
    end
  elseif o.type == "text" and o.text then
    lg.setColor(c[1], c[2], c[3], c[4] * a)
    local f = font(o.text.size or 16, o.text.font)
    local prev = lg.getFont()
    lg.setFont(f)
    -- the editor stores no width for text: measure it so origin (pivot) works
    local tw = w > 0 and w or select(1, f:getWrap(o.text.value, 1e9))
    local _, lines = f:getWrap(o.text.value, tw)
    local th = (h and h > 0) and h or (#lines * f:getHeight() * f:getLineHeight())
    lg.printf(o.text.value, -(o.ox or 0) * tw, -(o.oy or 0) * th, tw, o.text.align or "left")
    lg.setFont(prev)
  elseif o.type == "tilemap" and o.tilemap then
    lg.setColor(1, 1, 1, a)
    if o.map then o.map.draw(0, 0) elseif not o.tilemap.module then drawTilemap(o.tilemap) end
  elseif o.type == "emitter" and o.ps then
    lg.setColor(1, 1, 1, a)
    local mode, am = lg.getBlendMode()
    lg.setBlendMode(o.emitter.blend)
    lg.draw(o.ps)
    lg.setBlendMode(mode, am)
  end
  if o.behaviour and o.behaviour.draw then o.behaviour.draw(o, scene) end
  if o.children then for _, ch in ipairs(o.children) do drawObject(ch, a) end end
  lg.pop()
end

function scene.draw()
  local cam = scene.camera
  local W, H = lg.getDimensions()
  lg.push("all")
  lg.clear(data.background[1], data.background[2], data.background[3], 1)
  for _, layer in ipairs(data.layers) do
    if layer.visible then
      lg.push()
      lg.translate(W / 2, H / 2)
      lg.scale(cam.zoom)
      lg.rotate(-cam.rotation * math.pi / 180)
      lg.translate(-cam.x * layer.parallaxX, -cam.y * layer.parallaxY)
      for _, o in ipairs(layer.objects) do drawObject(o, layer.opacity) end
      lg.pop()
    end
  end
  lg.pop()
end

--- converte coordenadas de tela para o mundo da cena (camada com parallax 1)
function scene.toWorld(sx, sy)
  local cam = scene.camera
  local W, H = lg.getDimensions()
  local t = love.math.newTransform(W / 2, H / 2, -cam.rotation * math.pi / 180, cam.zoom, cam.zoom)
  t:translate(-cam.x, -cam.y)
  return t:inverseTransformPoint(sx, sy)
end

function scene.find(name) return scene.objects[name] end
function scene.findByTag(tag)
  local out = {}
  for _, o in pairs(scene.byId) do for _, t in ipairs(o.tags or {}) do if t == tag then out[#out + 1] = o end end end
  return out
end

return scene
`;

export const sceneCodegen: SceneCodegen = {
  async generate(scene: SceneDocument, scenePath: string, project: ProjectContext): Promise<FileTemplate[]> {
    const assets = new Assets(project);
    const layers = await Promise.all(scene.layers.map(async (l) => ({
      id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, parallaxX: l.parallaxX, parallaxY: l.parallaxY,
      objects: await Promise.all(l.objects.map((o) => convertObject(o, assets))),
    })));
    const data = {
      name: scene.name, width: scene.width, height: scene.height,
      background: color(scene.background),
      gravity: scene.gravity ?? { x: 0, y: 980 },
      camera: scene.camera,
      layers,
    };
    const lua = `-- Gerado pelo GameIDE a partir de ${scenePath}. NÃO EDITE: alterações serão sobrescritas.
-- Uso:
${this.usage(scene, scenePath).split('\n').map((l) => '--   ' + l).join('\n')}

local data = ${toLua(data)}
-- lista plana das camadas para indexação
data.layers_flat = {}
for _, l in ipairs(data.layers) do for _, o in ipairs(l.objects) do data.layers_flat[#data.layers_flat + 1] = o end end
${RUNTIME}`;
    return [{ path: modulePath(scenePath), content: lua }];
  },
  usage(_scene: SceneDocument, scenePath: string): string {
    const mod = requireName(modulePath(scenePath));
    return `local scene = require("${mod}")

function love.load()
  scene.load()            -- cria imagens, física (love.physics) e sons
end

function love.update(dt)
  scene.update(dt)        -- física, câmera (follow/bounds) e scripts
end

function love.draw()
  scene.draw()            -- camadas com parallax e câmera
end

-- scene.find("Jogador").body:applyLinearImpulse(0, -300)
-- scene.camera.zoom = 2 ; scene.toWorld(x, y) ; scene.findByTag("inimigo")`;
  },
};
