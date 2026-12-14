-- Faroleiro (LÖVE 11.5 / LuaJIT) — ponto de entrada
io.stdout:setvbuf("no")
local args = {}
for _, a in ipairs(arg or {}) do args[a] = true end

if args['--teste'] then
  function love.load()
    local oks, falhas = 0, {}
    local function ok() oks = oks + 1 end
    local function falha(m) falhas[#falhas + 1] = m print('FALHA ' .. m) end
    require('src.dev.teste_regras')(ok, falha, print)
    require('src.dev.teste_niveis')(ok, falha, print)
    print(string.format('%d ok, %d falhas', oks, #falhas))
    love.event.quit(#falhas > 0 and 1 or 0)
  end
  return
end

require 'src.app'
