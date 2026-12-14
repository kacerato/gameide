-- Aplicação: cenas (título/jogo), eventos globais (novo jogo, carregar, voltar ao título), opções.
local Screen = require 'src.core.screen'
local Input = require 'src.core.input'
local Events = require 'src.core.events'
local Audio = require 'src.core.audio'
local Assets = require 'src.core.assets'
local json = require 'src.lib.json'
local State = require 'src.game.state'
local Save = require 'src.game.save'
local UI = require 'src.ui.ui'
local Title = require 'src.scenes.title'
local Play = require 'src.scenes.play'

local App = { scene = nil }

local function setScene(s, ...)
  App.scene = s
  if s.enter then s.enter(...) end
end

local function loadOptions()
  local s = love.filesystem.read('opcoes.json')
  if s then
    local ok, o = pcall(json.decode, s)
    if ok and type(o) == 'table' then for k, v in pairs(o) do UI.opcoes[k] = v end end
  end
  Audio.setVolumes(UI.opcoes.musica, UI.opcoes.efeitos)
end

local function saveOptions()
  love.filesystem.write('opcoes.json', json.encode(UI.opcoes))
  Audio.setVolumes(UI.opcoes.musica, UI.opcoes.efeitos)
end

function App.load(args)
  love.graphics.setDefaultFilter('nearest', 'nearest')
  Screen.load()
  love.graphics.setFont(Assets.font())
  Screen.font = Assets.font()
  loadOptions()
  -- eventos permanentes do app
  Events.on('opcoes', saveOptions)
  Events.on('novojogo', function()
    local g = State.new('Lia')
    local slot = 1
    for i = 1, Save.SLOTS do if not Save.read(i) then slot = i break end end
    Save.slot = slot
    setScene(Play, g, true)
    Save.write(slot)
  end)
  Events.on('carregar', function(n)
    if Save.load(n) then setScene(Play, State.current, false)
    else UI.toast('Não foi possível carregar o espaço ' .. n .. '.') end
  end)
  Events.on('titulo', function() Audio.stopMusic() setScene(Title) end)
  -- atalho de desenvolvimento: love . --novo (começa direto no jogo)
  local quick = false
  -- simular outra tela no PC: --tela=1386x640 (ex.: celular 21:9)
  for _, a in ipairs(args or {}) do
    local tw, th = tostring(a):match('^%-%-tela=(%d+)x(%d+)$')
    if tw then love.window.setMode(tonumber(tw), tonumber(th), { resizable = true }) Screen.resize(love.graphics.getDimensions()) end
  end
  for _, a in ipairs(args or {}) do
    if a == '--novo' then quick = true end
    if a == '--prints' then
      require('src.dev.prints').start(App)
      setScene(Title)
      return
    end
    if a == '--teste-ui' or a == '--capturas-ui' then
      local ok, result = xpcall(function() return require('src.dev.teste_ui').run(a == '--capturas-ui') end, debug.traceback)
      if not ok then print(result) end
      love.event.quit(ok and result and 0 or 1)
      setScene(Title)
      return
    end
    if a == '--teste' then
      local ok, res = xpcall(function() return require('src.dev.teste').run() end, debug.traceback)
      if not ok then print('ERRO NO TESTE: ' .. tostring(res)) end
      love.event.quit((ok and res) and 0 or 1)
      setScene(Title)
      return
    end
  end
  if quick then Events.emit('novojogo') else setScene(Title) end
end

function App.update(dt)
  if App.coroutine then
    local ok, err = coroutine.resume(App.coroutine)
    if not ok then print('ERRO NOS PRINTS: ' .. tostring(err) .. '\n' .. debug.traceback(App.coroutine)) love.event.quit(1) App.coroutine = nil return end
    if coroutine.status(App.coroutine) == 'dead' then App.coroutine = nil end
  end
  if App.scene.update then App.scene.update(dt) end
end

function App.draw()
  Screen.begin()
  App.scene.draw()
  Screen.finish()
  Input.endFrame()
end

function App.resize(w, h) Screen.resize(w, h) end

function App.input(name, ...)
  if name == 'reset' then
    -- app em segundo plano: solta toques/teclas presos e pausa o jogo
    Input.reset()
    Events.emit('segundo_plano')
    return
  end
  local fn = Input[name]
  if fn then fn(...) end
end

function App.quit() return false end

return App
