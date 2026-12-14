-- Vale do Orvalho — fazenda e vida na ilha (LÖVE 11.5)
-- Ponto de entrada: liga os callbacks do LÖVE ao app (src/app.lua).
local App = require 'src.app'

function love.load(args) App.load(args) end
function love.update(dt) App.update(math.min(dt, 1 / 20)) end
function love.draw() App.draw() end
function love.resize(w, h) App.resize(w, h) end

function love.keypressed(k, s, r) App.input('keypressed', k, s, r) end
function love.keyreleased(k, s) App.input('keyreleased', k, s) end
function love.mousepressed(x, y, b, t, p) App.input('mousepressed', x, y, b, t, p) end
function love.mousereleased(x, y, b, t, p) App.input('mousereleased', x, y, b, t, p) end
function love.mousemoved(x, y, dx, dy, t) App.input('mousemoved', x, y, dx, dy, t) end
function love.wheelmoved(x, y) App.input('wheelmoved', x, y) end
function love.touchpressed(id, x, y, dx, dy, p) App.input('touchpressed', id, x, y, dx, dy, p) end
function love.touchmoved(id, x, y, dx, dy, p) App.input('touchmoved', id, x, y, dx, dy, p) end
function love.touchreleased(id, x, y, dx, dy, p) App.input('touchreleased', id, x, y, dx, dy, p) end
function love.gamepadpressed(j, b) App.input('gamepadpressed', j, b) end
function love.gamepadreleased(j, b) App.input('gamepadreleased', j, b) end
function love.gamepadaxis(j, a, v) App.input('gamepadaxis', j, a, v) end
function love.joystickadded(j) App.input('joystickadded', j) end
function love.focus(f) if not f then App.input('reset') end end
function love.visible(v) if not v then App.input('reset') end end
function love.quit() return App.quit() end
