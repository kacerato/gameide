import type { ProjectTemplate } from '../../core/types';
import { registerPixelIcon } from '../../ui/pixel-icons';

// personagem sobre plataformas (12x12)
registerPixelIcon('love-platformer', [
  '.......##...',
  '.......##...',
  '......####..',
  '.......##...',
  '......#..#..',
  '............',
  '..######....',
  '............',
  '.....#######',
  '............',
  '############',
  '############',
]);

const conf = (title: string, w: number, h: number, extra = '') => `-- Configuração do LÖVE (executado antes de main.lua)
function love.conf(t)
  t.identity = "${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}"
  t.version = "11.5"
  t.window.title = "${title}"
  t.window.width = ${w}
  t.window.height = ${h}
  t.window.resizable = false
  t.window.vsync = 1${extra}
end
`;

const EMPTY_MAIN = `-- Seu jogo LÖVE começa aqui.
-- Documentação: aba Docs (love.graphics, love.keyboard, love.touch...)

function love.load()
  x, y = 400, 300
  speed = 200
end

function love.update(dt)
  if love.keyboard.isDown("left", "a") then x = x - speed * dt end
  if love.keyboard.isDown("right", "d") then x = x + speed * dt end
  if love.keyboard.isDown("up", "w") then y = y - speed * dt end
  if love.keyboard.isDown("down", "s") then y = y + speed * dt end
end

function love.draw()
  love.graphics.setColor(0.91, 0.29, 0.6)
  love.graphics.circle("fill", x, y, 24)
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Olá, LÖVE! Use as setas ou toque na tela.", 10, 10)
end

function love.touchpressed(id, tx, ty)
  x, y = tx, ty
end

function love.keypressed(key)
  if key == "escape" then love.event.quit() end
end
`;

const PLATFORMER_MAIN = `-- Plataforma: gravidade, pulo, plataformas e controles de toque
local Player = require("player")
local controls = require("controls")

local W, H = 800, 450
local platforms = {
  { x = 0, y = 410, w = 800, h = 40 },
  { x = 120, y = 320, w = 160, h = 16 },
  { x = 360, y = 250, w = 140, h = 16 },
  { x = 560, y = 180, w = 160, h = 16 },
  { x = 300, y = 120, w = 90, h = 16 },
}
local coins = {}
local score = 0
local player

function love.load()
  love.graphics.setBackgroundColor(0.11, 0.12, 0.2)
  player = Player.new(60, 300)
  for i, p in ipairs(platforms) do
    if i > 1 then table.insert(coins, { x = p.x + p.w / 2, y = p.y - 24, taken = false }) end
  end
  controls.load(W, H)
end

local function overlaps(a, b)
  return a.x < b.x + b.w and b.x < a.x + a.w and a.y < b.y + b.h and b.y < a.y + a.h
end

function love.update(dt)
  local input = controls.read()
  player:update(dt, input, platforms)
  for _, c in ipairs(coins) do
    if not c.taken and overlaps(player, { x = c.x - 8, y = c.y - 8, w = 16, h = 16 }) then
      c.taken = true
      score = score + 1
    end
  end
  if player.y > H + 100 then player:respawn() end
end

function love.draw()
  -- plataformas
  for _, p in ipairs(platforms) do
    love.graphics.setColor(0.33, 0.8, 0.55)
    love.graphics.rectangle("fill", p.x, p.y, p.w, p.h, 4)
  end
  -- moedas
  for _, c in ipairs(coins) do
    if not c.taken then
      love.graphics.setColor(1, 0.84, 0.2)
      love.graphics.circle("fill", c.x, c.y + math.sin(love.timer.getTime() * 4 + c.x) * 3, 8)
    end
  end
  player:draw()
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Moedas: " .. score .. " / " .. #coins, 12, 12)
  controls.draw()
end

function love.keypressed(key)
  if key == "space" or key == "up" or key == "w" then player:jump() end
  if key == "escape" then love.event.quit() end
end

function love.touchpressed(id, x, y)
  if controls.touchpressed(id, x, y) == "jump" then player:jump() end
end

function love.touchreleased(id)
  controls.touchreleased(id)
end
`;

const PLATFORMER_PLAYER = `-- Jogador com física simples (AABB)
local Player = {}
Player.__index = Player

local GRAVITY = 1400
local JUMP = 560
local SPEED = 240

function Player.new(x, y)
  local self = setmetatable({}, Player)
  self.spawnX, self.spawnY = x, y
  self.x, self.y = x, y
  self.w, self.h = 28, 40
  self.vx, self.vy = 0, 0
  self.onGround = false
  return self
end

function Player:respawn()
  self.x, self.y, self.vx, self.vy = self.spawnX, self.spawnY, 0, 0
end

function Player:jump()
  if self.onGround then
    self.vy = -JUMP
    self.onGround = false
  end
end

function Player:update(dt, input, platforms)
  self.vx = 0
  if input.left then self.vx = -SPEED end
  if input.right then self.vx = SPEED end
  self.vy = self.vy + GRAVITY * dt

  -- eixo X
  self.x = self.x + self.vx * dt
  for _, p in ipairs(platforms) do
    if self.x < p.x + p.w and p.x < self.x + self.w and self.y < p.y + p.h and p.y < self.y + self.h then
      if self.vx > 0 then self.x = p.x - self.w elseif self.vx < 0 then self.x = p.x + p.w end
    end
  end
  -- eixo Y
  self.y = self.y + self.vy * dt
  self.onGround = false
  for _, p in ipairs(platforms) do
    if self.x < p.x + p.w and p.x < self.x + self.w and self.y < p.y + p.h and p.y < self.y + self.h then
      if self.vy > 0 then
        self.y = p.y - self.h
        self.onGround = true
      elseif self.vy < 0 then
        self.y = p.y + p.h
      end
      self.vy = 0
    end
  end
end

function Player:draw()
  love.graphics.setColor(0.91, 0.29, 0.6)
  love.graphics.rectangle("fill", self.x, self.y, self.w, self.h, 6)
  love.graphics.setColor(1, 1, 1)
  love.graphics.rectangle("fill", self.x + 16, self.y + 10, 6, 6)
end

return Player
`;

const PLATFORMER_CONTROLS = `-- Botões de toque na tela + teclado
local controls = {}
local buttons = {}
local held = {} -- touch id -> nome do botão

function controls.load(w, h)
  buttons = {
    left = { x = 20, y = h - 90, w = 70, h = 70, label = "<" },
    right = { x = 110, y = h - 90, w = 70, h = 70, label = ">" },
    jump = { x = w - 100, y = h - 90, w = 80, h = 70, label = "PULO" },
  }
end

local function hit(x, y)
  for name, b in pairs(buttons) do
    if x >= b.x and x <= b.x + b.w and y >= b.y and y <= b.y + b.h then return name end
  end
end

function controls.touchpressed(id, x, y)
  local name = hit(x, y)
  if name then held[id] = name end
  return name
end

function controls.touchreleased(id)
  held[id] = nil
end

function controls.read()
  local input = {
    left = love.keyboard.isDown("left", "a"),
    right = love.keyboard.isDown("right", "d"),
  }
  for _, name in pairs(held) do input[name] = true end
  return input
end

function controls.draw()
  if not love.system.getOS():match("Android") and not love.system.getOS():match("iOS") and #love.touch.getTouches() == 0 then
    love.graphics.setColor(1, 1, 1, 0.12)
  else
    love.graphics.setColor(1, 1, 1, 0.25)
  end
  for name, b in pairs(buttons) do
    local active = false
    for _, n in pairs(held) do if n == name then active = true end end
    love.graphics.setColor(1, 1, 1, active and 0.45 or 0.2)
    love.graphics.rectangle("fill", b.x, b.y, b.w, b.h, 12)
    love.graphics.setColor(1, 1, 1, 0.9)
    love.graphics.printf(b.label, b.x, b.y + b.h / 2 - 7, b.w, "center")
  end
end

return controls
`;

const TOPDOWN_MAIN = `-- Top-down com joystick virtual (toque) e teclado
local W, H = 360, 640
local player = { x = 180, y = 320, r = 14, speed = 160 }
local stick = { active = false, id = nil, cx = 0, cy = 0, x = 0, y = 0, radius = 50 }
local gems = {}
local score = 0

local function spawnGem()
  table.insert(gems, { x = love.math.random(20, W - 20), y = love.math.random(60, H - 20), t = 0 })
end

function love.load()
  love.graphics.setBackgroundColor(0.08, 0.1, 0.14)
  for _ = 1, 8 do spawnGem() end
end

local function direction()
  local dx, dy = 0, 0
  if love.keyboard.isDown("left", "a") then dx = dx - 1 end
  if love.keyboard.isDown("right", "d") then dx = dx + 1 end
  if love.keyboard.isDown("up", "w") then dy = dy - 1 end
  if love.keyboard.isDown("down", "s") then dy = dy + 1 end
  if stick.active then
    dx = (stick.x - stick.cx) / stick.radius
    dy = (stick.y - stick.cy) / stick.radius
  end
  local len = math.sqrt(dx * dx + dy * dy)
  if len > 1 then dx, dy = dx / len, dy / len end
  return dx, dy
end

function love.update(dt)
  local dx, dy = direction()
  player.x = math.max(player.r, math.min(W - player.r, player.x + dx * player.speed * dt))
  player.y = math.max(player.r, math.min(H - player.r, player.y + dy * player.speed * dt))
  for i = #gems, 1, -1 do
    local g = gems[i]
    g.t = g.t + dt
    local ddx, ddy = g.x - player.x, g.y - player.y
    if ddx * ddx + ddy * ddy < (player.r + 8) ^ 2 then
      table.remove(gems, i)
      score = score + 1
      spawnGem()
    end
  end
end

function love.draw()
  -- grade do chão
  love.graphics.setColor(1, 1, 1, 0.04)
  for gx = 0, W, 40 do love.graphics.line(gx, 0, gx, H) end
  for gy = 0, H, 40 do love.graphics.line(0, gy, W, gy) end
  -- gemas
  for _, g in ipairs(gems) do
    love.graphics.setColor(0.3, 0.85, 1)
    love.graphics.push()
    love.graphics.translate(g.x, g.y)
    love.graphics.rotate(g.t * 2)
    love.graphics.polygon("fill", 0, -9, 7, 0, 0, 9, -7, 0)
    love.graphics.pop()
  end
  -- jogador
  love.graphics.setColor(0.91, 0.29, 0.6)
  love.graphics.circle("fill", player.x, player.y, player.r)
  -- joystick
  if stick.active then
    love.graphics.setColor(1, 1, 1, 0.15)
    love.graphics.circle("fill", stick.cx, stick.cy, stick.radius)
    love.graphics.setColor(1, 1, 1, 0.5)
    love.graphics.circle("fill", stick.x, stick.y, 22)
  end
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Gemas: " .. score, 12, 12)
  love.graphics.print("Arraste o dedo para mover", 12, H - 24)
end

function love.touchpressed(id, x, y)
  if not stick.active then
    stick.active, stick.id = true, id
    stick.cx, stick.cy, stick.x, stick.y = x, y, x, y
  end
end

function love.touchmoved(id, x, y)
  if stick.id == id then
    local dx, dy = x - stick.cx, y - stick.cy
    local len = math.sqrt(dx * dx + dy * dy)
    if len > stick.radius then dx, dy = dx / len * stick.radius, dy / len * stick.radius end
    stick.x, stick.y = stick.cx + dx, stick.cy + dy
  end
end

function love.touchreleased(id)
  if stick.id == id then stick.active, stick.id = false, nil end
end

function love.keypressed(key)
  if key == "escape" then love.event.quit() end
end
`;

const PHYSICS_MAIN = `-- Física com love.physics: toque/clique para criar caixas e bolas
local world
local objects = {}
local ground

function love.load()
  love.physics.setMeter(64)
  world = love.physics.newWorld(0, 9.81 * 64, true)
  world:setCallbacks(beginContact)

  ground = {}
  ground.body = love.physics.newBody(world, 400, 580, "static")
  ground.shape = love.physics.newRectangleShape(800, 40)
  ground.fixture = love.physics.newFixture(ground.body, ground.shape)

  -- rampa
  local ramp = love.physics.newBody(world, 200, 380, "static")
  love.physics.newFixture(ramp, love.physics.newEdgeShape(-150, -60, 150, 40))

  for i = 1, 5 do addBox(300 + i * 40, 100 - i * 50) end
  love.graphics.setBackgroundColor(0.1, 0.1, 0.13)
end

function addBox(x, y)
  local o = { kind = "box", w = 40, h = 40 }
  o.body = love.physics.newBody(world, x, y, "dynamic")
  o.shape = love.physics.newRectangleShape(o.w, o.h)
  o.fixture = love.physics.newFixture(o.body, o.shape, 1)
  o.fixture:setRestitution(0.1)
  o.fixture:setUserData(o)
  table.insert(objects, o)
end

function addBall(x, y)
  local o = { kind = "ball", r = 20 }
  o.body = love.physics.newBody(world, x, y, "dynamic")
  o.shape = love.physics.newCircleShape(o.r)
  o.fixture = love.physics.newFixture(o.body, o.shape, 1)
  o.fixture:setRestitution(0.6)
  o.fixture:setUserData(o)
  table.insert(objects, o)
end

function beginContact(a, b, contact)
  local o = a:getUserData() or b:getUserData()
  if o then o.flash = 0.15 end
end

function love.update(dt)
  world:update(dt)
  for _, o in ipairs(objects) do
    if o.flash then o.flash = o.flash - dt if o.flash <= 0 then o.flash = nil end end
  end
end

function love.draw()
  love.graphics.setColor(0.4, 0.4, 0.45)
  love.graphics.polygon("fill", ground.body:getWorldPoints(ground.shape:getPoints()))
  love.graphics.line(50, 320, 350, 420)
  for _, o in ipairs(objects) do
    if o.flash then love.graphics.setColor(1, 1, 1) else love.graphics.setColor(0.91, 0.29, 0.6) end
    if o.kind == "box" then
      love.graphics.polygon("fill", o.body:getWorldPoints(o.shape:getPoints()))
    else
      love.graphics.circle("fill", o.body:getX(), o.body:getY(), o.r)
    end
  end
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Toque à esquerda: caixa | à direita: bola | objetos: " .. #objects, 10, 10)
end

function love.mousepressed(x, y, button, istouch)
  if x < 400 then addBox(x, y) else addBall(x, y) end
end
`;

const SHADER_MAIN = `-- Shader: efeito de onda + cor aplicado a um Canvas
local canvas
local shader
local time = 0
local enabled = true

function love.load()
  canvas = love.graphics.newCanvas(800, 600)
  shader = love.graphics.newShader("wave.glsl")
end

local function drawScene()
  love.graphics.clear(0.1, 0.12, 0.2)
  for i = 0, 11 do
    for j = 0, 8 do
      local hue = (i + j) / 20
      love.graphics.setColor(0.5 + 0.5 * math.sin(hue * 6.28), 0.5 + 0.5 * math.sin(hue * 6.28 + 2), 0.6, 1)
      love.graphics.rectangle("fill", i * 70 + 10, j * 70 + 10, 56, 56, 8)
    end
  end
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("LÖVE + GLSL", 330, 290, 0, 2, 2)
end

function love.update(dt)
  time = time + dt
  shader:send("time", time)
end

function love.draw()
  love.graphics.setCanvas(canvas)
  drawScene()
  love.graphics.setCanvas()

  love.graphics.setColor(1, 1, 1)
  if enabled then love.graphics.setShader(shader) end
  love.graphics.draw(canvas, 0, 0)
  love.graphics.setShader()
  love.graphics.print("Toque para ligar/desligar o shader", 10, 10)
end

function love.mousepressed()
  enabled = not enabled
end
`;

const SHADER_GLSL = `// Pixel shader do LÖVE (GLSL): effect() é chamado para cada pixel
extern number time;

vec4 effect(vec4 color, Image tex, vec2 uv, vec2 screen_coords)
{
    uv.x += sin(uv.y * 20.0 + time * 3.0) * 0.01;
    vec4 c = Texel(tex, uv) * color;
    float glow = 0.5 + 0.5 * sin(time + uv.x * 6.0);
    return vec4(c.rgb * (0.8 + 0.4 * glow), c.a);
}
`;

const GITIGNORE = `*.love
build/
`;

export const templates: ProjectTemplate[] = [
  {
    id: 'love-empty', name: 'Vazio', icon: 'file',
    description: 'main.lua e conf.lua mínimos com love.load/update/draw.',
    files: [
      { path: 'conf.lua', content: conf('Meu Jogo', 800, 600) },
      { path: 'main.lua', content: EMPTY_MAIN },
      { path: '.gitignore', content: GITIGNORE },
    ],
    manifest: { resolution: { width: 800, height: 600 }, orientation: 'landscape' },
  },
  {
    id: 'love-platformer', name: 'Plataforma', icon: 'love-platformer',
    description: 'Gravidade, pulo, moedas e botões de toque na tela (módulos com require).',
    files: [
      { path: 'conf.lua', content: conf('Plataforma', 800, 450) },
      { path: 'main.lua', content: PLATFORMER_MAIN },
      { path: 'player.lua', content: PLATFORMER_PLAYER },
      { path: 'controls.lua', content: PLATFORMER_CONTROLS },
      { path: '.gitignore', content: GITIGNORE },
    ],
    manifest: { resolution: { width: 800, height: 450 }, orientation: 'landscape' },
  },
  {
    id: 'love-topdown', name: 'Top-down com toque', icon: 'gamepad',
    description: 'Retrato, joystick virtual por toque + teclado, coleta de gemas.',
    files: [
      { path: 'conf.lua', content: conf('Top-down', 360, 640) },
      { path: 'main.lua', content: TOPDOWN_MAIN },
      { path: '.gitignore', content: GITIGNORE },
    ],
    manifest: { resolution: { width: 360, height: 640 }, orientation: 'portrait' },
  },
  {
    id: 'love-physics', name: 'Física', icon: 'box',
    description: 'love.physics: mundo, corpos, formas, rampa e callbacks de contato.',
    files: [
      { path: 'conf.lua', content: conf('Física', 800, 600) },
      { path: 'main.lua', content: PHYSICS_MAIN },
      { path: '.gitignore', content: GITIGNORE },
    ],
    manifest: { resolution: { width: 800, height: 600 }, orientation: 'landscape' },
  },
  {
    id: 'love-shader', name: 'Shader', icon: 'prism',
    description: 'Canvas + pixel shader GLSL animado (extern/send).',
    files: [
      { path: 'conf.lua', content: conf('Shader', 800, 600) },
      { path: 'main.lua', content: SHADER_MAIN },
      { path: 'wave.glsl', content: SHADER_GLSL },
      { path: '.gitignore', content: GITIGNORE },
    ],
    manifest: { resolution: { width: 800, height: 600 }, orientation: 'landscape' },
  },
];
