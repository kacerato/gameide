-- Cena de jogo: um nível do arquipélago.
local Tela = require 'src.core.tela'
local A = require 'src.core.assets'
local Audio = require 'src.core.audio'
local Save = require 'src.core.save'
local UI = require 'src.ui.ui'
local Modais = require 'src.ui.modais'
local FX = require 'src.gfx.fx'
local Vista = require 'src.gfx.vista'
local Niveis = require 'src.game.niveis'
local Tab = require 'src.game.tabuleiro'
local Luz = require 'src.game.luz'
local Solver = require 'src.game.solucionador'

local J = {}

local ARRASTO_MIN = 5

---------------------------------------------------------------- entrada na cena
function J.entrar(p)
  J.id = p.id or Niveis.lista[1]
  J.nivel = Niveis.carregar(J.id)
  J.partida = Tab.novo(J.nivel)
  J.vista = Vista.novo(J.nivel, J.partida)
  J.fase = 'jogo'
  J.arrasto, J.press, J.pegando = nil, nil, nil
  J.cursor = { x = math.ceil(J.nivel.w / 2), y = math.ceil(J.nivel.h / 2) }
  J.cursorVisivel = false
  J.dica = { fase = 0 }
  J.vitoria = nil
  J.anunciado = {}
  for i, v in pairs(J.partida.luz.aceso) do J.anunciado[i] = v end
  J.tremor = {}
  J.t = 0
  J.banner = nil
  J.tutorial = nil
  local ensina = J.nivel.ensina
  if ensina then
    J.mostrarBanner(J.nivel.dica)
    local r = Solver.resolver(J.nivel, J.partida.estado, { limite = 5000 })
    if r and r.lances[1] then
      local l = r.lances[1]
      if ensina == 'girar' or ensina == 'mover' or ensina == 'sino' or ensina == 'farol' then
        J.tutorial = { lance = l, t = 0 }
      end
    end
  end
  Save.d.ultimo = J.id
  FX.continuo('vagalumes', 'vagalumes')
end

function J.mostrarBanner(texto, curto)
  J.banner = { texto = texto, alfa = 0, visivel = true, curto = curto }
end

---------------------------------------------------------------- layout
function J.layout()
  local l, t, w, h = Tela.util()
  local L = {}
  L.painel = { x = l + 4, y = t + 18, w = 70 }
  L.botoes = { x = l + w - 4 - 24, y = t + 18 }
  local rx0 = L.painel.x + L.painel.w + 6
  local rx1 = L.botoes.x - 6
  local bw, bh = J.vista:largura(), J.vista:altura()
  local ry0, ry1 = t + 18, t + h - 4
  L.regiao = { x = rx0, y = ry0, w = rx1 - rx0, h = ry1 - ry0 }
  L.ox = math.floor(rx0 + (rx1 - rx0 - bw) / 2)
  L.oy = math.floor(ry0 + math.max(0, (ry1 - ry0 - bh) / 2))
  return L
end

---------------------------------------------------------------- lances
local function anunciarLuz()
  local luz = J.partida.luz
  for i, p in ipairs(J.nivel.pecas) do
    if p.tipo == 'lanterna' or p.tipo == 'cristal' then
      local agora = luz.aceso[i] and J.vista:alvoChegou(i)
      if agora and not J.anunciado[i] then
        J.anunciado[i] = true
        local cx, cy = J.vista:centro(p.x, p.y)
        local a = J.vista.anim[i]
        cx, cy = J.vista:centro(a.x, a.y)
        local cor = p.tipo == 'cristal' and Luz.RGB[p.cor] or { 1, 0.82, 0.45 }
        FX.rajada('faiscas', cx, cy - 3, 22, cor)
        J.vista.anim[i].bump = 1
        local n = luz.acesos
        Audio.tocar(p.tipo == 'cristal' and 'cristal' or 'acender', 0.8, 0.9 + n * 0.06)
      elseif not luz.aceso[i] and J.anunciado[i] then
        J.anunciado[i] = false
        Audio.tocar('apagar', 0.35)
      end
    end
  end
end

function J.jogar(lance)
  if J.fase ~= 'jogo' then return false end
  local mareAntes = J.partida.estado.mare
  if not J.partida:jogar(lance) then return false end
  local i = lance[2]
  local p = J.nivel.pecas[i]
  J.vista.anim[i].bump = 1
  if lance[1] == 'girar' then Audio.tocar('girar', 0.8, p.tipo == 'farol' and 0.85 or 1)
  elseif lance[1] == 'mover' then
    Audio.tocar('soltar', 0.8)
    local cx, cy = J.vista:centro(lance[3], lance[4])
    FX.rajada('respingo', cx, cy + 4, 12)
  elseif lance[1] == 'sino' then Audio.tocar('sino', 0.9) end
  if J.partida.estado.mare ~= mareAntes then J.mudouMare() end
  J.vista:novaLuz()
  J.dica = { fase = 0 }
  -- qualquer lance recolhe o balão (a dica volta pelo botão de dica)
  if J.banner then J.banner.visivel = false end
  J.tutorial = nil
  if J.partida.luz.vitoria then J.fase = 'acendendo' end
  return true
end

function J.mudouMare()
  local subiu = J.partida.estado.mare == 1
  Audio.tocar('mare', 0.8, subiu and 1 or 0.85)
  local cx = J.vista.ox + J.vista:largura() / 2
  FX.rajada('mare', cx, J.vista.oy + (subiu and J.vista:altura() or 0), 60)
  for _, r in ipairs(J.vista.recifes) do
    local x, y = J.vista:centro(r[1], r[2])
    FX.rajada('ondas', x, y, 2)
  end
end

function J.desfazer()
  if J.fase ~= 'jogo' then return end
  local mareAntes = J.partida.estado.mare
  if J.partida:desfazer() then
    Audio.tocar('desfazer', 0.7)
    if mareAntes ~= J.partida.estado.mare then J.mudouMare() end
    J.vista:novaLuz()
    J.dica = { fase = 0 }
  else
    Audio.tocar('bloqueado', 0.5)
  end
end

function J.reiniciar()
  if J.fase ~= 'jogo' then return end
  local mareAntes = J.partida.estado.mare
  if J.partida:reiniciar() then
    Audio.tocar('reiniciar', 0.7)
    if mareAntes ~= J.partida.estado.mare then J.mudouMare() end
    J.vista:novaLuz()
    J.dica = { fase = 0 }
  end
end

function J.pedirDica()
  if J.fase ~= 'jogo' then return end
  Audio.tocar('dica', 0.7)
  if J.dica.fase == 0 or not (J.banner and J.banner.visivel) then
    J.mostrarBanner(J.nivel.dica)
    J.dica = { fase = 1 }
    return
  end
  if J.dica.fase == 1 then
    -- segundo toque: procura o próximo lance a partir do estado atual (em partes, sem travar a tela)
    local estado = Tab.copia(J.partida.estado)
    local nivel = J.nivel
    J.dica = { fase = 2, co = coroutine.create(function() return Solver.resolver(nivel, estado, { limite = 60000, ceder = 400 }) end) }
    J.mostrarBanner('Procurando o próximo passo…', true)
  end
end

local function textoDoLance(l)
  local p = J.nivel.pecas[l[2]]
  local nomes = { espelho = 'o espelho', divisor = 'o vidro partido', prisma = 'o prisma', filtro = 'o vitral', farol = 'o farol', sino = 'o sino' }
  local n = nomes[p.tipo] or 'a peça'
  if l[1] == 'girar' then return 'Próximo passo: gire ' .. n .. ' destacado.' end
  if l[1] == 'mover' then return 'Próximo passo: leve ' .. n .. ' até a argola destacada.' end
  return 'Próximo passo: toque o sino.'
end

---------------------------------------------------------------- toque / mouse
local function pecaEmPonto(x, y)
  local cx, cy = J.vista:celulaEm(x, y)
  if not cx then return nil end
  return J.partida:pecaEm(cx, cy), cx, cy
end

local function dentroBanner(x, y)
  local b = J.bannerRet
  return b and J.banner and J.banner.visivel and x >= b.x and y >= b.y and x < b.x + b.w and y < b.y + b.h
end

function J.pressionar(x, y)
  J.cursorVisivel = false
  if J.fase ~= 'jogo' then return end
  if dentroBanner(x, y) then J.banner.visivel = false return end
  local i = pecaEmPonto(x, y)
  J.press = { x = x, y = y, i = i }
end

function J.mover(x, y)
  local pr = J.press
  if not pr then return end
  if J.arrasto then J.arrasto.x, J.arrasto.y = x, y return end
  if pr.i and math.abs(x - pr.x) + math.abs(y - pr.y) >= ARRASTO_MIN then
    if Tab.podeMover(J.nivel, J.partida.estado, pr.i) then
      J.arrasto = { i = pr.i, x = x, y = y, dx = 0, dy = 0 }
      local a = J.vista.anim[pr.i]
      local cx, cy = J.vista:centro(a.x, a.y)
      J.arrasto.dx, J.arrasto.dy = cx - pr.x, cy - pr.y
      Audio.tocar('pegar', 0.7)
    end
  end
end

local function destinosDe(i)
  local d = {}
  for _, c in ipairs(Tab.destinos(J.nivel, J.partida.estado, i)) do d[c[1] .. ',' .. c[2]] = true end
  return d
end

function J.soltar(x, y)
  local pr = J.press
  J.press = nil
  if J.fase ~= 'jogo' then J.arrasto = nil return end
  if J.arrasto then
    local ar = J.arrasto
    J.arrasto = nil
    local cx, cy = J.vista:celulaEm(x + ar.dx, y + ar.dy)
    -- a animação parte de onde a jangada foi solta
    local a = J.vista.anim[ar.i]
    a.x = (x + ar.dx - J.vista.ox) / 16 + 0.5
    a.y = (y + ar.dy - 4 - J.vista.oy) / 16 + 0.5
    if cx and destinosDe(ar.i)[cx .. ',' .. cy] then
      J.jogar({ 'mover', ar.i, cx, cy })
    else
      Audio.tocar('bloqueado', 0.5)
    end
    return
  end
  if not pr or not pr.i then return end
  local i = pr.i
  if pecaEmPonto(x, y) ~= i then return end
  J.acionarPeca(i)
end

function J.acionarPeca(i)
  local p = J.nivel.pecas[i]
  local e = J.partida.estado
  if p.tipo == 'sino' then J.jogar({ 'sino', i }) return end
  if Tab.podeGirar(J.nivel, e, i) then J.jogar({ 'girar', i }) return end
  -- não gira: avisa o porquê
  J.vista.anim[i].bump = 0.6
  J.tremor[i] = 0.3
  Audio.tocar('bloqueado', 0.5)
  if not Luz.ativa(p, e.mare) then
    J.mostrarBanner(p.mare == 'alta' and 'Esta boia está submersa. Ela só aparece na maré alta.' or 'Esta peça está debaixo d’água. Ela só aparece na maré baixa.', true)
  elseif p.move then
    J.mostrarBanner('Esta jangada não gira: arraste-a até uma argola dourada.', true)
  end
end

---------------------------------------------------------------- teclado
function J.tecla(k)
  if J.fase == 'vitoria' and J.vitoria and J.vitoria.t > 1.8 then
    local n = #J.vitoria.botoes
    if k == 'left' or k == 'a' then J.vitoria.foco = (J.vitoria.foco - 2) % n + 1 Audio.tocar('foco', 0.5)
    elseif k == 'right' or k == 'd' or k == 'tab' then J.vitoria.foco = J.vitoria.foco % n + 1 Audio.tocar('foco', 0.5)
    elseif k == 'return' or k == 'space' or k == 'kpenter' then UI.acionar(J.vitoria.botoes[J.vitoria.foco]) end
    return
  end
  if J.fase ~= 'jogo' then return end
  if k == 'z' or k == 'backspace' or k == 'u' then J.desfazer() return end
  if k == 'r' then J.reiniciar() return end
  if k == 'h' then J.pedirDica() return end
  if k == 'p' then J.pausar() return end
  local dx = (k == 'left' or k == 'a') and -1 or (k == 'right' or k == 'd') and 1 or 0
  local dy = (k == 'up' or k == 'w') and -1 or (k == 'down' or k == 's') and 1 or 0
  if dx ~= 0 or dy ~= 0 then
    if not J.cursorVisivel then J.cursorVisivel = true return end
    J.cursor.x = math.max(1, math.min(J.nivel.w, J.cursor.x + dx))
    J.cursor.y = math.max(1, math.min(J.nivel.h, J.cursor.y + dy))
    Audio.tocar('foco', 0.3)
    return
  end
  local i = J.partida:pecaEm(J.cursor.x, J.cursor.y)
  if k == 'space' or k == 'return' or k == 'kpenter' then
    J.cursorVisivel = true
    if J.pegando then
      local ok = destinosDe(J.pegando)[J.cursor.x .. ',' .. J.cursor.y]
      if ok then J.jogar({ 'mover', J.pegando, J.cursor.x, J.cursor.y }) J.pegando = nil
      elseif J.cursor.x == J.partida.estado.pos[J.pegando][1] and J.cursor.y == J.partida.estado.pos[J.pegando][2] then J.pegando = nil
      else Audio.tocar('bloqueado', 0.5) end
      return
    end
    if i then J.acionarPeca(i) end
    return
  end
  if k == 'x' or k == 'lshift' or k == 'rshift' or k == 'm' then
    J.cursorVisivel = true
    if J.pegando then J.pegando = nil Audio.tocar('soltar', 0.4) return end
    if i and Tab.podeMover(J.nivel, J.partida.estado, i) then J.pegando = i Audio.tocar('pegar', 0.7)
    elseif i then J.acionarPeca(i) end
  end
end

function J.pausar()
  if J.fase == 'vitoria' then return end
  App.abrirModal(Modais.pausa({
    reiniciar = function() J.reiniciar() end,
    mapa = function() App.trocar('mapa', { id = J.id }) end,
  }))
end

function J.voltar()
  if J.pegando then J.pegando = nil return end
  if J.fase == 'vitoria' then App.trocar('mapa', { id = J.id }) return end
  J.pausar()
end

function J.semFoco() if #App.modais == 0 and J.fase == 'jogo' then J.pausar() end end

---------------------------------------------------------------- vitória
local function proximoId()
  local i = Niveis.indice(J.id)
  return Niveis.lista[i + 1]
end

function J.iniciarVitoria()
  J.fase = 'vitoria'
  local mov = J.partida.estado.mov
  local est = Tab.estrelas(J.nivel.par, mov)
  local antes = Save.nivel(J.id)
  local recorde = Save.concluir(J.id, est, mov) and antes ~= nil
  local prox = proximoId()
  local fimIlha = not prox or prox:sub(1, 1) ~= J.id:sub(1, 1)
  J.vitoria = { t = 0, estrelas = est, mov = mov, recorde = recorde, prox = prox, fimIlha = fimIlha, mostradas = 0, foco = 3 }
  J.vitoria.botoes = { 'v-mapa', 'v-repetir', 'v-proximo' }
  Audio.tocar('vitoria', 0.9)
  -- faíscas de todas as lanternas e cristais, uma depois da outra
  local k = 0
  for i, p in ipairs(J.nivel.pecas) do
    if p.tipo == 'lanterna' or p.tipo == 'cristal' then
      k = k + 1
      local a = J.vista.anim[i]
      local cx, cy = J.vista:centro(a.x, a.y)
      local cor = p.tipo == 'cristal' and Luz.RGB[p.cor] or nil
      FX.rajada('festa', cx, cy - 4, 40, cor)
    end
  end
end

---------------------------------------------------------------- atualização
function J.atualizar(dt, pausado)
  if pausado then return end
  J.t = J.t + dt
  J.vista:atualizar(dt, J.arrasto)
  anunciarLuz()
  for i, v in pairs(J.tremor) do J.tremor[i] = v - dt if J.tremor[i] <= 0 then J.tremor[i] = nil end end
  if J.banner then
    J.banner.alfa = math.max(0, math.min(1, J.banner.alfa + dt * (J.banner.visivel and 5 or -5)))
  end
  if J.tutorial then J.tutorial.t = J.tutorial.t + dt end
  -- dica em corrotina
  if J.dica.co then
    local ok, r = coroutine.resume(J.dica.co)
    if not ok then
      J.dica = { fase = 0 }
      J.mostrarBanner('Tente reiniciar o nível.', true)
    elseif coroutine.status(J.dica.co) == 'dead' then
      J.dica.co = nil
      if r and r.lances[1] then
        J.dica.lance = r.lances[1]
        J.mostrarBanner(textoDoLance(r.lances[1]), true)
      else
        J.mostrarBanner('Tente reiniciar o nível.', true)
      end
    end
  end
  if J.fase == 'acendendo' then
    local tudo = not J.vista:revelando()
    for i in pairs(J.partida.luz.aceso) do if not J.vista:alvoChegou(i) then tudo = false end end
    J.esperaVitoria = (J.esperaVitoria or 0) + dt
    if tudo and J.esperaVitoria > 0.35 then J.esperaVitoria = nil J.iniciarVitoria() end
  end
  if J.vitoria then
    local v = J.vitoria
    v.t = v.t + dt
    J.vista.escuro = math.max(0.04, 0.30 - v.t * 0.3)
    J.vista.amanhecer = math.min(1, v.t * 0.8)
    local alvo = v.t < 1.9 and 0 or math.min(v.estrelas, math.floor((v.t - 1.9) / 0.28) + 1)
    if alvo > v.mostradas then
      v.mostradas = alvo
      Audio.tocar('estrela', 0.8, 1 + (alvo - 1) * 0.12)
    end
  end
end

---------------------------------------------------------------- desenho
local function desenharDestaques()
  local t = J.t
  -- cursor de teclado
  if J.cursorVisivel and J.fase == 'jogo' then
    local cx, cy = J.vista:centro(J.cursor.x, J.cursor.y)
    local p = 0.6 + 0.4 * math.sin(t * 7)
    love.graphics.setColor(1, 0.85, 0.5, p)
    love.graphics.setLineWidth(1)
    love.graphics.rectangle('line', cx - 7.5, cy - 7.5, 15, 15, 2, 2)
  end
  -- dica: peça e destino destacados
  local l = J.dica.lance
  if l and J.fase == 'jogo' then
    local a = J.vista.anim[l[2]]
    local cx, cy = J.vista:centro(a.x, a.y)
    local r = 9 + math.sin(t * 6) * 1.5
    love.graphics.setColor(1, 0.85, 0.45, 0.9)
    love.graphics.circle('line', cx, cy, r)
    if l[1] == 'mover' then
      local tx, ty = J.vista:centro(l[3], l[4])
      love.graphics.setColor(1, 0.85, 0.45, 0.7)
      local n = math.floor(math.abs(tx - cx) + math.abs(ty - cy)) / 4
      for k = 0, n do
        local f = (k + (t * 3) % 1) / math.max(1, n)
        if f <= 1 then love.graphics.rectangle('fill', math.floor(cx + (tx - cx) * f), math.floor(cy + (ty - cy) * f), 1, 1) end
      end
      love.graphics.circle('line', tx, ty, r)
    end
  end
  love.graphics.setColor(1, 1, 1, 1)
end

local function desenharMao()
  local tu = J.tutorial
  if not tu or J.fase ~= 'jogo' then return end
  local l = tu.lance
  local a = J.vista.anim[l[2]]
  local cx, cy = J.vista:centro(a.x, a.y)
  local x, y = cx + 4, cy + 4
  local toque = false
  if l[1] == 'mover' then
    local tx, ty = J.vista:centro(l[3], l[4])
    local f = (tu.t % 2.2) / 2.2
    local k = math.max(0, math.min(1, (f - 0.2) / 0.55))
    k = k * k * (3 - 2 * k)
    x, y = cx + (tx - cx) * k + 4, cy + (ty - cy) * k + 4
    toque = f < 0.85
    if toque then
      love.graphics.setColor(1, 1, 1, 0.35)
      J.vista:desenharPeca(l[2], x - 4, y - 4, { alfa = 0.45 })
    end
  else
    local f = tu.t % 1.2
    toque = f > 0.5 and f < 0.8
    if toque then
      love.graphics.setColor(1, 0.9, 0.6, 1 - (f - 0.5) / 0.3)
      love.graphics.circle('line', cx, cy, 6 + (f - 0.5) * 20)
    end
  end
  love.graphics.setColor(0.02, 0.03, 0.08, 0.9)
  A.quadro('ui', 'ic_mao', x + 5, y + 6 + (toque and 1 or 0))
  love.graphics.setColor(1, 0.95, 0.85, 1)
  A.quadro('ui', 'ic_mao', x + 4, y + 5 + (toque and 1 or 0))
  love.graphics.setColor(1, 1, 1, 1)
end

local function desenharArrasto()
  local ar = J.arrasto
  local i = ar and ar.i or J.pegando
  if not i then return end
  local x, y
  if ar then x, y = ar.x + ar.dx, ar.y + ar.dy
  else x, y = J.vista:centro(J.cursor.x, J.cursor.y) end
  -- sombra na água
  love.graphics.setColor(0.02, 0.04, 0.12, 0.5)
  love.graphics.ellipse('fill', x, y + 8, 8, 3)
  love.graphics.setColor(1, 0.85, 0.5, 0.35 + 0.15 * math.sin(J.t * 8))
  love.graphics.ellipse('line', x, y + 8, 9, 3.5)
  J.vista:desenharPeca(i, x, y - 5, { alfa = 0.95 })
end

local function desenharHUD(L)
  local nv = J.nivel
  local l, t = Tela.seguro.l, Tela.seguro.t
  -- título do nível
  local titulo = nv.id .. '  ' .. nv.nome
  local rg = L.regiao
  UI.texto(titulo, rg.x, t + 4, rg.w, 'centro', UI.COR.ouro, { onde = 'título do nível' })
  -- painel esquerdo
  local P = L.painel
  local e = J.partida.estado
  local h = nv.temMare and 128 or 92
  UI.painel(P.x, P.y, P.w, h)
  local x, w = P.x + 6, P.w - 12
  UI.texto('Nível ' .. nv.id, x, P.y + 5, w, 'centro', UI.COR.fraco, { onde = 'ilha no painel' })
  UI.texto('Movimentos', x, P.y + 19, w, 'centro', UI.COR.fraco, { onde = 'movimentos' })
  local mov = tostring(e.mov)
  UI.titulo(mov, P.x + P.w / 2, P.y + 28, 2, e.mov <= nv.par and UI.COR.texto or UI.COR.quente)
  local prev = Tab.estrelas(nv.par, math.max(e.mov, 0))
  UI.estrelas(prev, P.x + P.w / 2, P.y + 62, 13)
  local meta = 'Meta: ' .. nv.par
  UI.texto(meta, x, P.y + 72, w, 'centro', UI.COR.fraco, { onde = 'meta' })
  if nv.temMare then
    local y = P.y + 90
    love.graphics.setColor(0.32, 0.45, 0.70, 0.5)
    love.graphics.rectangle('fill', P.x + 6, y - 3, P.w - 12, 1)
    local alta = e.mare == 1
    UI.cor(alta and { 0.55, 0.82, 1 } or { 0.85, 0.75, 0.62 })
    A.quadro('ui', 'ic_mare', P.x + 12, y + 7)
    UI.texto(alta and 'Alta' or 'Baixa', P.x + 21, y + 2, P.w - 27, 'esq', alta and { 0.7, 0.88, 1 } or UI.COR.texto, { onde = 'maré' })
    if nv.ciclo > 0 then
      local faltam = nv.ciclo - (e.mov % nv.ciclo)
      UI.texto('muda em ' .. faltam, x, y + 15, w, 'centro', UI.COR.fraco, { onde = 'maré muda em' })
    else
      UI.texto('use o sino', x, y + 15, w, 'centro', UI.COR.fraco, { onde = 'maré sino' })
    end
  end
  -- botões
  local B = L.botoes
  local jogo = J.fase == 'jogo'
  UI.botao('pausa', B.x, B.y, 24, 24, { icone = 'pausa', acao = J.pausar })
  UI.botao('dica', B.x, B.y + 30, 24, 24, { icone = 'dica', acao = J.pedirDica, desativado = not jogo, tom = UI.COR.ouro })
  UI.botao('reiniciar', B.x, B.y + 60, 24, 24, { icone = 'reiniciar', acao = J.reiniciar, desativado = not jogo or e.mov == 0 })
  UI.botao('desfazer', B.x, B.y + 90, 24, 24, { icone = 'desfazer', acao = J.desfazer, desativado = not jogo or #J.partida.historico == 0 })
end

local function desenharBanner(L)
  J.bannerRet = nil
  local b = J.banner
  if not b or b.alfa <= 0 then return end
  local rg = L.regiao
  local w = math.min(rg.w, 230)
  local x = math.floor(rg.x + (rg.w - w) / 2)
  local linhas = math.min(4, UI.linhas(b.texto, w - 32))
  local h = linhas * UI.ALTURA_LINHA + 10
  -- embaixo, a não ser que a metade de baixo do tabuleiro tenha mais peças
  local yb = Tela.h - Tela.seguro.b - 4 - h
  local yc = L.regiao.y
  local function cobre(y0)
    local n = 0
    for i, p in ipairs(J.nivel.pecas) do
      local a = J.vista.anim[i]
      local _, py = J.vista:centro(a.x, a.y)
      if py + 8 > y0 and py - 8 < y0 + h then n = n + (p.tipo == 'farol' and 1 or 2) end
    end
    return n
  end
  local y = yb
  if cobre(yc) < cobre(yb) then y = yc end
  local off = (1 - b.alfa) * 6
  UI.painel(x, y + off, w, h, 'painel', 0.92 * b.alfa)
  love.graphics.setColor(1, 1, 1, b.alfa)
  A.quadro('faroleira', 'parada_' .. (math.floor(J.t * 2) % 2), x + 12, y + off + h / 2 - 1)
  UI.paragrafo(b.texto, x + 24, y + off + 5, w - 32, 4, 'esq', { UI.COR.texto[1], UI.COR.texto[2], UI.COR.texto[3], b.alfa }, 'balão de dica')
  J.bannerRet = { x = x, y = y, w = w, h = h }
end

local function desenharVitoria()
  local v = J.vitoria
  if not v or v.t < 1.6 then return end
  local k = math.min(1, (v.t - 1.6) / 0.3)
  k = 1 - (1 - k) * (1 - k)
  local w, h = 198, 112
  local x = math.floor((Tela.w - w) / 2)
  local y = math.floor((Tela.h - h) / 2 + (1 - k) * 30)
  love.graphics.setColor(0.02, 0.03, 0.08, 0.18 * k)
  love.graphics.rectangle('fill', 0, 0, Tela.w, Tela.h)
  UI.painel(x, y, w, h, 'painel', k)
  local titulo = v.fimIlha and 'Ilha iluminada!' or 'Luz devolvida!'
  UI.titulo(titulo, Tela.w / 2, y + 8, 1, UI.COR.ouro)
  UI.estrelas(v.mostradas, Tela.w / 2, y + 30, 16)
  local linha = 'Movimentos: ' .. v.mov .. '   Meta: ' .. J.nivel.par
  UI.texto(linha, x + 8, y + 42, w - 16, 'centro', UI.COR.texto, { onde = 'vitória movimentos' })
  if v.recorde then UI.texto('Novo recorde!', x + 8, y + 54, w - 16, 'centro', UI.COR.bom, { onde = 'recorde' })
  elseif v.estrelas < 3 then UI.texto('Dá para fazer em ' .. J.nivel.par .. '.', x + 8, y + 54, w - 16, 'centro', UI.COR.fraco, { onde = 'dá para fazer' }) end
  if v.t > 1.8 then
    local foco = function(n) return (not App.usandoToque) and v.foco == n end
    local by = y + h - 30
    UI.botao('v-mapa', x + 8, by, 54, 22, { icone = 'voltar', rotulo = 'Mapa', foco = foco(1), acao = function() App.trocar('mapa', { id = J.id }) end })
    UI.botao('v-repetir', x + 66, by, 58, 22, { icone = 'reiniciar', rotulo = 'Outra', foco = foco(2), acao = function() App.trocar('jogo', { id = J.id }) end })
    local prox
    if v.prox and not v.fimIlha then
      prox = function() App.trocar('jogo', { id = v.prox }) end
    elseif v.prox then
      prox = function() App.trocar('mapa', { id = v.prox, novaIlha = tonumber(v.prox:sub(1, 1)) }) end
    else
      prox = function() App.trocar('final', {}) end
    end
    UI.botao('v-proximo', x + 128, by, 62, 22, { icone = 'jogar', rotulo = v.prox and 'Seguir' or 'Fim', foco = foco(3), acao = prox, tom = UI.COR.ouro })
  end
end

function J.desenhar()
  local L = J.layout()
  J.vista:posicionar(L.ox, L.oy)
  local V = J.vista
  V:desenharMar(0, 0, Tela.w, Tela.h)
  V:desenharTerreno()
  local destaques = nil
  local mi = J.arrasto and J.arrasto.i or J.pegando
  if mi then destaques = destinosDe(mi) end
  V:desenharEncaixes(destaques)
  -- tremor de peça fixa tocada
  for i, v in pairs(J.tremor) do V.anim[i].x = J.partida.estado.pos[i][1] + math.sin(v * 60) * 0.06 end
  V:desenharPecas(J.arrasto or (J.pegando and { i = J.pegando }))
  -- noite
  local am = V.amanhecer or 0
  love.graphics.setColor(0.02 + am * 0.08, 0.03 + am * 0.04, 0.12 - am * 0.04, V.escuro)
  love.graphics.rectangle('fill', 0, 0, Tela.w, Tela.h)
  V:desenharPocas()
  V:desenharLuz(App.brilho)
  FX.desenharContinuo('vagalumes', V.ox + V:largura() / 2, V.oy + V:altura() / 2)
  desenharDestaques()
  desenharArrasto()
  FX.desenharRajadas()
  desenharMao()
  desenharHUD(L)
  desenharBanner(L)
  desenharVitoria()
end

return J
