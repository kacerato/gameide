-- Partículas (efeitos do editor de partículas da IDE) e pequenos efeitos de tela.
local A = require 'src.core.assets'

local FX = { sistemas = {}, rajadas = {} }

--- sistema contínuo nomeado (ex.: vagalumes)
function FX.continuo(chave, nome)
  if not FX.sistemas[chave] then
    local ps, blend = A.particulas(nome)
    FX.sistemas[chave] = { ps = ps, blend = blend, x = 0, y = 0 }
  end
  return FX.sistemas[chave]
end

--- rajada única em (x, y); cor opcional {r,g,b}
function FX.rajada(nome, x, y, n, cor)
  local ps, blend = A.particulas(nome)
  ps:setPosition(x, y)
  if cor then
    ps:setColors(cor[1], cor[2], cor[3], 1, cor[1], cor[2], cor[3], 0.8, cor[1] * 0.6, cor[2] * 0.6, cor[3] * 0.6, 0)
  end
  ps:emit(n or 20)
  FX.rajadas[#FX.rajadas + 1] = { ps = ps, blend = blend, vida = 4 }
end

function FX.atualizar(dt)
  for _, s in pairs(FX.sistemas) do s.ps:update(dt) end
  for i = #FX.rajadas, 1, -1 do
    local r = FX.rajadas[i]
    r.ps:update(dt)
    r.vida = r.vida - dt
    if r.vida <= 0 and r.ps:getCount() == 0 then table.remove(FX.rajadas, i) end
  end
end

function FX.desenharContinuo(chave, x, y)
  local s = FX.sistemas[chave]
  if not s then return end
  love.graphics.setBlendMode(s.blend == 'add' and 'add' or 'alpha')
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.draw(s.ps, x, y)
  love.graphics.setBlendMode('alpha')
end

function FX.desenharRajadas()
  love.graphics.setColor(1, 1, 1, 1)
  for _, r in ipairs(FX.rajadas) do
    love.graphics.setBlendMode(r.blend == 'add' and 'add' or 'alpha')
    love.graphics.draw(r.ps)
  end
  love.graphics.setBlendMode('alpha')
end

function FX.limpar()
  FX.rajadas = {}
end

return FX
