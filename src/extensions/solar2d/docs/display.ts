import type { ApiDoc } from '../../../core/types';
import { constant, fn, mod, prop } from './helpers';

const P = 'parent?:GroupObject grupo onde o objeto será inserido (padrão: stage)';

export const displayDocs: ApiDoc[] = [
  mod('display', 'Cria e gerencia objetos de exibição (formas, imagens, texto, grupos, sprites) e expõe métricas da tela/conteúdo.'),
  fn('display.newRect', 'display.newRect( [parent,] x, y, width, height )', 'Cria um retângulo centralizado em (x, y). Retorna um ShapeObject.', {
    params: [P, 'x:number centro X', 'y:number centro Y', 'width:number largura', 'height:number altura'], returns: 'ShapeObject',
    example: 'local r = display.newRect( display.contentCenterX, 100, 120, 40 )\nr:setFillColor( 1, 0.5, 0 )',
  }),
  fn('display.newRoundedRect', 'display.newRoundedRect( [parent,] x, y, width, height, cornerRadius )', 'Cria um retângulo com cantos arredondados.', {
    params: [P, 'x:number', 'y:number', 'width:number', 'height:number', 'cornerRadius:number raio dos cantos'], returns: 'ShapeObject',
  }),
  fn('display.newCircle', 'display.newCircle( [parent,] x, y, radius )', 'Cria um círculo com centro em (x, y).', {
    params: [P, 'x:number', 'y:number', 'radius:number raio'], returns: 'ShapeObject', example: 'local bola = display.newCircle( 160, 240, 20 )\nbola:setFillColor( 0.2, 0.6, 1 )',
  }),
  fn('display.newLine', 'display.newLine( [parent,] x1, y1, x2, y2 [, ...] )', 'Cria uma linha (polilinha) ligando os pontos. Use line:append() para mais pontos e strokeWidth/setStrokeColor para aparência.', {
    params: [P, 'x1:number', 'y1:number', 'x2:number', 'y2:number', '...?:number pontos adicionais'], returns: 'LineObject',
    example: 'local l = display.newLine( 0, 0, 100, 100 )\nl.strokeWidth = 4\nl:setStrokeColor( 1, 0, 0 )',
  }),
  fn('display.newPolygon', 'display.newPolygon( [parent,] x, y, vertices )', 'Cria um polígono a partir de uma lista plana de vértices {x1,y1,x2,y2,...}, centralizado na caixa delimitadora.', {
    params: [P, 'x:number', 'y:number', 'vertices:table lista plana de coordenadas'], returns: 'ShapeObject',
    example: 'local tri = display.newPolygon( 160, 200, { 0,-40, 40,40, -40,40 } )',
  }),
  fn('display.newImage', 'display.newImage( [parent,] filename [, baseDir] [, x, y] )', 'Carrega uma imagem no tamanho nativo. Também aceita (imageSheet, frameIndex [, x, y]). Retorna nil se o arquivo não existir.', {
    params: [P, 'filename:string caminho da imagem', 'baseDir?:constant system.ResourceDirectory', 'x?:number', 'y?:number'], returns: 'DisplayObject',
    overloads: ['display.newImage( [parent,] imageSheet, frameIndex [, x, y] )'],
  }),
  fn('display.newImageRect', 'display.newImageRect( [parent,] filename [, baseDir], width, height )', 'Carrega uma imagem redimensionada para width×height (recomendado: respeita a escala de conteúdo). Também aceita (imageSheet, frameIndex, width, height).', {
    params: [P, 'filename:string', 'baseDir?:constant', 'width:number', 'height:number'], returns: 'DisplayObject',
    example: 'local heroi = display.newImageRect( "assets/heroi.png", 64, 64 )\nheroi.x, heroi.y = 160, 240',
  }),
  fn('display.newText', 'display.newText( options )', 'Cria um objeto de texto. options: text, x, y, width, height, font, fontSize, align ("left"/"center"/"right"), parent. Forma legada: display.newText( [parent,] text, x, y [, font] [, fontSize] ).', {
    params: ['options:table { text, x, y, width?, height?, font?, fontSize?, align?, parent? }'], returns: 'TextObject',
    overloads: ['display.newText( [parent,] text, x, y [, font] [, fontSize] )', 'display.newText( [parent,] text, x, y, width, height [, font] [, fontSize] )'],
    example: 'local placar = display.newText( { text = "Pontos: 0", x = 160, y = 30, font = native.systemFontBold, fontSize = 20 } )',
  }),
  fn('display.newEmbossedText', 'display.newEmbossedText( options )', 'Igual a newText, com efeito de relevo (no preview web o relevo é ignorado).', { returns: 'TextObject' }),
  fn('display.newGroup', 'display.newGroup()', 'Cria um grupo de exibição. Grupos organizam objetos em camadas e transformam todos os filhos juntos (útil como câmera).', {
    returns: 'GroupObject', example: 'local mundo = display.newGroup()\nlocal hud = display.newGroup()\nmundo:insert( jogador )',
  }),
  fn('display.newContainer', 'display.newContainer( [parent,] width, height )', 'Cria um container: um grupo que recorta (clip) os filhos aos seus limites.', { params: [P, 'width:number', 'height:number'], returns: 'ContainerObject' }),
  fn('display.newSnapshot', 'display.newSnapshot( [parent,] width, height )', 'Cria um snapshot: o conteúdo de snapshot.group é desenhado uma vez numa textura e só volta a ser desenhado em snapshot:invalidate(). Bom para agrupar tiles e cenários estáticos (1 draw por snapshot). Os filhos não recebem toque; o snapshot recebe.', { params: [P, 'width:number', 'height:number'], returns: 'SnapshotObject' }),
  fn('display.newSprite', 'display.newSprite( [parent,] imageSheet, sequenceData )', 'Cria um sprite animado. sequenceData: { name, start, count, time, loopCount, loopDirection } ou { name, frames = {...}, time, ... } (ou lista delas).', {
    params: [P, 'imageSheet:ImageSheet criado com graphics.newImageSheet', 'sequenceData:table uma ou mais sequências'], returns: 'SpriteObject',
    example: 'local folha = graphics.newImageSheet( "assets/heroi.png", { width = 32, height = 32, numFrames = 8 } )\nlocal seq = { { name = "andar", start = 1, count = 8, time = 800 } }\nlocal heroi = display.newSprite( folha, seq )\nheroi:play()',
  }),
  fn('display.newEmitter', 'display.newEmitter( emitterParams [, baseDir] )', 'Cria um emissor de partículas a partir de parâmetros no formato Particle Designer (tabela decodificada do JSON).', {
    params: ['emitterParams:table', 'baseDir?:constant'], returns: 'EmitterObject',
    example: 'local json = require( "json" )\nlocal params = json.decodeFile( system.pathForFile( "fogo.json" ) )\nlocal fx = display.newEmitter( params )',
  }),
  fn('display.remove', 'display.remove( object )', 'Remove um objeto de exibição com segurança (aceita nil). Equivalente a object:removeSelf().', { params: ['object:DisplayObject'] }),
  fn('display.getCurrentStage', 'display.getCurrentStage()', 'Retorna o stage (grupo raiz). Use stage:setFocus(obj [, touchId]) para direcionar toques a um objeto.', { returns: 'StageObject' }),
  fn('display.setDefault', 'display.setDefault( key, value )', 'Define valores padrão: "background", "fillColor", "strokeColor", "lineColor", "textColor", "anchorX", "anchorY", "magTextureFilter", "minTextureFilter"...', {
    params: ['key:string', 'value:any'], example: 'display.setDefault( "background", 0.1, 0.1, 0.2 )\ndisplay.setDefault( "anchorX", 0 )',
  }),
  fn('display.getDefault', 'display.getDefault( key )', 'Lê um valor padrão definido por display.setDefault().', { params: ['key:string'] }),
  fn('display.setStatusBar', 'display.setStatusBar( mode )', 'Mostra/oculta a barra de status (display.HiddenStatusBar, display.DefaultStatusBar...). Sem efeito no preview web.', { params: ['mode:constant'] }),
  fn('display.capture', 'display.capture( displayObject, options )', 'Captura um objeto como imagem (não suportado no preview web).', { params: ['displayObject:DisplayObject', 'options?:table'] }),
  fn('display.captureScreen', 'display.captureScreen( [saveToPhotoLibrary] )', 'Captura a tela (não suportado no preview web).'),
  fn('display.captureBounds', 'display.captureBounds( screenBounds [, saveToPhotoLibrary] )', 'Captura uma região da tela (não suportado no preview web).'),
  fn('display.save', 'display.save( displayObject, options )', 'Salva um objeto como arquivo de imagem (não suportado no preview web).'),
  fn('display.colorSample', 'display.colorSample( x, y, listener )', 'Lê a cor de um pixel da tela (não suportado no preview web).'),
  fn('display.loadRemoteImage', 'display.loadRemoteImage( url, method, listener, destFilename [, baseDir] [, x, y] )', 'Baixa uma imagem e cria um objeto (não suportado no preview web).'),
  prop('display.contentWidth', 'number', 'Largura do conteúdo definida em config.lua (ex.: 320). Somente leitura.'),
  prop('display.contentHeight', 'number', 'Altura do conteúdo definida em config.lua (ex.: 480). Somente leitura.'),
  prop('display.actualContentWidth', 'number', 'Largura real visível em unidades de conteúdo (inclui barras do letterbox).'),
  prop('display.actualContentHeight', 'number', 'Altura real visível em unidades de conteúdo (inclui barras do letterbox).'),
  prop('display.viewableContentWidth', 'number', 'Largura do conteúdo visível (sem as áreas cortadas pelo zoomEven).'),
  prop('display.viewableContentHeight', 'number', 'Altura do conteúdo visível.'),
  prop('display.contentCenterX', 'number', 'Centro X do conteúdo (contentWidth/2).'),
  prop('display.contentCenterY', 'number', 'Centro Y do conteúdo (contentHeight/2).'),
  prop('display.screenOriginX', 'number', 'Coordenada X do canto esquerdo da tela em unidades de conteúdo (negativa no letterbox).'),
  prop('display.screenOriginY', 'number', 'Coordenada Y do topo da tela em unidades de conteúdo.'),
  prop('display.safeScreenOriginX', 'number', 'Origem X da área segura (sem notch).'),
  prop('display.safeScreenOriginY', 'number', 'Origem Y da área segura (sem notch).'),
  prop('display.safeActualContentWidth', 'number', 'Largura da área segura.'),
  prop('display.safeActualContentHeight', 'number', 'Altura da área segura.'),
  prop('display.contentScaleX', 'number', 'Razão entre unidades de conteúdo e pixels no eixo X.'),
  prop('display.contentScaleY', 'number', 'Razão entre unidades de conteúdo e pixels no eixo Y.'),
  prop('display.pixelWidth', 'number', 'Largura da tela em pixels.'),
  prop('display.pixelHeight', 'number', 'Altura da tela em pixels.'),
  prop('display.fps', 'number', 'Taxa de quadros configurada (30 ou 60, de config.lua).'),
  prop('display.imageSuffix', 'string', 'Sufixo de imagem dinâmica escolhido (@2x, @4x) conforme config.lua.'),
  prop('display.statusBarHeight', 'number', 'Altura da barra de status.'),
  prop('display.topStatusBarContentHeight', 'number', 'Altura da barra de status em unidades de conteúdo.'),
  constant('display.HiddenStatusBar', 'Barra de status oculta.'),
  constant('display.DefaultStatusBar', 'Barra de status padrão.'),
  constant('display.TranslucentStatusBar', 'Barra de status translúcida.'),
  constant('display.DarkStatusBar', 'Barra de status escura.'),

  /* ------------------------------------------------------------ graphics */
  mod('graphics', 'Image sheets, máscaras, efeitos de preenchimento (fill effects) e texturas.'),
  fn('graphics.newImageSheet', 'graphics.newImageSheet( filename [, baseDir], options )', 'Cria uma folha de imagens (sprite sheet). options: { width, height, numFrames, border } para grade uniforme, ou { frames = { {x,y,width,height}, ... } }.', {
    params: ['filename:string', 'baseDir?:constant', 'options:table'], returns: 'ImageSheet',
    example: 'local folha = graphics.newImageSheet( "assets/moedas.png", { width = 16, height = 16, numFrames = 6 } )',
  }),
  fn('graphics.newMask', 'graphics.newMask( filename [, baseDir] )', 'Cria uma máscara a partir de imagem P&B para obj:setMask(). (Sem efeito no preview web.)', { params: ['filename:string', 'baseDir?:constant'], returns: 'Mask' }),
  fn('graphics.newOutline', 'graphics.newOutline( coarsenessInTexels, imageFileName [, baseDir] )', 'Gera o contorno de uma imagem para usar como outline em physics.addBody. (Preview web: retorna a caixa da imagem.)', { params: ['coarsenessInTexels:number', 'imageFileName:string'], returns: 'table' }),
  fn('graphics.newTexture', 'graphics.newTexture( params )', 'Cria uma textura gerenciada (canvas/imagem). Não suportado no preview web.', { params: ['params:table'] }),
  fn('graphics.defineEffect', 'graphics.defineEffect( effect )', 'Define um efeito de shader customizado. Não suportado no preview web.', { params: ['effect:table'] }),
  fn('graphics.listEffects', 'graphics.listEffects( effectType )', 'Lista os efeitos disponíveis ("filter", "generator", "composite").', { params: ['effectType:string'], returns: 'table' }),
  fn('graphics.releaseTextures', 'graphics.releaseTextures( params )', 'Libera texturas não usadas da memória.'),
];
