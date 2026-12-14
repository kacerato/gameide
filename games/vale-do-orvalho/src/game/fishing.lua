-- Pesca: lançar a linha (vara) na água, esperar a mordida, fisgar no tempo certo e vencer o
-- minigame da BARRA DE TENSÃO: segure "usar" para puxar (a tensão sobe), solte para dar linha
-- (a tensão cai). Manter o marcador dentro da faixa verde enche a captura; tensão no máximo
-- arrebenta a linha; captura zerada deixa o peixe escapar.
local State = require 'src.game.state'
local Inv = require 'src.game.inventory'
local Input = require 'src.core.input'
local Events = require 'src.core.events'
local Assets = require 'src.core.assets'
local Manifest = require 'src.core.manifest'
local Screen = require 'src.core.screen'
local Clock = require 'src.game.clock'
local FISH = require 'src.data.fish'
local ITEMS = require 'src.data.items'
local Text = require 'src.ui.text'
local Panel = require 'src.ui.panel'
local Cam = require 'src.world.camera'
local FX = require 'src.fx.fx'
local U = require 'src.lib.util'

local F = { CUSTO = 3 }

--- tipo de água do mapa atual
function F.localDe(map)
  return map.props.pesca or (map.props.mina and 'mina') or (map.id == 'praia' and 'mar') or 'lago'
end

--- peixes possíveis agora
function F.candidatos(loc)
  local g = State.current
  local est = State.estacao()
  local h = g.minutos / 60
  local r = {}
  for _, f in ipairs(FISH) do
    if U.contains(f.locais, loc) and U.contains(f.estacoes, est) and h >= f.horas[1] and h <= f.horas[2] then
      local peso = f.peso
      if f.chuva and Clock.chovendo() then peso = peso * 3 end
      r[#r + 1] = { f = f, peso = peso }
    end
  end
  return r
end

function F.sortear(loc)
  local c = F.candidatos(loc)
  if #c == 0 then return nil end
  local total = 0
  for _, x in ipairs(c) do total = total + x.peso end
  local v = love.math.random() * total
  for _, x in ipairs(c) do v = v - x.peso if v <= 0 then return x.f end end
  return c[#c].f
end

--- procura o ponto de água à frente (até 3 tiles)
function F.alvo(World)
  local p = World.player
  local v = p.DIRV[p.dir]
  local tx0, ty0 = p:tile()
  local best
  for k = 1, 3 do
    local tx, ty = tx0 + v[1] * k, ty0 + v[2] * k
    if World.map:isWater(tx, ty) then best = { tx, ty } end
  end
  return best
end

--- camada de UI da pesca (bloqueia o jogo enquanto dura)
function F.start(World, UI)
  local alvo = F.alvo(World)
  if not alvo then return false end
  local g = State.current
  if g.energia < F.CUSTO then UI.toast('Lia está cansada demais para pescar.', 'icones:status_energia') return true end
  g.energia = g.energia - F.CUSTO
  local loc = F.localDe(World.map)
  local p = World.player
  local L = { kind = 'pesca', tela = true, fase = 'lancar', t = 0, bx = alvo[1] * 16 + 8, by = alvo[2] * 16 + 10, loc = loc }
  L.espera = 1.5 + love.math.random() * 4
  p.actor:play('lancar_' .. p.dir, true)
  p.actor.forceOnce = true
  Events.emit('som', 'pesca_lancar')

  local function fim(msg, icon)
    print('[pesca] ' .. tostring(msg))
    p.actor.forceOnce = false
    p.actor:play('parada_' .. p.dir, true)
    UI.pop(L)
    if msg then UI.toast(msg, icon) end
  end

  L.update = function(self, dt)
    self.t = self.t + dt
    p.actor.t = math.min(self.t, 0.7) * 8
    if Input.pressed('cancelar') and self.fase ~= 'mini' then fim('Linha recolhida.') return end
    if self.fase == 'lancar' then
      if self.t > 0.6 then self.fase = 'esperar' self.t = 0 FX.burst(self.bx, self.by, 'agua', 6, 10) end
    elseif self.fase == 'esperar' then
      if self.t > self.espera then
        self.peixe = F.sortear(loc)
        if not self.peixe then fim('Nada parece morder aqui agora.') return end
        self.fase = 'fisgou' self.t = 0
        Events.emit('som', 'pesca_fisgou')
        Cam.shake(0.8, 0.1)
      elseif Input.pressed('usar') or Input.pressed('interagir') then
        fim('Cedo demais! Espere o peixe morder.')
      end
    elseif self.fase == 'fisgou' then
      if Input.pressed('usar') or Input.pressed('interagir') or #Input.taps > 0 then
        Input.taps = {}
        local d = self.peixe.dificuldade
        self.fase = 'mini' self.t = 0
        self.tensao, self.progresso = 0.45, 0.3
        self.zona, self.zonaV = 0.5, 0
        self.largura = 0.34 - d * 0.16
        self.forca = 0
        self.picos = 0
      elseif self.t > (Input.touchMode and 1.4 or 0.9) then -- toque tem mais latência que teclado
        fim('O peixe escapou... Aperte assim que ele morder.')
        Events.emit('som', 'pesca_escapou')
      end
    elseif self.fase == 'mini' then
      local d = self.peixe.dificuldade
      local puxando = Input.isDown('usar') or Input.isDown('interagir') or Input.pointer.down or next(Input.touches) ~= nil
      -- o peixe dá puxões aleatórios
      if love.math.random() < dt * (1 + d * 3) then self.forca = (love.math.random() - 0.3) * (0.6 + d) end
      self.forca = self.forca * (1 - 2.5 * dt)
      self.tensao = U.clamp(self.tensao + ((puxando and 0.75 or -0.6) + self.forca) * dt, 0, 1)
      -- a faixa boa passeia
      self.zonaV = self.zonaV + (love.math.random() - 0.5) * dt * (1 + d * 4)
      self.zonaV = U.clamp(self.zonaV, -0.35 - d * 0.3, 0.35 + d * 0.3)
      self.zona = self.zona + self.zonaV * dt
      local h = self.largura / 2
      if self.zona < 0.15 + h then self.zona = 0.15 + h self.zonaV = math.abs(self.zonaV) end
      if self.zona > 0.85 - h then self.zona = 0.85 - h self.zonaV = -math.abs(self.zonaV) end
      local dentro = math.abs(self.tensao - self.zona) <= h
      self.dentro = dentro
      self.progresso = U.clamp(self.progresso + (dentro and 0.32 or -(0.2 + d * 0.15)) * dt, 0, 1)
      if self.tensao > 0.92 then self.picos = self.picos + dt end
      if self.tensao >= 1 then fim('A linha arrebentou! Solte antes de a tensão chegar ao fim.') Events.emit('som', 'pesca_escapou') return end
      if self.progresso <= 0 then fim('O ' .. ITEMS[self.peixe.id].nome:lower() .. ' escapou.') Events.emit('som', 'pesca_escapou') return end
      if self.progresso >= 1 then
        local q = self.picos < 0.2 and d > 0.4 and 2 or (self.picos < 0.6 and 1 or 0)
        local left = Inv.add(self.peixe.id, 1, q)
        g.stats.peixes = (g.stats.peixes or 0) + 1
        Events.emit('som', 'pesca_pegou')
        FX.float(p.x, p.y - 22, ITEMS[self.peixe.id].nome .. (q == 2 and ' (ouro)' or q == 1 and ' (prata)' or ''), { 0.6, 0.85, 0.97 })
        Events.emit('peixe', self.peixe.id)
        fim(left > 0 and 'Mochila cheia: o peixe voltou para a água.' or ('Você pescou: ' .. ITEMS[self.peixe.id].nome .. '!'), ITEMS[self.peixe.id].icone)
      end
    end
  end

  L.draw = function(self)
    -- flutuador e linha (no mundo)
    local sx, sy = Cam.toScreen(self.bx, self.by)
    local px, py = Cam.toScreen(p.x + (p.DIRV[p.dir][1] * 8), p.y - 14)
    if self.fase ~= 'lancar' then
      local bob = self.fase == 'fisgou' and math.sin(self.t * 40) * 2 or math.sin(self.t * 3) * 1
      love.graphics.setColor(0.92, 0.94, 0.97, 0.8)
      love.graphics.line(px, py, sx, sy + bob)
      love.graphics.setColor(1, 1, 1, 1)
      local atlas, clip = Manifest.efeito('flutuador')
      if atlas then
        Assets.draw(atlas, clip.frames[math.floor(self.t * clip.fps) % #clip.frames + 1], sx, sy + bob + 4, 0.5, 1)
      else
        love.graphics.setColor(0.91, 0.27, 0.22) love.graphics.circle('fill', sx, sy + bob, 2) love.graphics.setColor(1, 1, 1)
      end
    end
    if self.fase == 'mini' then
      local x, y, w = math.floor(Screen.w / 2 - 100), Screen.h - Screen.safe.b - 72, 200
      Panel.draw('madeira', x, y, w, 34)
      Text.print('Tensão', x + 6, y + 4, Text.C.tinta)
      -- barra
      local bx, bw = x + 8, w - 16
      love.graphics.setColor(0.25, 0.15, 0.19) love.graphics.rectangle('fill', bx, y + 14, bw, 8)
      love.graphics.setColor(0.52, 0.78, 0.41)
      love.graphics.rectangle('fill', bx + (self.zona - self.largura / 2) * bw, y + 14, self.largura * bw, 8)
      love.graphics.setColor(0.91, 0.27, 0.22) love.graphics.rectangle('fill', bx + bw * 0.92, y + 14, bw * 0.08, 8)
      local mx = bx + self.tensao * bw
      love.graphics.setColor(self.dentro and 1 or 0.97, self.dentro and 1 or 0.76, self.dentro and 1 or 0.51)
      love.graphics.rectangle('fill', mx - 1, y + 12, 3, 12)
      -- captura
      love.graphics.setColor(0.25, 0.15, 0.19) love.graphics.rectangle('fill', bx, y + 26, bw, 3)
      love.graphics.setColor(0.6, 0.85, 0.97) love.graphics.rectangle('fill', bx, y + 26, bw * self.progresso, 3)
      love.graphics.setColor(1, 1, 1, 1)
      Text.printr(Input.touchMode and 'Segure para puxar' or 'Segure Espaço para puxar', x + w - 6, y + 4, Text.C.tinta)
    elseif self.fase == 'esperar' or self.fase == 'fisgou' then
      local mordeu = self.fase == 'fisgou'
      local aviso = mordeu and (Input.touchMode and 'Toque para fisgar!' or 'Fisgue agora!') or 'Esperando...'
      local w, y = Text.width(aviso) + 18, Screen.safe.t + 46
      Panel.draw(mordeu and 'ativo' or 'papel', math.floor((Screen.w - w) / 2), y, w, 22)
      Text.printc(aviso, math.floor(Screen.w / 2), y + 6, Text.C.tinta)
    end
  end
  UI.push(L)
  return true
end

return F
