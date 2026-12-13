function love.conf(t)
  t.identity = 'vale-do-orvalho'
  t.version = '11.5'
  t.window.title = 'Vale do Orvalho'
  t.window.width = 1280
  t.window.height = 720
  t.window.resizable = true
  t.window.minwidth = 320
  t.window.minheight = 180
  t.window.highdpi = false
  t.window.vsync = 1
  t.modules.physics = false
  t.modules.video = false
end
