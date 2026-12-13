/** love.keyboard, love.mouse, love.touch, love.joystick, love.audio, love.sound */
export default String.raw`
!module love.keyboard | Teclado: teclas pressionadas, repetição, entrada de texto.
love.keyboard.isDown | key: KeyConstant, ...: KeyConstant | down: boolean | true se alguma das teclas está pressionada ("left", "a", "space", "return", "escape"...).
love.keyboard.isScancodeDown | scancode: Scancode, ...: Scancode | down: boolean | Teclas por posição física (independe do layout: "w" é sempre a mesma tecla).
love.keyboard.getKeyFromScancode | scancode: Scancode | key: KeyConstant | Tecla correspondente a um scancode no layout atual.
love.keyboard.getScancodeFromKey | key: KeyConstant | scancode: Scancode | Scancode correspondente a uma tecla.
love.keyboard.setKeyRepeat | enable: boolean | - | Se segurar uma tecla repete love.keypressed.
love.keyboard.hasKeyRepeat | - | enabled: boolean | Se a repetição está ativa.
love.keyboard.setTextInput | enable: boolean, x?: number, y?: number, w?: number, h?: number | - | Liga love.textinput (e o teclado virtual em celulares).
love.keyboard.hasTextInput | - | enabled: boolean | Se a entrada de texto está ativa.
love.keyboard.hasScreenKeyboard | - | supported: boolean | Se há teclado virtual (mobile).
love.keyboard.isModifierActive | key: ModifierKey | active: boolean | Estado de CapsLock/NumLock.

!module love.mouse | Mouse: posição, botões, cursor, modo relativo.
love.mouse.getPosition | - | x: number, y: number | Posição do mouse na janela.
love.mouse.getX | - | x: number | Posição X do mouse.
love.mouse.getY | - | y: number | Posição Y do mouse.
love.mouse.setPosition | x: number, y: number | - | Move o cursor.
love.mouse.setX | x: number | - | Move o cursor no eixo X.
love.mouse.setY | y: number | - | Move o cursor no eixo Y.
love.mouse.isDown | button: number, ...: number | down: boolean | Se algum dos botões está pressionado (1 = esquerdo, 2 = direito, 3 = meio).
love.mouse.setVisible | visible: boolean | - | Mostra/esconde o cursor.
love.mouse.isVisible | - | visible: boolean | Se o cursor está visível.
love.mouse.setGrabbed | grab: boolean | - | Prende o cursor dentro da janela.
love.mouse.isGrabbed | - | grabbed: boolean | Se o cursor está preso.
love.mouse.setRelativeMode | enable: boolean | - | Modo relativo (FPS): cursor oculto, só dx/dy em mousemoved.
love.mouse.getRelativeMode | - | enabled: boolean | Se o modo relativo está ativo.
love.mouse.newCursor | imageData: ImageData, hotx?: number, hoty?: number | cursor: Cursor | Cursor personalizado.
love.mouse.getSystemCursor | ctype: CursorType | cursor: Cursor | Cursor do sistema ("hand", "ibeam", "crosshair"...).
love.mouse.setCursor | cursor?: Cursor | - | Define o cursor (sem argumento = padrão).
love.mouse.getCursor | - | cursor: Cursor | Cursor atual.
love.mouse.isCursorSupported | - | supported: boolean | Se cursores são suportados.
Cursor:getType | - | ctype: CursorType | Tipo do cursor.

!module love.touch | Toques na tela (multitoque).
love.touch.getTouches | - | touches: table | Lista de ids dos toques ativos.
love.touch.getPosition | id: light userdata | x: number, y: number | Posição de um toque ativo.
love.touch.getPressure | id: light userdata | pressure: number | Pressão de um toque (0..1).

!module love.joystick | Joysticks e gamepads.
love.joystick.getJoysticks | - | joysticks: table | Lista de Joystick conectados.
love.joystick.getJoystickCount | - | count: number | Número de joysticks.
love.joystick.setGamepadMapping | guid: string, button: GamepadButton, inputtype: JoystickInputType, inputindex: number | success: boolean | Mapeia um controle para o layout de gamepad.
love.joystick.loadGamepadMappings | filename: string | - | Carrega mapeamentos (SDL_GameControllerDB).
love.joystick.saveGamepadMappings | filename?: string | mappings: string | Salva mapeamentos.
love.joystick.getGamepadMappingString | guid: string | mappingstring: string | Mapeamento de um controle.
!type Joystick | Um joystick/gamepad conectado.
Joystick:isConnected | - | connected: boolean | Se ainda está conectado.
Joystick:getName | - | name: string | Nome do controle.
Joystick:getID | - | id: number, instanceid: number | Identificadores.
Joystick:getGUID | - | guid: string | GUID do modelo.
Joystick:getDeviceInfo | - | vendorID: number, productID: number, productVersion: number | Informações USB.
Joystick:isGamepad | - | isgamepad: boolean | Se é reconhecido como gamepad (layout Xbox).
Joystick:getAxisCount | - | axes: number | Número de eixos.
Joystick:getButtonCount | - | buttons: number | Número de botões.
Joystick:getHatCount | - | hats: number | Número de direcionais.
Joystick:getAxis | axis: number | direction: number | Valor de um eixo (-1..1).
Joystick:getAxes | - | axisDir1: number, ...: number | Todos os eixos.
Joystick:getHat | hat: number | direction: JoystickHat | Direção de um hat ("c", "u", "rd"...).
Joystick:isDown | buttonN: number, ...: number | anyDown: boolean | Se algum botão (por número) está pressionado.
Joystick:isGamepadDown | buttonN: GamepadButton, ...: GamepadButton | anyDown: boolean | Se algum botão de gamepad ("a", "b", "dpleft"...) está pressionado.
Joystick:getGamepadAxis | axis: GamepadAxis | value: number | Eixo de gamepad: "leftx", "lefty", "rightx", "righty", "triggerleft", "triggerright".
Joystick:getGamepadMapping | axis: GamepadAxis | inputtype: JoystickInputType, inputindex: number, hatdirection: JoystickHat | Mapeamento de um eixo/botão.
Joystick:setVibration | left?: number, right?: number, duration?: number | success: boolean | Vibração (0..1 em cada motor).
Joystick:getVibration | - | left: number, right: number | Vibração atual.
Joystick:isVibrationSupported | - | supported: boolean | Se vibra.

!module love.audio | Áudio: fontes sonoras, volume global, posição 3D, efeitos.
love.audio.newSource | filename: string, type: SourceType | source: Source | Cria uma fonte de som. type: "static" (carrega tudo, efeitos curtos) ou "stream" (música).
love.audio.newSource | soundData: SoundData | source: Source | Fonte a partir de SoundData.
love.audio.newSource | fileData: FileData, type: SourceType | source: Source | Fonte a partir de FileData.
love.audio.newQueueableSource | samplerate: number, bitdepth: number, channels: number, buffercount?: number | source: Source | Fonte que toca buffers enfileirados (áudio gerado).
love.audio.play | source: Source, ...: Source | success: boolean | Toca uma ou mais fontes.
love.audio.stop | ...: Source | - | Para fontes (sem argumentos para todas).
love.audio.pause | ...: Source | sources: table | Pausa fontes (sem argumentos pausa todas e as retorna).
love.audio.setVolume | volume: number | - | Volume geral (0..1).
love.audio.getVolume | - | volume: number | Volume geral.
love.audio.getActiveSourceCount | - | count: number | Fontes tocando.
love.audio.setPosition | x: number, y: number, z: number | - | Posição do ouvinte (áudio 3D).
love.audio.getPosition | - | x: number, y: number, z: number | Posição do ouvinte.
love.audio.setOrientation | fx: number, fy: number, fz: number, ux: number, uy: number, uz: number | - | Orientação do ouvinte.
love.audio.getOrientation | - | fx: number, fy: number, fz: number, ux: number, uy: number, uz: number | Orientação do ouvinte.
love.audio.setVelocity | x: number, y: number, z: number | - | Velocidade do ouvinte (efeito Doppler).
love.audio.getVelocity | - | x: number, y: number, z: number | Velocidade do ouvinte.
love.audio.setDopplerScale | scale: number | - | Escala do efeito Doppler.
love.audio.getDopplerScale | - | scale: number | Escala Doppler.
love.audio.setDistanceModel | model: DistanceModel | - | Atenuação por distância.
love.audio.getDistanceModel | - | model: DistanceModel | Modelo de distância.
love.audio.setEffect | name: string, settings: table | success: boolean | Define um efeito (reverb, eco...).
love.audio.getEffect | name: string | settings: table | Configuração de um efeito.
love.audio.getActiveEffects | - | effects: table | Efeitos ativos.
love.audio.isEffectsSupported | - | supported: boolean | Se efeitos são suportados.
love.audio.getMaxSceneEffects | - | maximum: number | Máximo de efeitos de cena.
love.audio.getMaxSourceEffects | - | maximum: number | Máximo de efeitos por fonte.
love.audio.setMixWithSystem | mix: boolean | success: boolean | Mistura com a música de outros apps (mobile).
love.audio.getRecordingDevices | - | devices: table | Microfones disponíveis.
!type Source | Fonte de som tocável.
Source:play | - | success: boolean | Toca (ou continua de onde pausou).
Source:stop | - | - | Para e volta ao início.
Source:pause | - | - | Pausa.
Source:isPlaying | - | playing: boolean | Se está tocando.
Source:clone | - | source: Source | Cópia independente (para tocar o mesmo efeito sobreposto).
Source:setVolume | volume: number | - | Volume (0..1).
Source:getVolume | - | volume: number | Volume.
Source:setLooping | loop: boolean | - | Repete ao terminar.
Source:isLooping | - | loop: boolean | Se repete.
Source:setPitch | pitch: number | - | Velocidade/tom (1 = normal).
Source:getPitch | - | pitch: number | Tom.
Source:seek | offset: number, unit?: TimeUnit = "seconds" | - | Vai para uma posição.
Source:tell | unit?: TimeUnit = "seconds" | position: number | Posição atual.
Source:getDuration | unit?: TimeUnit = "seconds" | duration: number | Duração (-1 se desconhecida).
Source:getType | - | sourcetype: SourceType | "static", "stream" ou "queue".
Source:getChannelCount | - | channels: number | Canais (1 = mono, 2 = estéreo).
Source:setPosition | x: number, y: number, z: number | - | Posição 3D (só para som mono).
Source:getPosition | - | x: number, y: number, z: number | Posição 3D.
Source:setVelocity | x: number, y: number, z: number | - | Velocidade 3D.
Source:getVelocity | - | x: number, y: number, z: number | Velocidade 3D.
Source:setRelative | enable: boolean | - | Posição relativa ao ouvinte.
Source:isRelative | - | relative: boolean | Se é relativa.
Source:setAttenuationDistances | ref: number, max: number | - | Distâncias de atenuação.
Source:getAttenuationDistances | - | ref: number, max: number | Distâncias de atenuação.
Source:setRolloff | rolloff: number | - | Fator de atenuação.
Source:getRolloff | - | rolloff: number | Fator de atenuação.
Source:setVolumeLimits | min: number, max: number | - | Limites de volume.
Source:getVolumeLimits | - | min: number, max: number | Limites de volume.
Source:setDirection | x: number, y: number, z: number | - | Direção do cone de som.
Source:getDirection | - | x: number, y: number, z: number | Direção.
Source:setCone | innerAngle: number, outerAngle: number, outerVolume?: number | - | Cone direcional.
Source:getCone | - | innerAngle: number, outerAngle: number, outerVolume: number | Cone.
Source:setFilter | settings?: table | success: boolean | Filtro (lowpass/highpass/bandpass).
Source:getFilter | - | settings: table | Filtro.
Source:setEffect | name: string, enable?: boolean | success: boolean | Aplica um efeito global.
Source:getActiveEffects | - | effects: table | Efeitos da fonte.
Source:queue | sounddata: SoundData | success: boolean | Enfileira dados (fontes "queue").
Source:getFreeBufferCount | - | buffers: number | Buffers livres (fontes "queue").

!module love.sound | Dados de som decodificados.
love.sound.newSoundData | filename: string | soundData: SoundData | Decodifica um arquivo de áudio inteiro.
love.sound.newSoundData | samples: number, rate?: number = 44100, bits?: number = 16, channels?: number = 2 | soundData: SoundData | SoundData vazio para gerar som.
love.sound.newDecoder | filename: string, buffer?: number | decoder: Decoder | Decodificador em blocos.
!type SoundData | Amostras de áudio em memória.
SoundData:getSampleRate | - | rate: number | Taxa de amostragem.
SoundData:getBitDepth | - | bitdepth: number | Bits por amostra.
SoundData:getChannelCount | - | channels: number | Canais.
SoundData:getSampleCount | - | count: number | Número de amostras.
SoundData:getDuration | - | duration: number | Duração em segundos.
SoundData:getSample | i: number, channel?: number | sample: number | Amostra (-1..1).
SoundData:setSample | i: number, sample: number | - | Define uma amostra (-1..1).
`;
