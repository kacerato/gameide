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
end

function Title.draw()
  love.graphics.draw(Assets.image('assets/fundo.png'), 0, 0)
  local logo = Assets.image('assets/logo.png')
  local bob = math.sin(Title.t * 1.6) * 2
  love.graphics.draw(logo, math.floor((Screen.w - logo:getWidth()) / 2), math.floor(6 + bob))
  if not Title.menu then
    if math.floor(Title.t * 1.5) % 2 == 0 then
      local j = Assets.image('assets/jogar.png')
      love.graphics.draw(j, math.floor((Screen.w - j:getWidth()) / 2), 150)
    end
  else
    Gui.begin('titulo')
    if not UI.blocking() then Gui.navigate() end
    local y = 88
    Panel.draw('madeira', 110, y - 6, 100, Title.latest and 88 or 68)
    if Title.latest then
      if Gui.button('cont', 116, y, 88, 17, 'Continuar') then Events.emit('carregar', Title.latest) end
      y = y + 20
    end
    if Gui.button('novo', 116, y, 88, 17, 'Novo jogo') then
      if Title.latest then
        UI.confirm('Começar um jogo novo? Ele será salvo num espaço livre (ou no 1).', function() Events.emit('novojogo') end)
      else Events.emit('novojogo') end
    end
    y = y + 20
    if Gui.button('carr', 116, y, 88, 17, 'Carregar') then UI.open('slots', 'carregar') end
    y = y + 20
    if Gui.button('opc', 116, y, 88, 17, 'Opções') then UI.open('opcoes') end
  end
  Text.print('v0.4', 4, 170, { 1, 1, 1 }, 0.5)
  UI.drawLayers()
end

return Title
