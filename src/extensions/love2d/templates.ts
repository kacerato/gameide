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
  -- no celular a janela ocupa a tela inteira (retrato ou paisagem): o jogo se adapta em love.resize
  t.window.resizable = true
  t.window.minwidth = 240
  t.window.minheight = 240
  t.window.highdpi = true
  t.window.vsync = 1${extra}
end
`;

const EMPTY_MAIN = `-- Seu jogo LÖVE começa aqui.
-- Documentação: aba Docs (love.graphics, love.keyboard, love.touch...)
-- Tudo é calculado a partir do tamanho da janela: funciona em retrato, paisagem e qualquer resolução.

local W, H -- tamanho atual da janela

function love.load()
  W, H = love.graphics.getDimensions()
  x, y = W / 2, H / 2
  speed = 200
end

function love.resize(w, h)
  -- mantém a posição proporcional ao mudar de tamanho (girar o celular, redimensionar a janela)
  x, y = x / W * w, y / H * h
  W, H = w, h
end

function love.update(dt)
  if love.keyboard.isDown("left", "a") then x = x - speed * dt end
  if love.keyboard.isDown("right", "d") then x = x + speed * dt end
  if love.keyboard.isDown("up", "w") then y = y - speed * dt end
  if love.keyboard.isDown("down", "s") then y = y + speed * dt end
  x = math.max(24, math.min(W - 24, x))
  y = math.max(24, math.min(H - 24, y))
end

function love.draw()
  local sx, sy, sw = love.window.getSafeArea() -- evita entalhe e cantos arredondados
  love.graphics.setColor(0.91, 0.29, 0.6)
  love.graphics.circle("fill", x, y, 24)
  love.graphics.setColor(1, 1, 1)
  love.graphics.printf("Olá, LÖVE! Use as setas ou toque na tela.", sx + 10, sy + 10, sw - 20)
end

function love.touchpressed(id, tx, ty)
  x, y = tx, ty
end

function love.keypressed(key)
  if key == "escape" then love.event.quit() end
end
`;

const PLATFORMER_MAIN = `-- Plataforma: gravidade, pulo, plataformas e controles de toque
-- A fase tem 800x450 unidades; a câmera escala e segue o jogador para caber em
-- qualquer tela (retrato, paisagem, tablet, 21:9). Os botões ficam na tela, presos às bordas.
local Player = require("player")
local controls = require("controls")

local LEVEL_W, LEVEL_H = 800, 450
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
local cam = { x = 0, y = 0, scale = 1 }

local function layout(w, h)
  -- mostra pelo menos 400 unidades de largura e a fase inteira na altura
  cam.scale = math.min(h / LEVEL_H, w / 400)
  controls.layout(w, h)
end

local function updateCamera()
  local w, h = love.graphics.getDimensions()
  local viewW, viewH = w / cam.scale, h / cam.scale
  if viewW >= LEVEL_W then
    cam.x = (LEVEL_W - viewW) / 2 -- sobra espaço: centraliza a fase
  else
    local target = player.x + player.w / 2 - viewW / 2
    cam.x = math.max(0, math.min(LEVEL_W - viewW, target))
  end
  -- chão na parte de baixo; se sobra altura (retrato), sobe a fase para os botões não cobrirem o chão
  local spare = viewH - LEVEL_H
  local band = (h - controls.top() + 8) / cam.scale
  cam.y = LEVEL_H - viewH + math.max(0, math.min(spare, band))
end

function love.load()
  love.graphics.setBackgroundColor(0.11, 0.12, 0.2)
  player = Player.new(60, 300)
  for i, p in ipairs(platforms) do
    if i > 1 then table.insert(coins, { x = p.x + p.w / 2, y = p.y - 24, taken = false }) end
  end
  layout(love.graphics.getDimensions())
  updateCamera()
end

function love.resize(w, h)
  layout(w, h)
  updateCamera()
end

local function overlaps(a, b)
  return a.x < b.x + b.w and b.x < a.x + a.w and a.y < b.y + b.h and b.y < a.y + a.h
end

function love.update(dt)
  local input = controls.read()
  player:update(dt, input, platforms)
  player.x = math.max(0, math.min(LEVEL_W - player.w, player.x))
  for _, c in ipairs(coins) do
    if not c.taken and overlaps(player, { x = c.x - 8, y = c.y - 8, w = 16, h = 16 }) then
      c.taken = true
      score = score + 1
    end
  end
  if player.y > LEVEL_H + 100 then player:respawn() end
  updateCamera()
end

function love.draw()
  love.graphics.push()
  love.graphics.scale(cam.scale)
  love.graphics.translate(-cam.x, -cam.y)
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
  love.graphics.pop()

  -- interface em coordenadas de tela, dentro da área segura
  local sx, sy = love.window.getSafeArea()
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Moedas: " .. score .. " / " .. #coins, sx + 12, sy + 12)
  controls.draw()
end

function love.keypressed(key)
  if key == "space" or key == "up" or key == "w" then player:jump() end
  if key == "escape" then love.event.quit() end
end

function love.touchpressed(id, x, y)
  if controls.touchpressed(id, x, y) == "jump" then player:jump() end
end

function love.touchmoved(id, x, y)
  controls.touchmoved(id, x, y)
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
-- Posições e tamanhos saem do tamanho da janela e da área segura (entalhe, barra de gestos):
-- chame controls.layout(w, h) no love.load e no love.resize.
local controls = {}
local buttons = {}
local held = {} -- touch id -> nome do botão

function controls.layout(w, h)
  local sx, sy, sw, sh = love.window.getSafeArea()
  local size = math.max(56, math.min(110, math.min(w, h) * 0.16))
  local gap = size * 0.25
  local margin = math.max(12, size * 0.25)
  local bottom = sy + sh - margin - size
  buttons = {
    left = { x = sx + margin, y = bottom, w = size, h = size, label = "<" },
    right = { x = sx + margin + size + gap, y = bottom, w = size, h = size, label = ">" },
    jump = { x = sx + sw - margin - size * 1.2, y = bottom, w = size * 1.2, h = size, label = "PULO" },
  }
end
controls.load = controls.layout -- nome antigo

-- y do topo dos botões (para a câmera deixar o chão acima deles)
function controls.top()
  local top = math.huge
  for _, b in pairs(buttons) do top = math.min(top, b.y) end
  return top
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

-- arrastar o dedo de < para > troca de botão sem levantar
function controls.touchmoved(id, x, y)
  if held[id] and held[id] ~= "jump" then
    local name = hit(x, y)
    if name and name ~= "jump" then held[id] = name end
  end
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
  local font = love.graphics.getFont()
  for name, b in pairs(buttons) do
    local active = false
    for _, n in pairs(held) do if n == name then active = true end end
    love.graphics.setColor(1, 1, 1, active and 0.45 or 0.2)
    love.graphics.rectangle("fill", b.x, b.y, b.w, b.h, 12)
    love.graphics.setColor(1, 1, 1, 0.9)
    love.graphics.printf(b.label, b.x, b.y + (b.h - font:getHeight()) / 2, b.w, "center")
  end
end

return controls
`;

const TOPDOWN_MAIN = `-- Top-down com joystick virtual (toque) e teclado
-- A arena é a área segura da tela: limites, tamanhos e velocidade saem de
-- love.graphics.getDimensions() e são recalculados em love.resize (girar o celular,
-- tablet, 21:9, janela redimensionada).
local arena = { x = 0, y = 0, w = 360, h = 640 } -- recalculada em layout()
local unit = 1 -- escala da interface: 1 = tela de 360 px no lado menor
local player = { x = 0, y = 0, r = 14, speed = 160 }
local stick = { active = false, id = nil, cx = 0, cy = 0, x = 0, y = 0, radius = 50 }
local gems = {}
local score = 0
local HUD = 40 -- faixa do placar no topo, em unidades

local function spawnGem()
  local m = 20 * unit
  table.insert(gems, {
    u = love.math.random(), v = love.math.random(), t = 0, -- posição relativa (0..1): sobrevive a mudança de tamanho
    x = 0, y = 0,
  })
  local g = gems[#gems]
  g.x = arena.x + m + g.u * (arena.w - 2 * m)
  g.y = arena.y + HUD * unit + g.v * (arena.h - HUD * unit - m)
end

local function layout(w, h)
  local sx, sy, sw, sh = love.window.getSafeArea()
  local old = { x = arena.x, y = arena.y, w = arena.w, h = arena.h }
  arena = { x = sx, y = sy, w = sw, h = sh }
  unit = math.max(0.75, math.min(w, h) / 360)
  player.r = 14 * unit
  player.speed = 160 * unit
  stick.radius = 50 * unit
  -- jogador e gemas mantêm a posição relativa
  if old.w > 0 and old.h > 0 and player.x ~= 0 then
    player.x = arena.x + (player.x - old.x) / old.w * arena.w
    player.y = arena.y + (player.y - old.y) / old.h * arena.h
  else
    player.x, player.y = arena.x + arena.w / 2, arena.y + arena.h / 2
  end
  local m = 20 * unit
  for _, g in ipairs(gems) do
    g.x = arena.x + m + g.u * (arena.w - 2 * m)
    g.y = arena.y + HUD * unit + g.v * (arena.h - HUD * unit - m)
  end
  stick.active, stick.id = false, nil
end

function love.load()
  love.graphics.setBackgroundColor(0.08, 0.1, 0.14)
  layout(love.graphics.getDimensions())
  for _ = 1, 8 do spawnGem() end
end

function love.resize(w, h)
  layout(w, h)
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
  local r = player.r
  player.x = math.max(arena.x + r, math.min(arena.x + arena.w - r, player.x + dx * player.speed * dt))
  player.y = math.max(arena.y + HUD * unit + r, math.min(arena.y + arena.h - r, player.y + dy * player.speed * dt))
  for i = #gems, 1, -1 do
    local g = gems[i]
    g.t = g.t + dt
    local ddx, ddy = g.x - player.x, g.y - player.y
    if ddx * ddx + ddy * ddy < (player.r + 8 * unit) ^ 2 then
      table.remove(gems, i)
      score = score + 1
      spawnGem()
    end
  end
end

function love.draw()
  local w, h = love.graphics.getDimensions()
  -- grade do chão (cobre a tela toda, inclusive fora da área segura)
  local step = 40 * unit
  love.graphics.setColor(1, 1, 1, 0.04)
  for gx = 0, w, step do love.graphics.line(gx, 0, gx, h) end
  for gy = 0, h, step do love.graphics.line(0, gy, w, gy) end
  -- gemas
  for _, g in ipairs(gems) do
    love.graphics.setColor(0.3, 0.85, 1)
    love.graphics.push()
    love.graphics.translate(g.x, g.y)
    love.graphics.rotate(g.t * 2)
    love.graphics.scale(unit)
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
    love.graphics.circle("fill", stick.x, stick.y, stick.radius * 0.44)
  end
  -- placar e dica presos às bordas da área segura
  local font = love.graphics.getFont()
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Gemas: " .. score, arena.x + 12, arena.y + 12)
  love.graphics.setColor(1, 1, 1, 0.6)
  love.graphics.printf("Arraste o dedo para mover", arena.x, arena.y + arena.h - font:getHeight() - 12, arena.w, "center")
end

function love.touchpressed(id, x, y)
  if not stick.active then
    stick.active, stick.id = true, id
    -- o centro do joystick nunca fica cortado pela borda da tela
    local r = stick.radius
    x = math.max(arena.x + r, math.min(arena.x + arena.w - r, x))
    y = math.max(arena.y + r, math.min(arena.y + arena.h - r, y))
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
-- Chão e paredes acompanham o tamanho da janela (retrato, paisagem, qualquer resolução):
-- são recriados em love.resize.
local world
local objects = {}
local walls = {} -- corpos estáticos da borda da tela
local W, H

local function buildWalls(w, h)
  for _, b in ipairs(walls) do b:destroy() end
  walls = {}
  local function wall(x, y, ww, hh)
    local body = love.physics.newBody(world, x, y, "static")
    love.physics.newFixture(body, love.physics.newRectangleShape(ww, hh))
    table.insert(walls, body)
  end
  wall(w / 2, h - 20, w, 40) -- chão
  wall(-10, h / 2, 20, h * 3) -- parede esquerda
  wall(w + 10, h / 2, 20, h * 3) -- parede direita
  -- rampa proporcional à tela
  local ramp = love.physics.newBody(world, w * 0.25, h * 0.63, "static")
  love.physics.newFixture(ramp, love.physics.newEdgeShape(-w * 0.19, -h * 0.1, w * 0.19, h * 0.07))
  table.insert(walls, ramp)
  W, H = w, h
end

function love.load()
  love.physics.setMeter(64)
  world = love.physics.newWorld(0, 9.81 * 64, true)
  world:setCallbacks(beginContact)
  local w, h = love.graphics.getDimensions()
  buildWalls(w, h)
  for i = 1, 5 do addBox(w * 0.4 + i * 40, h * 0.17 - i * 50) end
  love.graphics.setBackgroundColor(0.1, 0.1, 0.13)
end

function love.resize(w, h)
  buildWalls(w, h)
  -- objetos que ficaram fora da tela voltam para dentro
  for _, o in ipairs(objects) do
    local x, y = o.body:getPosition()
    if x > w or y > h then
      o.body:setPosition(math.min(x, w - 30), math.min(y, h - 80))
      o.body:setLinearVelocity(0, 0)
    end
  end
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
  -- chão, paredes e rampa
  love.graphics.setColor(0.4, 0.4, 0.45)
  for _, b in ipairs(walls) do
    for _, f in ipairs(b:getFixtures()) do
      local s = f:getShape()
      if s:getType() == "edge" then
        love.graphics.line(b:getWorldPoints(s:getPoints()))
      else
        love.graphics.polygon("fill", b:getWorldPoints(s:getPoints()))
      end
    end
  end
  for _, o in ipairs(objects) do
    if o.flash then love.graphics.setColor(1, 1, 1) else love.graphics.setColor(0.91, 0.29, 0.6) end
    if o.kind == "box" then
      love.graphics.polygon("fill", o.body:getWorldPoints(o.shape:getPoints()))
    else
      love.graphics.circle("fill", o.body:getX(), o.body:getY(), o.r)
    end
  end
  local sx, sy, sw = love.window.getSafeArea()
  love.graphics.setColor(1, 1, 1)
  love.graphics.printf("Toque à esquerda: caixa | à direita: bola | objetos: " .. #objects, sx + 10, sy + 10, sw - 20)
end

function love.mousepressed(x, y, button, istouch)
  if x < W / 2 then addBox(x, y) else addBall(x, y) end
end
`;

const SHADER_MAIN = `-- Shader: efeito de onda + cor aplicado a um Canvas
-- O Canvas tem o tamanho da janela e é recriado em love.resize (retrato, paisagem, qualquer tela).
local canvas
local shader
local time = 0
local enabled = true

function love.load()
  canvas = love.graphics.newCanvas() -- sem argumentos = tamanho da janela
  shader = love.graphics.newShader("wave.glsl")
end

function love.resize(w, h)
  canvas = love.graphics.newCanvas(w, h)
end

local function drawScene()
  local w, h = love.graphics.getDimensions()
  love.graphics.clear(0.1, 0.12, 0.2)
  local size = math.max(48, math.min(w, h) / 8)
  for i = 0, math.ceil(w / size) do
    for j = 0, math.ceil(h / size) do
      local hue = (i + j) / 20
      love.graphics.setColor(0.5 + 0.5 * math.sin(hue * 6.28), 0.5 + 0.5 * math.sin(hue * 6.28 + 2), 0.6, 1)
      love.graphics.rectangle("fill", i * size + 6, j * size + 6, size - 12, size - 12, 8)
    end
  end
  local font = love.graphics.getFont()
  local text = "LÖVE + GLSL"
  local scale = 2
  love.graphics.setColor(1, 1, 1)
  love.graphics.print(text, (w - font:getWidth(text) * scale) / 2, (h - font:getHeight() * scale) / 2, 0, scale, scale)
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
  local sx, sy, sw = love.window.getSafeArea()
  love.graphics.printf("Toque para ligar/desligar o shader", sx + 10, sy + 10, sw - 20)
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
