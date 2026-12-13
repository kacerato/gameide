import type { FileTemplate, ProjectTemplate } from '../../core/types';

export const CONFIG_LUA = (fps = 60) => `-- Configuração de escala de conteúdo (lida antes de main.lua)
application =
{
\tcontent =
\t{
\t\twidth = 320,
\t\theight = 480,
\t\tscale = "letterbox",   -- "letterbox", "zoomEven", "zoomStretch" ou "adaptive"
\t\tfps = ${fps},
\t\t--[[
\t\timageSuffix =
\t\t{
\t\t\t["@2x"] = 2,
\t\t\t["@4x"] = 4,
\t\t},
\t\t--]]
\t},
}
`;

export const BUILD_SETTINGS = (orientation: 'portrait' | 'landscapeRight' = 'portrait') => `-- Configurações de build (Android, iOS, desktop, HTML5)
settings =
{
\torientation =
\t{
\t\tdefault = "${orientation}",
\t\tsupported = { "${orientation}" },
\t},

\tandroid =
\t{
\t\tusesPermissions =
\t\t{
\t\t\t"android.permission.INTERNET",
\t\t},
\t},

\tiphone =
\t{
\t\tplist =
\t\t{
\t\t\tUIStatusBarHidden = true,
\t\t\tUILaunchStoryboardName = "LaunchScreen",
\t\t\tCFBundleDisplayName = "Meu Jogo",
\t\t},
\t},

\twin32 = { preferenceStorage = "registry" },
\twindow =
\t{
\t\tdefaultMode = "normal",
\t\tdefaultViewWidth = 320,
\t\tdefaultViewHeight = 480,
\t\tresizable = true,
\t\ttitleText = { default = "Meu Jogo" },
\t},

\tplugins = {},

\texcludeFiles =
\t{
\t\tall = { "gameide.json", "*.scene.json", ".git*" },
\t},
}
`;

const base = (main: string, extra: FileTemplate[] = [], fps = 60): FileTemplate[] => [
  { path: 'main.lua', content: main },
  { path: 'config.lua', content: CONFIG_LUA(fps) },
  { path: 'build.settings', content: BUILD_SETTINGS() },
  ...extra,
];

const manifest = { settings: { content: { width: 320, height: 480, scale: 'letterbox', fps: 60 } } };

/* ----------------------------------------------------------------- vazio */
const EMPTY_MAIN = `-----------------------------------------------------------------------------------------
-- main.lua
-----------------------------------------------------------------------------------------

display.setStatusBar( display.HiddenStatusBar )
display.setDefault( "background", 0.08, 0.09, 0.14 )

local cx, cy = display.contentCenterX, display.contentCenterY

local titulo = display.newText( { text = "Olá, Solar2D!", x = cx, y = cy - 40, font = native.systemFontBold, fontSize = 28 } )
titulo:setFillColor( 1, 0.55, 0.15 )

local dica = display.newText( { text = "Toque na tela", x = cx, y = cy + 10, fontSize = 16 } )

local function aoTocar( event )
\tif event.phase == "began" then
\t\tlocal c = display.newCircle( event.x, event.y, 6 )
\t\tc:setFillColor( 0.3, 0.7, 1 )
\t\ttransition.to( c, { time = 600, xScale = 6, yScale = 6, alpha = 0, onComplete = display.remove } )
\tend
\treturn true
end
Runtime:addEventListener( "touch", aoTocar )
`;

/* -------------------------------------------------------------- composer */
const COMPOSER_MAIN = `-----------------------------------------------------------------------------------------
-- main.lua — inicia o composer e vai para o menu
-----------------------------------------------------------------------------------------
local composer = require( "composer" )

display.setStatusBar( display.HiddenStatusBar )
display.setDefault( "background", 0.07, 0.08, 0.12 )

-- valores compartilhados entre cenas
composer.setVariable( "recorde", 0 )

composer.gotoScene( "scenes.menu" )
`;

const MENU = `local composer = require( "composer" )
local widget = require( "widget" )

local scene = composer.newScene()

-- create: crie os objetos da cena e insira em self.view
function scene:create( event )
\tlocal sceneGroup = self.view
\tlocal cx, cy = display.contentCenterX, display.contentCenterY

\tlocal fundo = display.newRect( sceneGroup, cx, cy, display.actualContentWidth, display.actualContentHeight )
\tfundo:setFillColor( 0.1, 0.13, 0.24 )

\tlocal titulo = display.newText( { parent = sceneGroup, text = "Toque Rápido", x = cx, y = 120, font = native.systemFontBold, fontSize = 32 } )
\ttitulo:setFillColor( 1, 0.6, 0.2 )

\tself.recordeTxt = display.newText( { parent = sceneGroup, text = "", x = cx, y = 170, fontSize = 16 } )

\tlocal jogar = widget.newButton( {
\t\tx = cx, y = cy + 40, width = 180, height = 48, label = "Jogar", shape = "roundedRect", cornerRadius = 10,
\t\tfillColor = { default = { 0.95, 0.45, 0.1 }, over = { 1, 0.6, 0.25 } },
\t\tlabelColor = { default = { 1 }, over = { 1 } }, fontSize = 20,
\t\tonRelease = function()
\t\t\tcomposer.gotoScene( "scenes.game", { effect = "slideLeft", time = 400 } )
\t\tend,
\t} )
\tsceneGroup:insert( jogar )
end

function scene:show( event )
\tif event.phase == "will" then
\t\tself.recordeTxt.text = "Recorde: " .. composer.getVariable( "recorde" )
\tend
end

function scene:hide( event ) end
function scene:destroy( event ) end

scene:addEventListener( "create", scene )
scene:addEventListener( "show", scene )
scene:addEventListener( "hide", scene )
scene:addEventListener( "destroy", scene )

return scene
`;

const GAME = `local composer = require( "composer" )

local scene = composer.newScene()

local pontos, tempo = 0, 15
local alvo, placar, relogio, contador

local function moverAlvo()
\tlocal margem = 40
\talvo.x = math.random( display.screenOriginX + margem, display.screenOriginX + display.actualContentWidth - margem )
\talvo.y = math.random( 120, display.contentHeight - margem )
end

local function aoTocarAlvo( event )
\tif event.phase == "began" then
\t\tpontos = pontos + 1
\t\tplacar.text = "Pontos: " .. pontos
\t\ttransition.to( alvo, { time = 80, xScale = 1.3, yScale = 1.3, transition = easing.outQuad, onComplete = function()
\t\t\talvo.xScale, alvo.yScale = 1, 1
\t\t\tmoverAlvo()
\t\tend } )
\tend
\treturn true
end

local function tique()
\ttempo = tempo - 1
\trelogio.text = tempo .. "s"
\tif tempo <= 0 then
\t\tif pontos > composer.getVariable( "recorde" ) then composer.setVariable( "recorde", pontos ) end
\t\tcomposer.gotoScene( "scenes.menu", { effect = "fade", time = 400 } )
\tend
end

function scene:create( event )
\tlocal sceneGroup = self.view
\tlocal cx = display.contentCenterX

\tplacar = display.newText( { parent = sceneGroup, text = "Pontos: 0", x = cx, y = 40, font = native.systemFontBold, fontSize = 22 } )
\trelogio = display.newText( { parent = sceneGroup, text = "15s", x = cx, y = 72, fontSize = 16 } )
\trelogio:setFillColor( 1, 0.8, 0.3 )

\talvo = display.newCircle( sceneGroup, cx, 260, 28 )
\talvo:setFillColor( 0.2, 0.75, 1 )
\talvo.strokeWidth = 4
\talvo:setStrokeColor( 1 )
\talvo:addEventListener( "touch", aoTocarAlvo )
end

function scene:show( event )
\tif event.phase == "will" then
\t\tpontos, tempo = 0, 15
\t\tplacar.text, relogio.text = "Pontos: 0", "15s"
\t\tmoverAlvo()
\telseif event.phase == "did" then
\t\tcontador = timer.performWithDelay( 1000, tique, 0 )
\tend
end

function scene:hide( event )
\tif event.phase == "will" then
\t\tif contador then timer.cancel( contador ); contador = nil end
\tend
end

function scene:destroy( event ) end

scene:addEventListener( "create", scene )
scene:addEventListener( "show", scene )
scene:addEventListener( "hide", scene )
scene:addEventListener( "destroy", scene )

return scene
`;

/* --------------------------------------------------------------- física */
const PHYSICS_MAIN = `-----------------------------------------------------------------------------------------
-- main.lua — física: toque para criar caixas e bolas
-----------------------------------------------------------------------------------------
local physics = require( "physics" )
physics.start()
physics.setGravity( 0, 9.8 )
-- physics.setDrawMode( "hybrid" )   -- mostra as formas físicas

display.setStatusBar( display.HiddenStatusBar )
display.setDefault( "background", 0.1, 0.12, 0.18 )

local W, H = display.actualContentWidth, display.actualContentHeight
local left, top = display.screenOriginX, display.screenOriginY
local cx = display.contentCenterX

-- chão e paredes estáticos
local chao = display.newRect( cx, top + H - 10, W, 20 )
chao:setFillColor( 0.3, 0.8, 0.4 )
physics.addBody( chao, "static", { friction = 0.6 } )

local paredeE = display.newRect( left - 5, top + H / 2, 10, H )
local paredeD = display.newRect( left + W + 5, top + H / 2, 10, H )
physics.addBody( paredeE, "static" )
physics.addBody( paredeD, "static" )

local rampa = display.newRect( cx - 60, top + H * 0.55, 160, 14 )
rampa:setFillColor( 0.5, 0.5, 0.6 )
physics.addBody( rampa, "static", { friction = 0.2 } )

local info = display.newText( { text = "Toque para criar objetos", x = cx, y = top + 30, fontSize = 16 } )

local cores = { { 1, 0.5, 0.15 }, { 0.25, 0.65, 1 }, { 1, 0.85, 0.2 }, { 0.85, 0.35, 0.9 } }
local total = 0

local function criar( x, y )
\tlocal obj
\tif math.random() < 0.5 then
\t\tobj = display.newCircle( x, y, math.random( 10, 22 ) )
\t\tphysics.addBody( obj, "dynamic", { radius = obj.path.radius, density = 1, bounce = 0.5, friction = 0.3 } )
\telse
\t\tlocal s = math.random( 20, 40 )
\t\tobj = display.newRect( x, y, s, s )
\t\tphysics.addBody( obj, "dynamic", { density = 1, bounce = 0.2, friction = 0.4 } )
\tend
\tobj:setFillColor( unpack( cores[ math.random( #cores ) ] ) )
\ttotal = total + 1
\tinfo.text = "Objetos: " .. total

\t-- colisão local: pisca ao tocar o chão
\tobj.collision = function( self, event )
\t\tif event.phase == "began" and event.other == chao then
\t\t\tself.alpha = 0.6
\t\t\ttimer.performWithDelay( 100, function() if self.removeSelf then self.alpha = 1 end end )
\t\tend
\tend
\tobj:addEventListener( "collision" )
end

local function aoTocar( event )
\tif event.phase == "began" then criar( event.x, event.y ) end
\treturn true
end
Runtime:addEventListener( "touch", aoTocar )

-- remove objetos que saíram da tela
Runtime:addEventListener( "enterFrame", function()
\t-- (exemplo de loop por quadro)
end )
`;

/* -------------------------------------------------------- endless runner */
const RUNNER_MAIN = `-----------------------------------------------------------------------------------------
-- main.lua — endless runner: toque para pular, desvie dos obstáculos
-----------------------------------------------------------------------------------------
display.setStatusBar( display.HiddenStatusBar )
display.setDefault( "background", 0.45, 0.75, 0.95 )

local W, H = display.actualContentWidth, display.actualContentHeight
local left, top = display.screenOriginX, display.screenOriginY
local soloY = top + H - 80

local GRAVIDADE = 1800   -- px/s²
local PULO = -650        -- px/s
local velocidade = 220   -- px/s

local mundo = display.newGroup()
local hud = display.newGroup()

-- cenário com parallax
local nuvens = display.newGroup()
mundo:insert( nuvens )
for i = 1, 5 do
\tlocal n = display.newRoundedRect( nuvens, left + i * 90, top + math.random( 40, 160 ), 70, 24, 12 )
\tn:setFillColor( 1, 1, 1, 0.8 )
end

local solo = display.newRect( mundo, left + W / 2, soloY + 40, W, 80 )
solo:setFillColor( 0.35, 0.65, 0.3 )

local jogador = display.newRoundedRect( mundo, left + 70, soloY - 20, 36, 40, 6 )
jogador:setFillColor( 1, 0.45, 0.1 )
jogador.vy = 0
jogador.noChao = true

local obstaculos = {}
local pontos, vivo = 0, true
local placar = display.newText( { parent = hud, text = "0", x = display.contentCenterX, y = top + 40, font = native.systemFontBold, fontSize = 28 } )
local msg = display.newText( { parent = hud, text = "Toque para pular", x = display.contentCenterX, y = top + 90, fontSize = 16 } )

local function criarObstaculo()
\tlocal h = math.random( 30, 70 )
\tlocal o = display.newRect( mundo, left + W + 30, soloY - h / 2, 26, h )
\to:setFillColor( 0.25, 0.25, 0.3 )
\tobstaculos[ #obstaculos + 1 ] = o
end

local function colide( a, b )
\tlocal A, B = a.contentBounds, b.contentBounds
\treturn A.xMax > B.xMin + 4 and A.xMin < B.xMax - 4 and A.yMax > B.yMin + 4 and A.yMin < B.yMax - 4
end

local function fimDeJogo()
\tvivo = false
\tmsg.text = "Fim! Toque para recomeçar"
\ttransition.to( jogador, { time = 300, rotation = 90, alpha = 0.5 } )
end

local function reiniciar()
\tfor i = #obstaculos, 1, -1 do display.remove( obstaculos[ i ] ); obstaculos[ i ] = nil end
\tpontos, velocidade, vivo = 0, 220, true
\tjogador.y, jogador.vy, jogador.rotation, jogador.alpha = soloY - 20, 0, 0, 1
\tplacar.text, msg.text = "0", ""
end

local ultimo = system.getTimer()
local proximo = 0
local function loop( event )
\tlocal dt = math.min( ( event.time - ultimo ) / 1000, 0.05 )
\tultimo = event.time
\tif not vivo then return end

\t-- jogador
\tjogador.vy = jogador.vy + GRAVIDADE * dt
\tjogador.y = jogador.y + jogador.vy * dt
\tif jogador.y >= soloY - 20 then
\t\tjogador.y, jogador.vy, jogador.noChao = soloY - 20, 0, true
\tend

\t-- parallax das nuvens
\tfor i = 1, nuvens.numChildren do
\t\tlocal n = nuvens[ i ]
\t\tn.x = n.x - velocidade * 0.2 * dt
\t\tif n.x < left - 50 then n.x = left + W + 50 end
\tend

\t-- obstáculos
\tproximo = proximo - dt
\tif proximo <= 0 then
\t\tcriarObstaculo()
\t\tproximo = math.random( 9, 18 ) / 10
\tend
\tfor i = #obstaculos, 1, -1 do
\t\tlocal o = obstaculos[ i ]
\t\to.x = o.x - velocidade * dt
\t\tif o.x < left - 40 then
\t\t\tdisplay.remove( o )
\t\t\ttable.remove( obstaculos, i )
\t\t\tpontos = pontos + 1
\t\t\tplacar.text = tostring( pontos )
\t\telseif colide( jogador, o ) then
\t\t\tfimDeJogo()
\t\tend
\tend
\tvelocidade = velocidade + 4 * dt
end
Runtime:addEventListener( "enterFrame", loop )

local function aoTocar( event )
\tif event.phase ~= "began" then return true end
\tif not vivo then
\t\treiniciar()
\telseif jogador.noChao then
\t\tjogador.vy = PULO
\t\tjogador.noChao = false
\t\tmsg.text = ""
\tend
\treturn true
end
Runtime:addEventListener( "touch", aoTocar )

-- teclado (preview/desktop): espaço ou seta para cima também pulam
Runtime:addEventListener( "key", function( event )
\tif event.phase == "down" and ( event.keyName == "space" or event.keyName == "up" ) then
\t\taoTocar( { phase = "began" } )
\t\treturn true
\tend
\treturn false
end )
`;

export const templates: ProjectTemplate[] = [
  {
    id: 'solar2d-empty', name: 'Vazio', icon: 'file',
    description: 'main.lua + config.lua (320×480 letterbox) + build.settings',
    files: base(EMPTY_MAIN), manifest,
  },
  {
    id: 'solar2d-composer', name: 'Composer multi-cena', icon: 'layers',
    description: 'Menu e jogo em cenas Composer (create/show/hide/destroy), widget.newButton e transições',
    files: base(COMPOSER_MAIN, [{ path: 'scenes/menu.lua', content: MENU }, { path: 'scenes/game.lua', content: GAME }]), manifest,
  },
  {
    id: 'solar2d-physics', name: 'Física', icon: 'box',
    description: 'physics.start/addBody com chão estático, caixas e bolas dinâmicas e eventos de colisão',
    files: base(PHYSICS_MAIN), manifest,
  },
  {
    id: 'solar2d-runner', name: 'Endless runner', icon: 'gamepad',
    description: 'Toque para pular, obstáculos infinitos, parallax, placar e enterFrame',
    files: base(RUNNER_MAIN), manifest,
  },
];
