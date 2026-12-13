/** love (raiz), callbacks, love.timer, love.event, love.window, love.system */
export default String.raw`
!module love | Módulo raiz do LÖVE: contém todos os módulos (graphics, audio...) e os callbacks que você implementa.
love.getVersion | - | major: number, minor: number, revision: number, codename: string | Versão do LÖVE em execução (11, 5, 0, "Mysterious Mysteries").
love.isVersionCompatible | version: string | compatible: boolean | Verifica se uma versão ("11.5") é compatível com a versão atual.
love.hasDeprecationOutput | - | enabled: boolean | Se avisos de API obsoleta são exibidos no console.
love.setDeprecationOutput | enable: boolean | - | Liga/desliga avisos de API obsoleta.

# ------------------------------------------------------------ callbacks
@love.load | arg: table, unfilteredArg: table | - | Chamado uma única vez quando o jogo começa. Carregue imagens, sons e estado inicial aqui.
@love.update | dt: number | - | Chamado a cada quadro antes de love.draw. dt = segundos desde o quadro anterior; multiplique velocidades por dt.
@love.draw | - | - | Chamado a cada quadro para desenhar. A tela é limpa com a cor de fundo antes desta chamada.
@love.quit | - | abort: boolean | Chamado ao fechar o jogo. Retorne true para cancelar o fechamento.
@love.conf | t: table | - | Definido em conf.lua: configura janela (t.window), identidade (t.identity), módulos (t.modules) antes de main.lua.
@love.run | - | mainLoop: function | Loop principal. A versão padrão chama load/update/draw; sobrescreva para controlar o loop (retorne uma função chamada a cada quadro).
@love.errorhandler | msg: string | mainLoop: function | Tela de erro exibida quando ocorre um erro não tratado.
@love.focus | focus: boolean | - | A janela ganhou (true) ou perdeu (false) o foco.
@love.mousefocus | focus: boolean | - | O mouse entrou ou saiu da janela.
@love.visible | visible: boolean | - | A janela foi minimizada/restaurada.
@love.resize | w: number, h: number | - | A janela mudou de tamanho (ou o dispositivo girou).
@love.keypressed | key: KeyConstant, scancode: Scancode, isrepeat: boolean | - | Uma tecla foi pressionada. key depende do layout; scancode é a posição física.
@love.keyreleased | key: KeyConstant, scancode: Scancode | - | Uma tecla foi solta.
@love.textinput | text: string | - | Texto digitado (UTF-8). Use para caixas de texto; respeita o layout e o teclado virtual.
@love.textedited | text: string, start: number, length: number | - | Texto em composição pelo IME.
@love.mousemoved | x: number, y: number, dx: number, dy: number, istouch: boolean | - | O mouse se moveu. dx/dy = deslocamento desde o último evento.
@love.mousepressed | x: number, y: number, button: number, istouch: boolean, presses: number | - | Botão do mouse pressionado (1 = esquerdo, 2 = direito, 3 = meio). Em celulares, toques também geram este evento com istouch = true.
@love.mousereleased | x: number, y: number, button: number, istouch: boolean, presses: number | - | Botão do mouse solto.
@love.wheelmoved | x: number, y: number | - | Roda do mouse; y > 0 = para cima.
@love.touchpressed | id: light userdata, x: number, y: number, dx: number, dy: number, pressure: number | - | Um dedo tocou a tela. id identifica o toque até touchreleased.
@love.touchmoved | id: light userdata, x: number, y: number, dx: number, dy: number, pressure: number | - | Um dedo se moveu na tela.
@love.touchreleased | id: light userdata, x: number, y: number, dx: number, dy: number, pressure: number | - | Um dedo saiu da tela.
@love.joystickpressed | joystick: Joystick, button: number | - | Botão de joystick pressionado.
@love.joystickreleased | joystick: Joystick, button: number | - | Botão de joystick solto.
@love.joystickaxis | joystick: Joystick, axis: number, value: number | - | Eixo de joystick mudou.
@love.joystickhat | joystick: Joystick, hat: number, direction: JoystickHat | - | Direcional (hat) mudou.
@love.gamepadpressed | joystick: Joystick, button: GamepadButton | - | Botão de gamepad virtual pressionado ("a", "b", "dpup", "start"...).
@love.gamepadreleased | joystick: Joystick, button: GamepadButton | - | Botão de gamepad virtual solto.
@love.gamepadaxis | joystick: Joystick, axis: GamepadAxis, value: number | - | Eixo de gamepad ("leftx", "triggerright"...) mudou.
@love.joystickadded | joystick: Joystick | - | Um joystick foi conectado.
@love.joystickremoved | joystick: Joystick | - | Um joystick foi desconectado.
@love.filedropped | file: DroppedFile | - | Um arquivo foi arrastado para a janela.
@love.directorydropped | path: string | - | Uma pasta foi arrastada para a janela.
@love.lowmemory | - | - | O sistema (mobile) está com pouca memória: libere caches.
@love.threaderror | thread: Thread, errorstr: string | - | Uma Thread gerou erro.
@love.displayrotated | index: number, orientation: DisplayOrientation | - | A tela do dispositivo girou.

# ------------------------------------------------------------ timer
!module love.timer | Tempo: delta entre quadros, FPS, tempo desde o início.
love.timer.getDelta | - | dt: number | Tempo (s) entre os dois últimos quadros.
love.timer.getFPS | - | fps: number | Quadros por segundo atuais.
love.timer.getAverageDelta | - | delta: number | Média do delta do último segundo.
love.timer.getTime | - | time: number | Tempo (s) com alta precisão desde um ponto arbitrário. Use diferenças para medir duração.
love.timer.sleep | s: number | - | Pausa a thread atual por s segundos.
love.timer.step | - | dt: number | Mede o tempo desde a última chamada (usado por love.run).

# ------------------------------------------------------------ event
!module love.event | Fila de eventos (teclado, mouse, sair...).
love.event.quit | exitstatus?: number = 0 | - | Sai do jogo (chama love.quit). Use "restart" para reiniciar.
love.event.quit | "restart": string | - | Reinicia o jogo.
love.event.push | n: Event, a?: any, b?: any, c?: any, d?: any, e?: any, f?: any | - | Coloca um evento na fila.
love.event.poll | - | iterator: function | Iterador sobre os eventos pendentes (for n, a, b in love.event.poll()).
love.event.pump | - | - | Copia eventos do sistema para a fila.
love.event.wait | - | n: Event, a: any, b: any, c: any, d: any, e: any, f: any | Espera o próximo evento.
love.event.clear | - | - | Remove todos os eventos da fila.

# ------------------------------------------------------------ window
!module love.window | Janela: tamanho, título, tela cheia, DPI, orientação.
love.window.setMode | width: number, height: number, flags?: table | success: boolean | Muda tamanho e opções da janela (fullscreen, vsync, resizable, msaa...).
love.window.updateMode | width: number, height: number, settings?: table | success: boolean | Muda tamanho/opções mantendo as não informadas.
love.window.getMode | - | width: number, height: number, flags: table | Tamanho e opções atuais da janela.
love.window.setTitle | title: string | - | Define o título da janela.
love.window.getTitle | - | title: string | Título da janela.
love.window.setFullscreen | fullscreen: boolean, fstype?: FullscreenType | success: boolean | Liga/desliga tela cheia.
love.window.getFullscreen | - | fullscreen: boolean, fstype: FullscreenType | Se está em tela cheia.
love.window.getFullscreenModes | displayindex?: number | modes: table | Resoluções disponíveis em tela cheia.
love.window.getDesktopDimensions | displayindex?: number | width: number, height: number | Resolução do monitor/tela do dispositivo.
love.window.getDisplayCount | - | count: number | Número de monitores.
love.window.getDisplayName | displayindex?: number | name: string | Nome do monitor.
love.window.getDisplayOrientation | displayindex?: number | orientation: DisplayOrientation | Orientação atual da tela (mobile).
love.window.getDPIScale | - | scale: number | Escala de DPI (2 em telas Retina com highdpi).
love.window.getNativeDPIScale | - | scale: number | Escala de DPI do sistema.
love.window.toPixels | value: number | pixelvalue: number | Converte unidades de DPI em pixels.
love.window.fromPixels | pixelvalue: number | value: number | Converte pixels em unidades de DPI.
love.window.getSafeArea | - | x: number, y: number, w: number, h: number | Área segura (sem notch/barras) em unidades de DPI.
love.window.hasFocus | - | focus: boolean | Se a janela tem foco do teclado.
love.window.hasMouseFocus | - | focus: boolean | Se o mouse está sobre a janela.
love.window.isVisible | - | visible: boolean | Se a janela está visível.
love.window.isOpen | - | open: boolean | Se a janela foi criada.
love.window.isMinimized | - | minimized: boolean | Se a janela está minimizada.
love.window.isMaximized | - | maximized: boolean | Se a janela está maximizada.
love.window.minimize | - | - | Minimiza a janela.
love.window.maximize | - | - | Maximiza a janela.
love.window.restore | - | - | Restaura a janela.
love.window.close | - | - | Fecha a janela (o jogo continua rodando).
love.window.requestAttention | continuous?: boolean | - | Pisca o ícone na barra de tarefas.
love.window.setIcon | imagedata: ImageData | success: boolean | Ícone da janela.
love.window.getIcon | - | imagedata: ImageData | Ícone atual.
love.window.setVSync | vsync: number | - | 1 = vsync, 0 = sem, -1 = adaptativo.
love.window.getVSync | - | vsync: number | Modo de vsync atual.
love.window.setPosition | x: number, y: number, displayindex?: number | - | Posição da janela.
love.window.getPosition | - | x: number, y: number, displayindex: number | Posição da janela.
love.window.showMessageBox | title: string, message: string, type?: MessageBoxType, attachtowindow?: boolean | success: boolean | Mostra uma caixa de mensagem nativa.
love.window.showMessageBox | title: string, message: string, buttonlist: table, type?: MessageBoxType | pressedbutton: number | Caixa de mensagem com botões; retorna o índice escolhido.
love.window.isDisplaySleepEnabled | - | enabled: boolean | Se a tela pode apagar por inatividade.
love.window.setDisplaySleepEnabled | enable: boolean | - | Impede a tela de apagar (útil em jogos mobile).

# ------------------------------------------------------------ system
!module love.system | Informações do sistema: SO, área de transferência, bateria, vibração.
love.system.getOS | - | osString: string | "Windows", "OS X", "Linux", "Android" ou "iOS".
love.system.getProcessorCount | - | count: number | Número de núcleos lógicos.
love.system.getPowerInfo | - | state: PowerState, percent: number, seconds: number | Estado da bateria.
love.system.getClipboardText | - | text: string | Texto da área de transferência.
love.system.setClipboardText | text: string | - | Copia texto para a área de transferência.
love.system.openURL | url: string | success: boolean | Abre uma URL no navegador/app padrão.
love.system.vibrate | seconds?: number = 0.5 | - | Vibra o dispositivo (mobile).
love.system.getPreferredLocales | - | locales: table | Idiomas preferidos do usuário ("pt_BR"...).
love.system.hasBackgroundMusic | - | backgroundmusic: boolean | Se outro app está tocando música (mobile).
`;
