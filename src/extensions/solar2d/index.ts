/**
 * Extensão Solar2D (antigo Corona SDK) para a GameIDE.
 *
 *   docs/         API integrada (display, graphics, transition, timer, physics,
 *                 audio, media, system, native, network, composer, widget, json,
 *                 Runtime, métodos/propriedades de objetos, campos de event) — lazy
 *   templates.ts  Vazio, Composer multi-cena, Física, Endless runner
 *   language.ts   lint de eventos + completion de propriedades de DisplayObject
 *   codegen.ts    .scene.json -> cena Composer
 *   build.ts      Android APK/AAB, iOS, Windows, macOS, HTML5 (CoronaBuilder)
 *   runtime/      emulação web sobre a VM Lua compartilhada (src/runtime/lua)
 */
import type { FrameworkExtension } from '../../core/types';
import { templates } from './templates';
import { solarLanguageService } from './language';
import { sceneCodegen } from './codegen';
import { buildTargets } from './build';
import { registerPixelIcon } from '../../ui/pixel-icons';

// ícone do Solar2D: sol 12×12 no grid de pixel icons
registerPixelIcon('sun', [
  '.....##.....',
  '..#..##..#..',
  '...#....#...',
  '....####....',
  '...######...',
  '##.######.##',
  '##.######.##',
  '...######...',
  '....####....',
  '...#....#...',
  '..#..##..#..',
  '.....##.....',
]);

const snippets: FrameworkExtension['snippets'] = [
  {
    prefix: 'scene', label: 'Cena Composer completa', description: 'Módulo de cena com create/show/hide/destroy',
    body: 'local composer = require( "composer" )\n\nlocal scene = composer.newScene()\n\nfunction scene:create( event )\n\tlocal sceneGroup = self.view\n\t${1:-- crie os objetos aqui}\nend\n\nfunction scene:show( event )\n\tlocal sceneGroup = self.view\n\tif event.phase == "will" then\n\telseif event.phase == "did" then\n\t\t${2:-- inicie timers, física, música}\n\tend\nend\n\nfunction scene:hide( event )\n\tif event.phase == "will" then\n\t\t${3:-- pare timers e listeners}\n\telseif event.phase == "did" then\n\tend\nend\n\nfunction scene:destroy( event )\nend\n\nscene:addEventListener( "create", scene )\nscene:addEventListener( "show", scene )\nscene:addEventListener( "hide", scene )\nscene:addEventListener( "destroy", scene )\n\nreturn scene\n',
  },
  {
    prefix: 'touch', label: 'Listener de toque (arrastar)', description: 'touch com setFocus, began/moved/ended e return true',
    body: 'local function ${1:onTouch}( event )\n\tlocal obj = event.target\n\tif event.phase == "began" then\n\t\tdisplay.getCurrentStage():setFocus( obj, event.id )\n\t\tobj.isFocus = true\n\t\tobj.x0, obj.y0 = event.x - obj.x, event.y - obj.y\n\telseif obj.isFocus then\n\t\tif event.phase == "moved" then\n\t\t\tobj.x, obj.y = event.x - obj.x0, event.y - obj.y0\n\t\telseif event.phase == "ended" or event.phase == "cancelled" then\n\t\t\tdisplay.getCurrentStage():setFocus( obj, nil )\n\t\t\tobj.isFocus = false\n\t\tend\n\tend\n\treturn true\nend\n${2:objeto}:addEventListener( "touch", ${1:onTouch} )\n',
  },
  {
    prefix: 'tap', label: 'Listener de tap', description: 'tap com return true',
    body: 'local function ${1:onTap}( event )\n\t${2:print( "tap", event.numTaps )}\n\treturn true\nend\n${3:objeto}:addEventListener( "tap", ${1:onTap} )\n',
  },
  {
    prefix: 'enterframe', label: 'Loop por quadro (enterFrame)', description: 'Runtime enterFrame com delta time',
    body: 'local ultimo = system.getTimer()\nlocal function ${1:loop}( event )\n\tlocal dt = ( event.time - ultimo ) / 1000\n\tultimo = event.time\n\t${2:-- atualize o jogo}\nend\nRuntime:addEventListener( "enterFrame", ${1:loop} )\n',
  },
  {
    prefix: 'transition', label: 'transition.to', description: 'Tween com easing e onComplete',
    body: 'transition.to( ${1:objeto}, { time = ${2:500}, ${3:x = 100}, transition = easing.${4:outQuad}, onComplete = ${5:function() end} } )',
  },
  {
    prefix: 'timer', label: 'timer.performWithDelay', description: 'Timer repetido',
    body: 'local ${1:t} = timer.performWithDelay( ${2:1000}, function( event )\n\t${3:print( event.count )}\nend, ${4:0} )',
  },
  {
    prefix: 'physics', label: 'Iniciar física', description: 'require + start + corpo estático e dinâmico',
    body: 'local physics = require( "physics" )\nphysics.start()\nphysics.setGravity( 0, ${1:9.8} )\n\nlocal chao = display.newRect( display.contentCenterX, display.contentHeight - 10, display.actualContentWidth, 20 )\nphysics.addBody( chao, "static", { friction = 0.5 } )\n\nlocal ${2:caixa} = display.newRect( display.contentCenterX, 100, 40, 40 )\nphysics.addBody( ${2:caixa}, "dynamic", { density = 1, friction = 0.3, bounce = 0.2 } )\n',
  },
  {
    prefix: 'collision', label: 'Listener de colisão local', description: 'collision com event.other',
    body: 'function ${1:obj}:collision( event )\n\tif event.phase == "began" then\n\t\t${2:print( "bateu em", event.other )}\n\tend\nend\n${1:obj}:addEventListener( "collision" )\n',
  },
  {
    prefix: 'sprite', label: 'Sprite animado', description: 'image sheet + sequência + play',
    body: 'local folha = graphics.newImageSheet( "${1:assets/heroi.png}", { width = ${2:32}, height = ${3:32}, numFrames = ${4:8} } )\nlocal sequencias = {\n\t{ name = "${5:andar}", start = 1, count = ${4:8}, time = ${6:800}, loopCount = 0 },\n}\nlocal ${7:heroi} = display.newSprite( folha, sequencias )\n${7:heroi}.x, ${7:heroi}.y = display.contentCenterX, display.contentCenterY\n${7:heroi}:play()\n',
  },
  {
    prefix: 'button', label: 'widget.newButton', description: 'Botão com onRelease',
    body: 'local widget = require( "widget" )\nlocal ${1:botao} = widget.newButton( {\n\tx = display.contentCenterX, y = ${2:300},\n\twidth = 160, height = 44, label = "${3:Jogar}", shape = "roundedRect", cornerRadius = 8,\n\tfillColor = { default = { 0.9, 0.4, 0.1 }, over = { 1, 0.6, 0.2 } },\n\tlabelColor = { default = { 1 }, over = { 1 } },\n\tonRelease = function( event )\n\t\t${4:print( "clicou" )}\n\tend,\n} )\n',
  },
  {
    prefix: 'save', label: 'Salvar/carregar JSON', description: 'io + json em system.DocumentsDirectory',
    body: 'local json = require( "json" )\nlocal arquivo = system.pathForFile( "${1:save.json}", system.DocumentsDirectory )\n\nlocal function salvar( dados )\n\tlocal f = io.open( arquivo, "w" )\n\tif f then f:write( json.encode( dados ) ); io.close( f ) end\nend\n\nlocal function carregar()\n\tlocal f = io.open( arquivo, "r" )\n\tif not f then return {} end\n\tlocal dados = json.decode( f:read( "*a" ) )\n\tio.close( f )\n\treturn dados or {}\nend\n',
  },
  {
    prefix: 'audio', label: 'Tocar som/música', description: 'loadSound + loadStream + play',
    body: 'local ${1:som} = audio.loadSound( "${2:sons/efeito.wav}" )\naudio.play( ${1:som} )\n\nlocal musica = audio.loadStream( "${3:sons/musica.ogg}" )\naudio.play( musica, { channel = 1, loops = -1, fadein = 1000 } )\n',
  },
  {
    prefix: 'gotoscene', label: 'composer.gotoScene', description: 'Troca de cena com efeito',
    body: 'composer.gotoScene( "${1:scenes.game}", { effect = "${2:fade}", time = ${3:400}, params = { ${4} } } )',
  },
];

const solar2d: FrameworkExtension = {
  kind: 'framework',
  id: 'solar2d',
  name: 'Solar2D',
  version: '0.1.0',
  description: 'Solar2D (antigo Corona SDK): Lua, display objects, Composer, física Box2D. Preview web emulado e build via CoronaBuilder.',
  author: 'GameIDE',
  icon: 'sun',
  color: '#f07c2c',
  language: 'lua',
  sourceExtensions: ['.lua'],
  defaultEntry: 'main.lua',
  defaultResolution: { width: 320, height: 480 },
  templates,
  docs: () => import('./docs/index').then((m) => m.default),
  languageServices: [solarLanguageService],
  sceneCodegen,
  buildTargets,
  snippets,
  runtime: {
    capabilities: {
      hotReload: true,
      breakpoints: true,
      stepping: true,
      variables: true,
      evaluate: true,
      touch: true,
      audio: true,
      shaders: false,
      profiler: { fps: true, frameTime: true, memory: true, drawCalls: true, functionTimings: true },
    },
    notes: [
      'Preview web: Lua 5.4 (wasmoon) com camada de compatibilidade 5.1; API do Solar2D reimplementada em Lua + Canvas 2D.',
      'Suportado: display objects (retângulos, círculos, linhas, polígonos, imagens, texto, grupos, containers), anchors, fill/stroke com cor, gradiente e imagem, alguns fill effects (filtros CSS), image sheets e sprites animados, emitters (subconjunto), transition + easing, timer, touch/tap/key/mouse/enterFrame/accelerometer, Composer (efeitos fade/crossFade/slide/from*/zoom), widget (button, switch, slider, progressView, scrollView), áudio WebAudio (32 canais), network.request, json, io em DocumentsDirectory (localStorage), system.setPreferences, native.showAlert, escala de conteúdo do config.lua (letterbox, zoomEven, zoomStretch).',
      'Física: motor próprio simplificado (não é Box2D): corpos static/dynamic/kinematic, retângulos (alinhados aos eixos) e círculos, várias formas por corpo, bounce, friction, sensores, filtros, impulsos/forças e eventos collision began/ended. Polígonos/outline/chain viram caixas; rotação é só visual; sem joints, rayCast, preCollision/postCollision.',
      'Não suportado: shaders customizados (graphics.defineEffect), máscaras, snapshots reais, display.capture/save, campos de texto e web views nativos (marcadores), vídeo, câmera, plugins (plugin.*), tableView/pickerWheel/segmentedControl.',
      'Hot reload: arquivo de cena Composer atual → a cena é removida e recriada; outros módulos já carregados são atualizados preservando estado; main.lua, config.lua e assets → reinício.',
      'Depuração: breakpoints, passo a passo, variáveis e console funcionam em main.lua, módulos e listeners. Para o motor real use o transporte nativo (Solar2D Simulator) quando disponível.',
    ].join('\n\n'),
  },
};

export default solar2d;
