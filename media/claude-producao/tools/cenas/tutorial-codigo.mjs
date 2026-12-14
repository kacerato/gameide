// Código do jogo do tutorial, em etapas (cada etapa é digitada numa parte do vídeo).
// Os trechos são inseridos em pontos de ancoragem do arquivo (ver tutorial.mjs).
export const CODE = {
  // etapa 1 (parte "codigo"): carregar e desenhar o Broto, mover com o dedo
  base: `-- Chuva de Estrelas: ajude o Broto a pegar as estrelas!
local broto, estrela
local x, y = 180, 560

function love.load()
  love.graphics.setDefaultFilter("nearest", "nearest")
  broto = love.graphics.newImage("assets/broto.png")
  estrela = love.graphics.newImage("assets/estrela.png")
end

function love.update(dt)
  if love.mouse.isDown(1) then
    local alvo = love.mouse.getX()
    x = x + (alvo - x) * 10 * dt
  end
end

function love.draw()
  love.graphics.clear(0.06, 0.07, 0.13)
  love.graphics.draw(broto, x, y, 0, 4, 4, 8, 8)
end
`,
  // etapa 2 (parte "jogar"): estrelas caindo + pontos
  vars: `
local estrelas = {}
local pontos, relogio = 0, 0`,
  update: `
  relogio = relogio + dt
  if relogio > 0.7 then
    relogio = 0
    table.insert(estrelas, { x = love.math.random(24, 336), y = -20, v = love.math.random(140, 240) })
  end
  for i = #estrelas, 1, -1 do
    local e = estrelas[i]
    e.y = e.y + e.v * dt
    if math.abs(e.x - x) < 40 and math.abs(e.y - y) < 40 then
      table.remove(estrelas, i)
      pontos = pontos + 1
    elseif e.y > 680 then
      table.remove(estrelas, i)
    end
  end`,
  draw: `
  for _, e in ipairs(estrelas) do
    love.graphics.draw(estrela, e.x, e.y, 0, 3, 3, 8, 8)
  end
  love.graphics.setFont(fonte)
  love.graphics.print("Estrelas: " .. pontos, 16, 16)`,
  fonte: `
  fonte = love.graphics.newFont(28)`,
  // etapa 3 (parte "particulas")
  partReq: `
local brilho = require("assets.brilho_particles").new()`,
  partEmit: `
      brilho:moveTo(e.x, e.y)
      brilho:emit(24)`,
  partUpdate: `
  brilho:update(dt)`,
  partDraw: `
  love.graphics.draw(brilho)`,
  // etapa 4 (parte "som")
  somLoad: `
  plim = love.audio.newSource("assets/plim.wav", "static")`,
  somPlay: `
      plim:play()`,
};
