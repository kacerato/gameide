function love.conf(t)
  t.identity = 'faroleiro'
  t.version = '11.5'
  t.window.title = 'Faroleiro'
  t.window.icon = 'assets/img/icone.png'
  t.window.width = 1280
  t.window.height = 720
  -- no celular a janela não é redimensionável: o SDL trava em paisagem
  local mobile = love._os == 'Android' or love._os == 'iOS'
  t.window.resizable = not mobile
  t.window.fullscreen = mobile
  t.window.minwidth = 320
  t.window.minheight = 180
  t.window.highdpi = false
  t.window.vsync = 1
  t.modules.physics = false
  t.modules.video = false
  t.modules.joystick = false
end
