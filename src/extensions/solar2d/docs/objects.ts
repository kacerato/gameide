import type { ApiDoc } from '../../../core/types';
import { fn, mod, prop } from './helpers';

/** DisplayObject properties: also used by the language service for unknown receivers ("player.") */
export const displayObjectProps: [string, string, string][] = [
  ['x', 'number', 'Posição X (do ponto de âncora) no sistema do grupo pai.'],
  ['y', 'number', 'Posição Y no sistema do grupo pai.'],
  ['alpha', 'number', 'Opacidade de 0 (transparente) a 1 (opaco).'],
  ['rotation', 'number', 'Rotação em graus (sentido horário).'],
  ['xScale', 'number', 'Escala horizontal (1 = 100%; negativo espelha).'],
  ['yScale', 'number', 'Escala vertical.'],
  ['anchorX', 'number', 'Âncora X de 0 (esquerda) a 1 (direita); padrão 0.5.'],
  ['anchorY', 'number', 'Âncora Y de 0 (topo) a 1 (base); padrão 0.5.'],
  ['width', 'number', 'Largura local do objeto (sem escala).'],
  ['height', 'number', 'Altura local do objeto (sem escala).'],
  ['contentWidth', 'number', 'Largura na tela (com escala/rotação). Somente leitura.'],
  ['contentHeight', 'number', 'Altura na tela (com escala/rotação). Somente leitura.'],
  ['contentBounds', 'table', 'Caixa em coordenadas de conteúdo: { xMin, yMin, xMax, yMax }. Somente leitura.'],
  ['isVisible', 'boolean', 'Se false, o objeto não é desenhado nem recebe toques.'],
  ['isHitTestable', 'boolean', 'Permite receber toques mesmo invisível/alpha 0.'],
  ['parent', 'GroupObject', 'Grupo que contém o objeto. Somente leitura.'],
  ['fill', 'Paint', 'Preenchimento: cor {r,g,b,a}, gradiente {type="gradient",...} ou imagem {type="image", filename=...}. fill.effect aplica filtros (ex.: "filter.grayscale").'],
  ['stroke', 'Paint', 'Cor/paint do contorno.'],
  ['strokeWidth', 'number', 'Espessura do contorno em pixels de conteúdo.'],
  ['blendMode', 'string', 'Modo de mistura: "normal", "add", "multiply", "screen".'],
  ['maskX', 'number', 'Posição X da máscara.'],
  ['maskY', 'number', 'Posição Y da máscara.'],
  ['bodyType', 'string', 'Física: "static", "dynamic" ou "kinematic".'],
  ['isSensor', 'boolean', 'Física: sensor detecta colisões sem reagir.'],
  ['isFixedRotation', 'boolean', 'Física: impede rotação do corpo.'],
  ['gravityScale', 'number', 'Física: multiplicador da gravidade para este corpo.'],
  ['linearDamping', 'number', 'Física: amortecimento do movimento linear.'],
  ['angularDamping', 'number', 'Física: amortecimento da rotação.'],
  ['angularVelocity', 'number', 'Física: velocidade angular em graus/s.'],
  ['isAwake', 'boolean', 'Física: corpo acordado.'],
  ['isBullet', 'boolean', 'Física: detecção contínua para objetos rápidos.'],
  ['isBodyActive', 'boolean', 'Física: corpo participa da simulação.'],
  ['mass', 'number', 'Física: massa do corpo (somente leitura).'],
];

const objMethods: ApiDoc[] = [
  fn('DisplayObject:translate', 'object:translate( deltaX, deltaY )', 'Move o objeto somando deltaX/deltaY a x/y.', { params: ['deltaX:number', 'deltaY:number'] }),
  fn('DisplayObject:rotate', 'object:rotate( deltaAngle )', 'Soma deltaAngle (graus) à rotação.', { params: ['deltaAngle:number'] }),
  fn('DisplayObject:scale', 'object:scale( xScale, yScale )', 'Multiplica a escala atual pelos fatores.', { params: ['xScale:number', 'yScale:number'] }),
  fn('DisplayObject:toFront', 'object:toFront()', 'Move o objeto para frente de todos os irmãos no grupo.'),
  fn('DisplayObject:toBack', 'object:toBack()', 'Move o objeto para trás de todos os irmãos no grupo.'),
  fn('DisplayObject:removeSelf', 'object:removeSelf()', 'Remove o objeto da tela e libera memória. Depois disso, defina a variável como nil.', { example: 'inimigo:removeSelf()\ninimigo = nil' }),
  fn('DisplayObject:addEventListener', 'object:addEventListener( eventName, listener )', 'Registra uma função (ou tabela com método de mesmo nome) para um evento ("touch", "tap", "collision", "sprite", "finalize"...). Retorne true no listener para encerrar a propagação.', {
    params: ['eventName:string', 'listener:function|table'],
    example: 'local function aoTocar( event )\n  if event.phase == "began" then\n    print( "tocou", event.target )\n  end\n  return true\nend\nbotao:addEventListener( "touch", aoTocar )',
  }),
  fn('DisplayObject:removeEventListener', 'object:removeEventListener( eventName, listener )', 'Remove um listener registrado.', { params: ['eventName:string', 'listener:function|table'] }),
  fn('DisplayObject:dispatchEvent', 'object:dispatchEvent( event )', 'Envia um evento (tabela com campo name) aos listeners do objeto.', { params: ['event:table { name = "...", ... }'] }),
  fn('DisplayObject:setFillColor', 'object:setFillColor( r, g, b [, a] )', 'Define a cor de preenchimento (componentes de 0 a 1). Aceita (cinza), (cinza, a) ou uma tabela de gradiente.', {
    params: ['r:number', 'g:number', 'b:number', 'a?:number=1'], overloads: ['object:setFillColor( gray [, alpha] )', 'object:setFillColor( gradient )'],
  }),
  fn('DisplayObject:setStrokeColor', 'object:setStrokeColor( r, g, b [, a] )', 'Define a cor do contorno (use com strokeWidth).', { params: ['r:number', 'g:number', 'b:number', 'a?:number=1'] }),
  fn('DisplayObject:localToContent', 'object:localToContent( x, y )', 'Converte um ponto local do objeto para coordenadas de conteúdo.', { params: ['x:number', 'y:number'], returns: 'number,number' }),
  fn('DisplayObject:contentToLocal', 'object:contentToLocal( x, y )', 'Converte coordenadas de conteúdo para o sistema local do objeto.', { params: ['x:number', 'y:number'], returns: 'number,number' }),
  fn('DisplayObject:setMask', 'object:setMask( mask )', 'Aplica (ou remove com nil) uma máscara criada por graphics.newMask(). Sem efeito no preview web.', { params: ['mask:Mask'] }),
  // physics body methods
  fn('DisplayObject:setLinearVelocity', 'object:setLinearVelocity( xVelocity, yVelocity )', 'Física: define a velocidade linear em pixels/s.', { params: ['xVelocity:number', 'yVelocity:number'] }),
  fn('DisplayObject:getLinearVelocity', 'object:getLinearVelocity()', 'Física: retorna vx, vy em pixels/s.', { returns: 'number,number' }),
  fn('DisplayObject:applyForce', 'object:applyForce( xForce, yForce, bodyX, bodyY )', 'Física: aplica uma força (N) num ponto do corpo.', { params: ['xForce:number', 'yForce:number', 'bodyX:number', 'bodyY:number'] }),
  fn('DisplayObject:applyLinearImpulse', 'object:applyLinearImpulse( xForce, yForce, bodyX, bodyY )', 'Física: aplica um impulso instantâneo (ex.: pulo).', { params: ['xForce:number', 'yForce:number', 'bodyX:number', 'bodyY:number'], example: 'jogador:applyLinearImpulse( 0, -0.5, jogador.x, jogador.y )' }),
  fn('DisplayObject:applyTorque', 'object:applyTorque( appliedForce )', 'Física: aplica torque (rotação).', { params: ['appliedForce:number'] }),
  fn('DisplayObject:applyAngularImpulse', 'object:applyAngularImpulse( appliedForce )', 'Física: aplica impulso angular.', { params: ['appliedForce:number'] }),
  fn('DisplayObject:resetMassData', 'object:resetMassData()', 'Física: recalcula a massa a partir das formas.'),
  // groups
  fn('GroupObject:insert', 'group:insert( [index,] object [, resetTransform] )', 'Insere um objeto no grupo (removendo-o do grupo anterior). index define a posição na pilha.', { params: ['index?:number', 'object:DisplayObject', 'resetTransform?:boolean'] }),
  fn('GroupObject:remove', 'group:remove( indexOrChild )', 'Remove um filho (por índice ou referência) do grupo e da tela.', { params: ['indexOrChild:number|DisplayObject'] }),
  prop('GroupObject.numChildren', 'number', 'Quantidade de filhos. Acesse com group[i].'),
  prop('GroupObject.anchorChildren', 'boolean', 'Se true, as âncoras do grupo posicionam os filhos.'),
  fn('StageObject:setFocus', 'stage:setFocus( object [, touchID] )', 'Direciona todos os eventos de toque (ou do toque touchID) para um objeto, mesmo fora dele. Passe nil para liberar.', {
    params: ['object:DisplayObject|nil', 'touchID?:userdata event.id do toque'],
    example: 'if event.phase == "began" then\n  display.getCurrentStage():setFocus( event.target )\nelseif event.phase == "ended" then\n  display.getCurrentStage():setFocus( nil )\nend',
  }),
  // text
  prop('TextObject.text', 'string', 'Conteúdo do texto (atualiza a medida).'),
  prop('TextObject.size', 'number', 'Tamanho da fonte.'),
  fn('TextObject:setTextColor', 'text:setTextColor( r, g, b [, a] )', 'Obsoleto: use setFillColor.', { deprecated: 'Use object:setFillColor()' }),
  fn('TextObject:setEmbossColor', 'text:setEmbossColor( colorTable )', 'Cores do relevo de newEmbossedText.'),
  // lines
  fn('LineObject:append', 'line:append( x, y [, ...] )', 'Adiciona pontos à linha.', { params: ['x:number', 'y:number', '...?:number'] }),
  // sprites
  fn('SpriteObject:play', 'sprite:play()', 'Inicia/continua a animação da sequência atual.'),
  fn('SpriteObject:pause', 'sprite:pause()', 'Pausa a animação.'),
  fn('SpriteObject:setSequence', 'sprite:setSequence( [sequenceName] )', 'Troca a sequência (volta ao primeiro frame, parado).', { params: ['sequenceName?:string'] }),
  fn('SpriteObject:setFrame', 'sprite:setFrame( frameIndex )', 'Vai para um frame da sequência atual.', { params: ['frameIndex:number'] }),
  prop('SpriteObject.frame', 'number', 'Frame atual da sequência (somente leitura).'),
  prop('SpriteObject.sequence', 'string', 'Nome da sequência atual (somente leitura).'),
  prop('SpriteObject.isPlaying', 'boolean', 'Se a animação está tocando.'),
  prop('SpriteObject.numFrames', 'number', 'Quantidade de frames da sequência.'),
  prop('SpriteObject.timeScale', 'number', 'Velocidade da animação (1 = normal).'),
  // emitters
  fn('EmitterObject:start', 'emitter:start()', 'Inicia a emissão de partículas.'),
  fn('EmitterObject:stop', 'emitter:stop()', 'Para de emitir (partículas vivas continuam).'),
  fn('EmitterObject:pause', 'emitter:pause()', 'Congela o emissor.'),
  prop('EmitterObject.state', 'string', '"playing", "stopped" ou "paused".'),
  fn('SnapshotObject:invalidate', 'snapshot:invalidate( ["canvas"] )', 'Redesenha a textura com o conteúdo atual de snapshot.group. Com "canvas", desenha os objetos de snapshot.canvas por cima da textura atual (canvasMode "append" os move para group; "discard" os remove).'),
  prop('SnapshotObject.group', 'GroupObject', 'Grupo cujo conteúdo é renderizado no snapshot.'),
];

const props: ApiDoc[] = displayObjectProps.map(([n, t, d]) => prop(`DisplayObject.${n}`, t, d));

const runtimeDocs: ApiDoc[] = [
  mod('Runtime', 'Objeto global que despacha eventos do sistema: enterFrame, touch/tap (não tratados), key, accelerometer, system, resize, mouse, collision.'),
  fn('Runtime:addEventListener', 'Runtime:addEventListener( eventName, listener )', 'Registra um listener global: "enterFrame" (todo quadro), "touch", "tap", "key", "mouse", "accelerometer", "system", "resize", "collision", "orientation".', {
    params: ['eventName:string', 'listener:function|table'],
    example: 'local function loop( event )\n  jogador.x = jogador.x + 2\nend\nRuntime:addEventListener( "enterFrame", loop )',
  }),
  fn('Runtime:removeEventListener', 'Runtime:removeEventListener( eventName, listener )', 'Remove um listener global (lembre de remover enterFrame ao trocar de cena).', { params: ['eventName:string', 'listener:function|table'] }),
  fn('Runtime:dispatchEvent', 'Runtime:dispatchEvent( event )', 'Despacha um evento customizado para os listeners globais.', { params: ['event:table'] }),
  fn('Runtime:hasEventSource', 'Runtime:hasEventSource( eventName )', 'Indica se o dispositivo gera o evento (ex.: "accelerometer").', { params: ['eventName:string'], returns: 'boolean' }),
];

/** fields of the `event` table received by listeners */
const eventFields: [string, string, string][] = [
  ['name', 'string', 'Nome do evento ("touch", "tap", "enterFrame", "collision", "key", "timer", "sprite"...).'],
  ['phase', 'string', 'Fase. touch: "began"/"moved"/"ended"/"cancelled"; collision: "began"/"ended"; key: "down"/"up"; sprite: "began"/"next"/"loop"/"bounce"/"ended"; composer show/hide: "will"/"did".'],
  ['target', 'DisplayObject', 'Objeto que recebeu o evento.'],
  ['x', 'number', 'touch/tap/mouse: posição X em coordenadas de conteúdo.'],
  ['y', 'number', 'touch/tap/mouse: posição Y em coordenadas de conteúdo.'],
  ['xStart', 'number', 'touch: X onde o toque começou.'],
  ['yStart', 'number', 'touch: Y onde o toque começou.'],
  ['id', 'userdata', 'touch: identificador do toque (multitouch).'],
  ['time', 'number', 'Tempo em ms desde o início do app (enterFrame, touch, timer).'],
  ['frame', 'number', 'enterFrame: número do quadro.'],
  ['numTaps', 'number', 'tap: quantidade de toques sucessivos.'],
  ['other', 'DisplayObject', 'collision (local): o outro objeto da colisão.'],
  ['object1', 'DisplayObject', 'collision (global, Runtime): primeiro objeto.'],
  ['object2', 'DisplayObject', 'collision (global, Runtime): segundo objeto.'],
  ['selfElement', 'number', 'collision: índice da forma (body element) deste objeto.'],
  ['otherElement', 'number', 'collision: índice da forma do outro objeto.'],
  ['contact', 'PhysicsContact', 'collision: contato físico (isEnabled, isTouching...).'],
  ['keyName', 'string', 'key: nome da tecla ("left", "right", "up", "down", "space", "a", "back"...).'],
  ['isShiftDown', 'boolean', 'key: Shift pressionado.'],
  ['count', 'number', 'timer: quantas vezes o timer já disparou.'],
  ['source', 'TimerHandle', 'timer: o handle do timer (use timer.cancel(event.source)).'],
  ['params', 'table', 'composer: parâmetros passados em gotoScene/showOverlay.'],
  ['parent', 'Scene', 'composer overlay: cena pai.'],
  ['isError', 'boolean', 'networkRequest: houve erro de rede.'],
  ['response', 'string', 'networkRequest: corpo da resposta.'],
  ['status', 'number', 'networkRequest: código HTTP.'],
  ['index', 'number', 'completion (showAlert): botão escolhido (1..n).'],
  ['action', 'string', 'completion: "clicked" ou "cancelled".'],
  ['completed', 'boolean', 'audio onComplete: true se tocou até o fim.'],
  ['type', 'string', 'system: "applicationStart", "applicationSuspend", "applicationResume", "applicationExit".'],
  ['xGravity', 'number', 'accelerometer: gravidade no eixo X (g).'],
  ['yGravity', 'number', 'accelerometer: gravidade no eixo Y (g).'],
];
const events: ApiDoc[] = [
  mod('event', 'Tabela recebida pelos listeners. Campos dependem do tipo: touch, tap, enterFrame, key, collision, timer, sprite, system, accelerometer, networkRequest, composer (create/show/hide/destroy).'),
  ...eventFields.map(([n, t, d]) => prop(`event.${n}`, t, d, 'field')),
];

export const objectDocs: ApiDoc[] = [...objMethods, ...props, ...runtimeDocs, ...events];
