-- Tela de título: ilustração, logo e menu (novo jogo, continuar, carregar).
local Assets = require 'src.core.assets'
local Input = require 'src.core.input'
local Screen = require 'src.core.screen'
local Save = require 'src.game.save'
local Gui = require 'src.ui.gui'
local Text = require 'src.ui.text'
local Panel = require 'src.ui.panel'
local UI = require 'src.ui.ui'
local Events = require 'src.core.events'
local Audio = require 'src.core.audio'

local Title = { t = 0 }

function Title.enter()
  Title.t = 0
  Title.latest = Save.latest()
  Title.menu = false
  UI.stack = {}
  Audio.music('titulo')
end

function Title.update(dt)
  Title.t = Title.t + dt
  if UI.blocking() then UI.update(dt) return end
  if not Title.menu and Title.t > 0.3 and (Input.pressed('usar') or Input.pressed('interagir') or #Input.taps > 0) then
    Title.menu = true
    Input.taps = {}
    Input.consume('usar') Input.consume('interagir')
  end
  -- modo de teste (QA no aparelho): 5 toques na versão, no canto de baixo
  if Title.menu and Input.tapIn(0, Screen.h - 30, 60, 30) then
    Title.toquesVersao = (Title.toquesVersao or 0) + 1
    if Title.toquesVersao >= 5 and not UI.devMode then UI.devMode = true UI.toast('Modo de teste ligado (pausa > Teste)') end
  end
end

function Title.draw()
  -- ilustração cobre a tela inteira (telas largas cortam um pouco em cima e embaixo)
  local bg = Assets.image('assets/fundo.png')
  local k = math.max(Screen.w / bg:getWidth(), Screen.h / bg:getHeight())
  love.graphics.draw(bg, math.floor((Screen.w - bg:getWidth() * k) / 2), math.floor((Screen.h - bg:getHeight() * k) / 2), 0, k, k)
  local logo = Assets.image('assets/logo.png')
  local bob = math.sin(Title.t * 1.6) * 2
  local zoom = Title.menu and Title.latest and 0.68 or (Title.menu and 0.91 or 1)
  love.graphics.draw(logo, math.floor((Screen.w - logo:getWidth() * zoom) / 2), UI.oy() + math.floor(5 + bob), 0, zoom, zoom)
  if not Title.menu then
    if math.floor(Title.t * 1.5) % 2 == 0 then
      local j = Assets.image('assets/jogar.png')
      love.graphics.draw(j, math.floor((Screen.w - j:getWidth()) / 2), Screen.h - 32 - Screen.safe.b)
    end
  else
    love.graphics.push()
    love.graphics.translate(UI.ox(), UI.oy())
    Gui.ox, Gui.oy = UI.ox(), UI.oy()
    local taps = Input.taps
    Gui.inativa = UI.blocking()
    if Gui.inativa then Input.taps = {} end
    Gui.begin('titulo')
    if not UI.blocking() then Gui.navigate() end
    local y = Title.latest and 74 or 96
    Panel.draw('madeira', 106, y - 6, 108, Title.latest and 106 or 82)
    if Title.latest then
      if Gui.button('cont', 112, y, 96, 22, 'Continuar') then Events.emit('carregar', Title.latest) end
      y = y + 24
    end
    if Gui.button('novo', 112, y, 96, 22, 'Novo jogo') then
      if Title.latest then
        UI.confirm('Começar um jogo novo? Ele será salvo num espaço livre (ou no 1).', function() Events.emit('novojogo') end)
      else Events.emit('novojogo') end
    end
    y = y + 24
    if Gui.button('carr', 112, y, 96, 22, 'Carregar') then UI.open('slots', 'carregar') end
    y = y + 24
    if Gui.button('opc', 112, y, 96, 22, 'Opções') then UI.open('opcoes') end
    Gui.inativa = false
    Input.taps = taps
    Gui.ox, Gui.oy = 0, 0
    love.graphics.pop()
  end
  Text.print('v0.4', Screen.safe.l + 4, Screen.h - 22, { 1, 1, 1 }, 0.5)
  UI.drawLayers()
end

return Title
