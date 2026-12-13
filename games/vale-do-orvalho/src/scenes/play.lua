-- Cena de jogo: liga mundo, relógio, moradores, ações e interface.
local Input = require 'src.core.input'
local Events = require 'src.core.events'
local Audio = require 'src.core.audio'
local State = require 'src.game.state'
local Clock = require 'src.game.clock'
local NPCs = require 'src.game.npcs'
local Inv = require 'src.game.inventory'
local Actions = require 'src.game.actions'
local World = require 'src.world.world'
local Cam = require 'src.world.camera'
local UI = require 'src.ui.ui'
local Text = require 'src.ui.text'
local Assets = require 'src.core.assets'

local Play = { debug = false }
local subs = {}

local SONS = { enxada = 'enxada', regar = 'regar', colher = 'colher', porta = 'porta', menu = 'menu', clique = 'clique', erro = 'erro' }

function Play.enter(g, fresh)
  for _, off in ipairs(subs) do off() end
  subs = {}
  UI.stack = {}
  Actions.setup(World, UI)
  World.maps = {}
  World.player = nil
  NPCs.init()
  World.enter(g.mapa, fresh and g.entrada or nil, not fresh and g.x or nil, not fresh and g.y or nil, g.dir)
  NPCs.snap(World)
  subs[#subs + 1] = Events.on('minuto', function() NPCs.onTime(World) end)
  subs[#subs + 1] = Events.on('desmaio', function() if not UI.blocking() then Actions.sleep(true) else Play.pendingFaint = true end end)
  subs[#subs + 1] = Events.on('som', function(n) Audio.play(SONS[n] or n, 0.1) end)
  subs[#subs + 1] = Events.on('mapa', function(id, map) Audio.music(map.props.musica or id, State.estacao()) end)
  subs[#subs + 1] = Events.on('hora', function(h)
    if h == 22 then UI.toast('Já está tarde. Lia deveria ir dormir.', 'icones:estacao_noite') end
    if h == 24 then UI.toast('Meia-noite! Durma antes das 2h.', 'icones:estacao_noite') end
  end)
  Audio.music(World.map.props.musica or World.map.id, State.estacao())
  if fresh then
    UI.say(nil, {
      'Querida Lia: o pomar agora é seu. Cuide da terra como cuidou dos seus mapas.',
      'Regue cedo, antes das 8h: o orvalho do vale faz as plantas crescerem mais rápido. Com amor, vovó Rosa.',
    })
    UI.toast('Use a enxada no campo, plante e regue. A caixa de envio fica ao lado da casa.', 'icones:kit_enxada')
  end
end

function Play.update(dt)
  local g = State.current
  local blocking = UI.blocking()
  local ctx = (not blocking) and Actions.contextLabel() or nil
  Play.ctx = ctx
  UI.layoutTouch(ctx, blocking)
  UI.update(dt)
  if blocking then return end
  if Play.pendingFaint then Play.pendingFaint = false Actions.sleep(true) return end
  -- entrada de jogo
  if Input.pressed('pausa') then UI.open('pausa') return end
  if Input.pressed('inventario') then UI.open('inventario') return end
  for i = 1, State.HOTBAR do if Input.pressed('hot' .. i) then Inv.select(i) end end
  if Input.pressed('hot_prox') or Input.wheel < 0 then Inv.select(g.hot + 1) end
  if Input.pressed('hot_ant') or Input.wheel > 0 then Inv.select(g.hot - 1 + State.HOTBAR) end
  if Input.pressed('debug') then Play.debug = not Play.debug end
  UI.hotbarTaps()
  if World.fadeDir == 0 then
    if Input.pressed('usar') then Actions.use() end
    if Input.pressed('interagir') then Actions.interact(false) end
    -- toque no mundo: interage com o que estiver à frente; toque perto vira para lá
    for _, t in ipairs(Input.taps) do
      local wx, wy = Cam.toWorld(t.x, t.y)
      local p = World.player
      local dx, dy = wx - p.x, wy - (p.y - 6)
      if math.abs(dx) < 28 and math.abs(dy) < 28 then
        if math.abs(dx) > math.abs(dy) then p.dir = dx > 0 and 'leste' or 'oeste' else p.dir = dy > 0 and 'sul' or 'norte' end
        if Actions.contextLabel() then Actions.interact(false) else Actions.use() end
      end
    end
    Clock.update(dt)
  end
  World.update(dt)
end

function Play.draw()
  World.draw(Text.font())
  if not UI.blocking() or UI.top().kind == 'dialogo' or UI.top().kind == 'confirm' or UI.top().kind == 'sono' then
    if not (UI.top() and UI.top().kind == 'dialogo') then UI.drawHUD(Play.ctx) end
  end
  local Cam_ = Cam
  require('src.fx.fx').drawScreen(Cam_)
  UI.drawLayers()
  if Play.debug then
    local p = World.player
    local tx, ty = p:facingTile()
    local lines = {
      string.format('FPS %d  mapa %s  pos %d,%d  alvo %d,%d', love.timer.getFPS(), World.map.id, math.floor(p.x), math.floor(p.y), tx, ty),
      string.format('dia %d %s  %s  clima %s  energia %d', State.current.dia, State.estacao(), Clock.texto(), State.current.clima, State.current.energia),
    }
    for i, l in ipairs(lines) do Text.shadow(l, 4, 40 + i * 10) end
  end
end

return Play
