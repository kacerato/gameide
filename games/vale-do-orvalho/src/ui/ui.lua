-- Interface do jogo: HUD, controles de toque, avisos, diálogo com retrato, confirmação,
-- sono/resumo do dia e a pilha de menus (mochila, fabricar, amigos, loja, envio, baú, pausa, slots).
local Assets = require 'src.core.assets'
local Input = require 'src.core.input'
local Screen = require 'src.core.screen'
local Events = require 'src.core.events'
local State = require 'src.game.state'
local Inv = require 'src.game.inventory'
local Clock = require 'src.game.clock'
local NPCs = require 'src.game.npcs'
local Economy = require 'src.game.economy'
local Save = require 'src.game.save'
local ITEMS = require 'src.data.items'
local NPCDATA = require 'src.data.npcs'
local Text = require 'src.ui.text'
local Panel = require 'src.ui.panel'
local Gui = require 'src.ui.gui'
local U = require 'src.lib.util'

local UI = { stack = {}, toasts = {}, time = 0, opcoes = { toque = 'auto', musica = 0.7, efeitos = 0.8 } }
local Menus = {}
UI.Menus = Menus

local HOT_X, HOT_Y = 55, 148

-- utilidades --------------------------------------------------------------------
local function dim(a) love.graphics.setColor(0.1, 0.07, 0.12, a or 0.55) love.graphics.rectangle('fill', 0, 0, Screen.w, Screen.h) love.graphics.setColor(1, 1, 1, 1) end
local function icon(id, x, y, s) Assets.drawRef(ITEMS[id] and ITEMS[id].icone or id, x, y, 0, 0, s) end
local function fill(text, vars) return (text:gsub('{lia}', State.current and State.current.jogadora or 'Lia')) end
local function qtyText(n) return n > 1 and tostring(n) or '' end

--- desenha um item num encaixe de 20x20 (x,y = canto do encaixe)
local function drawSlotItem(s, x, y)
  if not s then return end
  icon(s.id, x + 2, y + 2)
  if s.q and s.q > 0 then
    love.graphics.setColor(s.q == 2 and 0.99 or 0.85, s.q == 2 and 0.75 or 0.88, s.q == 2 and 0.33 or 0.95, 1)
    love.graphics.rectangle('fill', x + 2, y + 2, 3, 3)
    love.graphics.setColor(1, 1, 1, 1)
  end
  if s.qtd > 1 then
    local t = tostring(s.qtd)
    Text.shadow(t, x + 18 - Text.width(t), y + 11, Text.C.branco)
  end
end

--- ponto da tela (centro do encaixe da barra) onde um item deveria "voar"
function UI.hotbarPoint(id)
  for i = 1, State.HOTBAR do
    local s = Inv.slot(i)
    if s and s.id == id then return HOT_X + 5 + (i - 1) * 20 + 10, HOT_Y + 14 end
  end
  return HOT_X + 105, HOT_Y + 14
end

-- pilha de camadas ----------------------------------------------------------------
function UI.push(layer) layer.fresh = true UI.stack[#UI.stack + 1] = layer return layer end
function UI.pop(layer)
  for i = #UI.stack, 1, -1 do if UI.stack[i] == layer or not layer then table.remove(UI.stack, i) break end end
  Input.reset()
end
function UI.top() return UI.stack[#UI.stack] end
function UI.blocking() return #UI.stack > 0 end

function UI.open(name, arg)
  local m = Menus[name]
  if not m then UI.toast('Menu indisponível: ' .. name) return end
  Events.emit('som', 'menu')
  return UI.push(m(arg))
end

-- avisos --------------------------------------------------------------------------
function UI.toast(text, ic)
  for _, t in ipairs(UI.toasts) do if t.text == text then t.t = 0 return end end
  table.insert(UI.toasts, { text = text, icon = ic, t = 0 })
  if #UI.toasts > 3 then table.remove(UI.toasts, 1) end
end

-- diálogo -------------------------------------------------------------------------
--- npcId (ou nil para narração), falas = lista de strings ou escolhas
--- divide falas longas em páginas que cabem na caixa (3 linhas com retrato, 4 sem)
local function paginate(npcId, falas)
  local out = {}
  local width, maxLines = npcId and 210 or 262, npcId and 3 or 4
  for _, f in ipairs(falas) do
    if type(f) ~= 'string' then out[#out + 1] = f
    else
      local expr, rest = f:match('^(%[%a+%])(.*)$')
      local lines = Text.wrap(fill(rest or f), width)
      if #lines <= maxLines then out[#out + 1] = f
      else
        for i = 1, #lines, maxLines do
          out[#out + 1] = (expr or '') .. table.concat(lines, ' ', i, math.min(#lines, i + maxLines - 1))
        end
      end
    end
  end
  return out
end
UI.paginate = paginate

function UI.say(npcId, falas, onDone)
  falas = paginate(npcId, falas)
  local d = { kind = 'dialogo', npc = npcId, falas = falas, i = 1, chars = 0, onDone = onDone, choice = 1 }
  d.update = function(self, dt) return UI.updateDialog(self, dt) end
  d.draw = function(self) UI.drawDialog(self) end
  return UI.push(d)
end

local function currentLine(d)
  local f = d.falas[d.i]
  if type(f) == 'table' then return f, nil end
  local expr, rest = tostring(f):match('^%[(%a+)%](.*)$')
  return fill(rest or f), expr
end

function UI.updateDialog(d, dt)
  local line = currentLine(d)
  if type(line) == 'table' then
    -- escolha
    local n = #line.opcoes
    if Input.pressed('cima') then d.choice = (d.choice - 2) % n + 1 end
    if Input.pressed('baixo') then d.choice = d.choice % n + 1 end
    return
  end
  local total = U.utf8len(line)
  d.chars = math.min(total, d.chars + dt * 45)
  local adv = Input.pressed('usar') or Input.pressed('interagir') or Input.tapIn(0, 0, Screen.w, Screen.h)
  if adv then
    if d.chars < total then d.chars = total
    else
      d.i = d.i + 1
      d.chars = 0
      if d.i > #d.falas then UI.pop(d) if d.onDone then d.onDone() end end
    end
    Events.emit('som', 'dialogo')
  end
end

function UI.drawDialog(d)
  local bx, by = 17, 112
  local line, expr = currentLine(d)
  if type(line) == 'table' then
    -- opções acima da caixa
    local opts = line.opcoes
    local h = #opts * 16 + 8
    Gui.begin(d)
    local y0 = by - h - 2
    Panel.draw('papel', 60, y0, 200, h)
    local chosen = nil
    for i, o in ipairs(opts) do
      local pressed = Gui.hit('op' .. i, 64, y0 + 4 + (i - 1) * 16, 192, 15, { noKey = true })
      if d.choice == i then Panel.draw('ativo', 64, y0 + 4 + (i - 1) * 16, 192, 15) end
      Text.print(fill(o[1]), 70, y0 + 7 + (i - 1) * 16)
      if pressed then chosen = i end
    end
    if not d.fresh2 then d.fresh2 = true elseif Input.pressed('usar') or Input.pressed('interagir') then chosen = d.choice end
    if chosen then
      local o = opts[chosen]
      Input.consume('usar') Input.consume('interagir')
      if o.amizade and d.npc then NPCs.addPontos(d.npc, o.amizade) end
      if o.define then State.setFlag(o.define) end
      local nf = {}
      local acao = o.acao
      for k = 1, d.i - 1 do nf[#nf + 1] = d.falas[k] end
      for _, r in ipairs(o.resposta or {}) do nf[#nf + 1] = r end
      for k = d.i + 1, #d.falas do nf[#nf + 1] = d.falas[k] end
      d.falas = nf
      d.chars = 0
      d.fresh2 = nil
      d.falas = paginate(d.npc, d.falas)
      if d.i > #d.falas then UI.pop(d) if d.onDone then d.onDone() end end
      if acao then acao() end
      return
    end
    line = fill(line.pergunta or '')
  end
  love.graphics.draw(Assets.image('assets/ui/dialogo.png'), bx, by)
  local hasPortrait = d.npc ~= nil
  if hasPortrait then
    local def = NPCDATA[d.npc]
    Assets.draw('retratos', def.retrato .. '_' .. (expr or 'neutro'), bx + 7, by + 7)
    Text.printc(def.nome, bx + 105, by + 6, Text.C.branco)
    Text.box(line, bx + 65, by + 22, 210, Text.C.tinta, math.floor(d.chars + 0.5) > 0 and math.floor(d.chars) or (type(d.falas[d.i]) == 'table' and 999 or 0))
  else
    -- narração: cobre o retrato com papel
    Panel.draw('papel', bx + 4, by + 4, 278, 56)
    Text.box(line, bx + 12, by + 12, 262, Text.C.tinta, type(d.falas[d.i]) == 'table' and 999 or math.floor(d.chars))
  end
  if type(d.falas[d.i]) ~= 'table' and d.chars >= U.utf8len(line) and math.floor(UI.time * 3) % 2 == 0 then
    love.graphics.setColor(0.25, 0.15, 0.19) love.graphics.polygon('fill', bx + 270, by + 52, bx + 276, by + 52, bx + 273, by + 56) love.graphics.setColor(1, 1, 1)
  end
end

-- confirmação --------------------------------------------------------------------
function UI.confirm(text, onYes, onNo)
  local c = { kind = 'confirm', text = text }
  c.update = function(self)
    if Input.pressed('cancelar') then UI.pop(self) if onNo then onNo() end end
  end
  c.draw = function(self)
    dim(0.35)
    local lines = Text.wrap(text, 180)
    local h = #lines * 10 + 36
    local x, y = 60, 90 - h / 2
    Panel.draw('papel', x, y, 200, h)
    for i, l in ipairs(lines) do Text.printc(l, 160, y + 8 + (i - 1) * 10) end
    Gui.begin(self)
    Gui.navigate()
    if Gui.button('sim', x + 20, y + h - 24, 70, 16, 'Sim') then UI.pop(self) if onYes then onYes() end return end
    if Gui.button('nao', x + 110, y + h - 24, 70, 16, 'Não') then UI.pop(self) if onNo then onNo() end end
    if not Gui.focus then Gui.setFocus('sim') end
  end
  return UI.push(c)
end

-- sono e resumo do dia -------------------------------------------------------------
function UI.sleep(desmaio, process)
  local s = { kind = 'sono', t = 0, fase = 'escurece' }
  s.update = function(self, dt)
    self.t = self.t + dt
    if self.fase == 'escurece' and self.t > 0.8 then
      self.resumo = process()
      local ok = Save.write(Save.slot or 1)
      self.salvo = ok
      self.fase = 'resumo'
      self.t = 0
    elseif self.fase == 'resumo' and self.t > 0.5 then
      if Input.pressed('usar') or Input.pressed('interagir') or Input.pressed('cancelar') or Input.tapIn(0, 0, Screen.w, Screen.h) then self.fase = 'clareia' self.t = 0 end
    elseif self.fase == 'clareia' and self.t > 0.6 then
      UI.pop(self)
      if desmaio then UI.say(nil, { 'Lia desmaiou de cansaço... Alguém a levou para casa.' .. (self.resumo.perda > 0 and (' A conta do médico: ' .. self.resumo.perda .. ' moedas.') or '') }) end
    end
  end
  s.draw = function(self)
    local a = self.fase == 'escurece' and math.min(1, self.t / 0.7) or self.fase == 'clareia' and math.max(0, 1 - self.t / 0.5) or 1
    love.graphics.setColor(0.06, 0.05, 0.09, a)
    love.graphics.rectangle('fill', 0, 0, Screen.w, Screen.h)
    love.graphics.setColor(1, 1, 1, 1)
    if self.fase == 'resumo' then
      local r = self.resumo
      Panel.draw('papel', 50, 20, 220, 140)
      Text.printc('Fim do dia', 160, 28)
      local y = 44
      if #r.lista == 0 then Text.printc('Nada foi enviado hoje.', 160, y, Text.C.apagado) y = y + 12 end
      for i, e in ipairs(r.lista) do
        if i > 6 then Text.print('...', 64, y) y = y + 10 break end
        icon(e.id, 60, y - 4)
        Text.print(e.qtd .. 'x ' .. ITEMS[e.id].nome, 80, y)
        Text.printr(U.money(e.valor), 256, y, Text.C.verde)
        y = y + 12
      end
      Text.printr('Total: ' .. U.money(r.vendas), 256, 118, Text.C.verde)
      Text.printc(string.format('%s, %d de %s', State.diaSemana(), r.dia, State.NOME_ESTACAO[r.estacao]), 160, 132)
      Text.printc(self.salvo and 'Jogo salvo.' or 'Não foi possível salvar!', 160, 144, self.salvo and Text.C.apagado or Text.C.vermelho)
    end
  end
  return UI.push(s)
end

-- HUD -------------------------------------------------------------------------------
local CLIMA_ICON = { sol = 'assets/ui/sol.png', chuva = 'assets/ui/chuva.png', tempestade = 'assets/ui/tempestade.png' }

function UI.touchVisible()
  if UI.opcoes.toque == 'sempre' then return true end
  if UI.opcoes.toque == 'nunca' then return false end
  return Input.touchMode
end

function UI.drawHUD(contextLabel)
  local g = State.current
  -- energia
  local r = U.clamp(g.energia / g.energiaMax, 0, 1)
  local vazia, cheia = Assets.image('assets/ui/energia-vazia.png'), Assets.image('assets/ui/energia-cheia.png')
  love.graphics.draw(vazia, 4, 4)
  local q = love.graphics.newQuad(0, 0, math.floor(18 + 73 * r), 18, cheia:getDimensions())
  love.graphics.draw(cheia, q, 4, 4)
  -- dinheiro
  Assets.draw('icones', 'status_moeda', 4, 21)
  Text.shadow(U.money(g.dinheiro), 21, 25, Text.C.branco)
  -- vida (na mina ou ferida)
  if UI.showHearts or (g.vida or 10) < (g.vidaMax or 10) then
    local v, vm = g.vida or 10, g.vidaMax or 10
    for k = 1, math.ceil(vm / 2) do
      local f = v >= k * 2 and 'status_coracao' or (v == k * 2 - 1 and 'status_meio_coracao' or 'status_sem_coracao')
      Assets.draw('icones', f, 4 + (k - 1) * 13, 37, 0, 0, 0.8)
    end
  end
  -- relógio
  love.graphics.draw(Assets.image('assets/ui/relogio.png'), 216, 4)
  Text.print(Clock.texto(), 216 + 24, 4 + 9)
  Text.printr(State.dataTexto(), 312, 4 + 9)
  Panel.draw('papel', 216, 30, 100, 20)
  love.graphics.draw(Assets.image('assets/ui/' .. State.estacao() .. '.png'), 220, 32)
  local ci = CLIMA_ICON[g.clima]
  if ci then love.graphics.draw(Assets.image(ci), 296, 32) else Assets.draw('icones', 'clima_' .. g.clima, 296, 32) end
  Text.print(State.NOME_ESTACAO[State.estacao()], 238, 36)
  -- barra rápida
  love.graphics.draw(Assets.image('assets/ui/hotbar.png'), HOT_X, HOT_Y)
  local ativo = Assets.image('assets/ui/ativo.png')
  for i = 1, State.HOTBAR do
    local sx, sy = HOT_X + 5 + (i - 1) * 20, HOT_Y + 4
    if i == g.hot then love.graphics.draw(ativo, sx, sy) end
    local s = Inv.slot(i)
    drawSlotItem(s, sx, sy)
    if s and s.id == 'regador' then
      love.graphics.setColor(0.16, 0.48, 0.68, 1)
      love.graphics.rectangle('fill', sx + 3, sy + 17, math.floor(14 * g.agua / g.aguaMax), 2)
      love.graphics.setColor(1, 1, 1, 1)
    end
  end
  local s, it = Inv.selected()
  if it then Text.shadow(it.nome, 160 - Text.width(it.nome) / 2, HOT_Y - 10, Text.C.creme) end
  -- avisos
  local ty = 118
  for i = #UI.toasts, 1, -1 do
    local t = UI.toasts[i]
    local lines = Text.wrap(t.text, 200)
    local w = 0
    for _, l in ipairs(lines) do w = math.max(w, Text.width(l)) end
    w = w + (t.icon and 26 or 10)
    local h = #lines * 10 + 6
    local a = math.min(1, (3 - t.t) * 2)
    local x = 160 - w / 2
    ty = ty - h - 2
    Panel.draw('papel', x, ty, w, h, a)
    if t.icon then Assets.drawRef(t.icon, x + 4, ty + math.floor((h - 16) / 2)) end
    for k, l in ipairs(lines) do Text.print(l, x + (t.icon and 22 or 5), ty + 3 + (k - 1) * 10, Text.C.tinta, a) end
  end
  -- controles de toque
  if UI.touchVisible() then UI.drawTouch(contextLabel) end
end

local function circleButton(b, label, ic)
  local held = b.held
  love.graphics.setColor(0.25, 0.15, 0.19, held and 0.85 or 0.55)
  love.graphics.circle('fill', b.x, b.y + 1, b.r)
  love.graphics.setColor(0.97, 0.76, 0.51, held and 1 or 0.85)
  love.graphics.circle('fill', b.x, b.y - (held and 0 or 1), b.r - 1)
  love.graphics.setColor(0.25, 0.15, 0.19, 1)
  love.graphics.circle('line', b.x, b.y - (held and 0 or 1), b.r - 1)
  love.graphics.setColor(1, 1, 1, 1)
  if ic then Assets.drawRef(ic, b.x - 8, b.y - 9) end
  if label then Text.printc(label, b.x, b.y - 4 - (held and 0 or 1)) end
end

function UI.layoutTouch(contextLabel, inMenu)
  local vis = UI.touchVisible() and not inMenu
  local _, it = Inv.selected()
  Input.setButton('usar', 296, 118, 14, 'usar', vis)
  Input.setButton('interagir', 268, 96, 11, 'interagir', vis and contextLabel ~= nil)
  Input.setButton('mochila', 300, 64, 10, 'inventario', vis)
  Input.setButton('pausa', 300, 86, 8, 'pausa', vis)
  Input.joyEnabled = not inMenu
end

function UI.drawTouch(contextLabel)
  local B = Input.buttons
  local _, it = Inv.selected()
  if B.usar and B.usar.visible then circleButton(B.usar, nil, it and it.icone or 'icones:menu_confirmar') end
  if B.interagir and B.interagir.visible then
    circleButton(B.interagir)
    Text.printc(contextLabel or '', B.interagir.x, B.interagir.y - 4)
  end
  if B.mochila and B.mochila.visible then circleButton(B.mochila, nil, 'icones:kit_mapa') end
  if B.pausa and B.pausa.visible then circleButton(B.pausa, nil, nil) love.graphics.setColor(0.25, 0.15, 0.19) love.graphics.rectangle('fill', B.pausa.x - 3, B.pausa.y - 4, 2, 6) love.graphics.rectangle('fill', B.pausa.x + 1, B.pausa.y - 4, 2, 6) love.graphics.setColor(1, 1, 1) end
  local j = Input.joy
  if j then
    love.graphics.setColor(0.25, 0.15, 0.19, 0.35)
    love.graphics.circle('fill', j.ox, j.oy, 22)
    love.graphics.setColor(0.97, 0.76, 0.51, 0.8)
    local dx, dy = j.x - j.ox, j.y - j.oy
    local d = math.sqrt(dx * dx + dy * dy)
    if d > 22 then dx, dy = dx / d * 22, dy / d * 22 end
    love.graphics.circle('fill', j.ox + dx, j.oy + dy, 8)
    love.graphics.setColor(1, 1, 1, 1)
  elseif UI.touchVisible() then
    love.graphics.setColor(0.25, 0.15, 0.19, 0.18)
    love.graphics.circle('fill', 40, 128, 22)
    love.graphics.setColor(1, 1, 1, 1)
  end
end

--- toques na barra rápida (mundo)
function UI.hotbarTaps()
  for i = 1, State.HOTBAR do
    if Input.tapIn(HOT_X + 5 + (i - 1) * 20, HOT_Y + 4, 20, 20) then
      if State.current.hot == i then return true end
      Inv.select(i)
      Events.emit('som', 'clique')
      return true
    end
  end
end

-- atualização e desenho -------------------------------------------------------------------
function UI.update(dt)
  UI.time = UI.time + dt
  for i = #UI.toasts, 1, -1 do
    local t = UI.toasts[i]
    t.t = t.t + dt
    if t.t > 3 then table.remove(UI.toasts, i) end
  end
  local top = UI.top()
  if top then
    if top.fresh then top.fresh = false return end -- ignora a entrada do frame em que abriu
    if top.update then top:update(dt) end
  end
end

function UI.drawLayers()
  for _, l in ipairs(UI.stack) do if l.draw then l:draw() end end
end

-- MENUS ===============================================================================
local function baseMenu(kind, title)
  local m = { kind = kind, title = title }
  m.update = function(self, dt)
    if self.detalhe and Input.pressed('cancelar') then self.detalhe = nil return end
    if Input.pressed('cancelar') or (Input.pressed('inventario') and kind == 'inventario') then UI.pop(self) if self.onClose then self:onClose() end end
  end
  return m
end

local function closeButton(m)
  if Gui.button('fechar', 290, 10, 20, 14, 'x', { style = 'madeira' }) then UI.pop(m) if m.onClose then m:onClose() end return true end
end

-- grade de inventário 6x6 (inventario.png) -------------------------------------------------
local function drawGrid(m, x, y, slots, onTap, opts)
  opts = opts or {}
  love.graphics.draw(Assets.image('assets/ui/inventario.png'), x, y)
  local ativo = Assets.image('assets/ui/ativo.png')
  for i = 1, 36 do
    local col, row = (i - 1) % 6, math.floor((i - 1) / 6)
    local sx, sy = x + 5 + col * 20, y + 4 + row * 20
    local id = (opts.prefix or 'g') .. i
    local pressed, foc = Gui.hit(id, sx, sy, 20, 20)
    if foc or m.held == i and opts.prefix == m.heldPrefix then love.graphics.draw(ativo, sx, sy) end
    if foc then m.focusSlot = i m.focusPrefix = opts.prefix end
    if i <= State.HOTBAR and opts.hotbar then
      love.graphics.setColor(0.25, 0.15, 0.19, 0.5)
      love.graphics.rectangle('fill', sx + 1, sy + 1, 4, 5)
      love.graphics.setColor(1, 1, 1)
    end
    drawSlotItem(slots[i], sx, sy)
    if pressed then onTap(i) end
  end
end

local function itemDetail(s, x, y, w)
  if not s then Text.printc('Espaço vazio', x + w / 2, y + 30, Text.C.apagado) return y end
  local it = ITEMS[s.id]
  Assets.drawRef(it.icone, x + 4, y + 2, 0, 0, 2)
  Text.print(it.nome, x + 40, y + 6)
  local qual = s.q == 2 and 'Qualidade ouro' or s.q == 1 and 'Qualidade prata' or nil
  Text.print(qual or ({ ferramenta = 'Ferramenta', semente = 'Semente', colheita = 'Colheita', recurso = 'Recurso', coleta = 'Coleta', peixe = 'Peixe', comida = 'Comida', objeto = 'Objeto' })[it.tipo], x + 40, y + 18, Text.C.apagado)
  local n = Text.box(it.desc or '', x + 4, y + 40, w - 8)
  local yy = y + 44 + n * 10
  if it.preco and it.tipo ~= 'ferramenta' then
    Assets.draw('icones', 'status_moeda', x + 2, yy - 4)
    Text.print(Inv.price(s.id, s.q) .. ' cada', x + 20, yy)
    yy = yy + 12
  end
  if it.energia then Text.print('+' .. it.energia .. ' energia', x + 4, yy, Text.C.verde) yy = yy + 12 end
  if it.id == 'regador' then Text.print('Água: ' .. State.current.agua .. '/' .. State.current.aguaMax, x + 4, yy) yy = yy + 12 end
  return yy
end

--- abas no topo; retorna o x onde terminam
local function tabs(m, list, y)
  local x = 12
  for _, t in ipairs(list) do
    local w = Text.width(t[2]) + 18
    local active = m.tab == t[1]
    local id = 'tab_' .. t[1]
    local pressed, foc = Gui.hit(id, x, y, w, 17)
    Panel.draw(active and 'ativo' or 'papel', x, y + (active and 0 or 1), w, active and 17 or 16)
    Text.printc(t[2], x + w / 2, y + 5, active and Text.C.tinta or Text.C.apagado)
    if foc and not active then love.graphics.setColor(0.25, 0.15, 0.19) love.graphics.rectangle('fill', x + 5, y + 14, w - 10, 1) love.graphics.setColor(1, 1, 1) end
    if pressed then m.tab = t[1] m.page = 1 m.sel = 1 m.detalhe = nil Events.emit('som', 'clique') end
    x = x + w + 2
  end
  return x
end

-- MOCHILA / FABRICAR / AMIGOS ----------------------------------------------------------
Menus.inventario = function(tab)
  local m = baseMenu('inventario')
  m.tab = tab or 'mochila'
  m.draw = function(self)
    dim()
    Panel.draw('madeira', 6, 6, 308, 168)
    Gui.begin(self)
    Gui.navigate()
    tabs(self, { { 'mochila', 'Mochila' }, { 'fabricar', 'Fabricar' }, { 'amigos', 'Amigos' }, { 'mapa', 'Mapa' } }, 10)
    if closeButton(self) then return end
    if self.tab == 'mochila' then Menus.drawBag(self)
    elseif self.tab == 'fabricar' then Menus.drawCraft(self, 'bancada')
    elseif self.tab == 'mapa' then Menus.drawMap(self)
    else Menus.drawFriends(self) end
  end
  return m
end

function Menus.drawBag(m)
  local inv = State.current.inventario
  drawGrid(m, 14, 30, inv, function(i)
    if m.held then
      if m.held ~= i then Inv.swap(m.held, i) Events.emit('som', 'clique') end
      m.held = nil
    elseif inv[i] then m.held = i m.heldPrefix = 'g' end
    m.sel = i
  end, { hotbar = true, prefix = 'g' })
  Panel.draw('papel', 150, 30, 158, 130)
  local sel = m.focusSlot or m.sel or 1
  local s = inv[sel]
  local y = itemDetail(s, 152, 32, 154)
  local it = s and ITEMS[s.id]
  if it and it.energia then
    if Gui.button('comer', 160, 140, 64, 16, 'Comer') then
      local slot = sel
      UI.confirm('Comer ' .. it.nome .. '?', function()
        Inv.removeAt(slot, 1)
        local g = State.current
        g.energia = math.min(g.energiaMax, g.energia + it.energia)
        Events.emit('som', 'comer')
      end)
    end
  end
  if s and sel > State.HOTBAR and Gui.button('abarra', 230, 140, 72, 16, 'Pra barra') then
    for i = 1, State.HOTBAR do if not inv[i] then Inv.swap(sel, i) break end end
  end
  Text.print(m.held and 'Toque outro espaço para trocar.' or 'Toque um item para mover.', 16, 162, Text.C.creme)
end

function Menus.drawCraft(m, estacao)
  local list = Economy.recipes(estacao)
  m.sel = m.sel or 1
  local per = 6
  m.page = m.page or 1
  local pages = math.max(1, math.ceil(#list / per))
  m.page = U.clamp(m.page, 1, pages)
  Panel.draw('papel', 14, 30, 140, 130)
  for k = 1, per do
    local idx = (m.page - 1) * per + k
    local r = list[idx]
    if r then
      local ok = Economy.unlocked(r)
      local y = 34 + (k - 1) * 17
      local can = ok and Economy.canCraft(r)
      local pressed, foc = Gui.hit('r' .. idx, 18, y, 132, 16)
      if foc or m.sel == idx then Panel.draw(foc and 'ativo' or 'encaixe', 18, y, 132, 16) end
      if pressed then m.sel = idx end
      if foc then m.sel = idx end
      if ok then icon(r.gera[1], 20, y) Text.print(ITEMS[r.gera[1]].nome, 38, y + 4, can and Text.C.tinta or Text.C.apagado)
      else Text.print('???', 38, y + 4, Text.C.apagado) end
    end
  end
  if pages > 1 then
    if Gui.button('pprev', 18, 146, 20, 12, '<') then m.page = math.max(1, m.page - 1) end
    Text.printc(m.page .. '/' .. pages, 84, 147)
    if Gui.button('pnext', 130, 146, 20, 12, '>') then m.page = math.min(pages, m.page + 1) end
  end
  Panel.draw('papel', 160, 30, 148, 130)
  local r = list[m.sel]
  if not r then return end
  if not Economy.unlocked(r) then
    Text.box('Receita ainda não descoberta. Converse com os moradores e explore o vale.', 166, 40, 136, Text.C.apagado)
    return
  end
  local out = ITEMS[r.gera[1]]
  Assets.drawRef(out.icone, 166, 36, 0, 0, 2)
  Text.print(out.nome .. (r.gera[2] > 1 and (' x' .. r.gera[2]) or ''), 202, 40)
  local y = 72
  for _, id in ipairs(U.keys(r.usa)) do
    local need, have = r.usa[id], Inv.count(id)
    icon(id, 166, y - 4)
    Text.print(need .. ' ' .. ITEMS[id].nome, 184, y - 3, Text.C.tinta)
    Text.print('você tem ' .. have, 184, y + 6, have >= need and Text.C.verde or Text.C.vermelho)
    y = y + 14
  end
  local can, why = Economy.canCraft(r)
  if Gui.button('craft', 196, 140, 80, 16, estacao == 'fogao' and 'Cozinhar' or 'Fabricar', { disabled = not can }) then
    if Economy.craft(r) then
      UI.toast('Você fez ' .. out.nome .. '!', out.icone)
      Events.emit('som', 'fabricar')
    end
  end
  if not can and why == 'espaco' then Text.print('Mochila cheia', 200, 128, Text.C.vermelho) end
end

function Menus.drawFriends(m)
  if m.detalhe then Menus.drawFriendDetail(m, m.detalhe) return end
  local ids = U.keys(NPCDATA)
  for i, id in ipairs(ids) do
    local def = NPCDATA[id]
    local col, row = (i - 1) % 2, math.floor((i - 1) / 2)
    local x, y = 14 + col * 148, 30 + row * 44
    local pressed, foc = Gui.hit('f' .. id, x, y, 146, 42)
    Panel.draw(foc and 'ativo' or 'papel', x, y, 146, 42)
    Assets.draw('retratos', def.retrato .. '_neutro', x + 3, y + 3, 0, 0, 0.75)
    local conheceu = State.flag('conheceu_' .. id)
    Text.print(conheceu and def.nome or '???', x + 42, y + 5)
    Text.print(def.oficio, x + 42, y + 15, Text.C.apagado)
    local h = NPCs.coracoes(id)
    for k = 1, 10 do
      local f = k <= h and 'status_coracao' or 'status_sem_coracao'
      Assets.draw('icones', f, x + 40 + (k - 1) * 10, y + 25, 0, 0, 0.625)
    end
    local a = NPCs.amizade(id)
    if a.falouHoje then love.graphics.setColor(0.15, 0.58, 0.42) love.graphics.rectangle('fill', x + 136, y + 6, 4, 4) love.graphics.setColor(1, 1, 1) end
    if a.presenteHoje then love.graphics.setColor(0.91, 0.27, 0.22) love.graphics.rectangle('fill', x + 136, y + 12, 4, 4) love.graphics.setColor(1, 1, 1) end
    if pressed then m.detalhe = id Events.emit('som', 'clique') end
    if pressed or foc then
      local b = def.aniversario
      m.info = def.nome .. ' faz aniversário em ' .. b[2] .. ' de ' .. State.NOME_ESTACAO[b[1]]:lower() .. '. ' .. (a.falouHoje and 'Já conversaram hoje.' or 'Ainda não conversaram hoje.')
    end
  end
  Text.print(m.info or 'Toque num morador para ver detalhes. Converse e presenteie todo dia.', 14, 162, Text.C.creme)
end

local GOSTO_COR = { ama = { 0.91, 0.27, 0.22 }, gosta = { 0.15, 0.58, 0.42 }, neutro = { 0.55, 0.45, 0.42 }, odeia = { 0.33, 0.38, 0.49 } }
local GOSTO_NOME = { ama = 'Ama', gosta = 'Gosta', neutro = 'Tanto faz', odeia = 'Odeia' }

function Menus.drawFriendDetail(m, id)
  local def = NPCDATA[id]
  local x, y, w, h = 30, 26, 260, 138
  Panel.draw('papel', x, y, w, h)
  Assets.draw('retratos', def.retrato .. '_feliz', x + 8, y + 8)
  local conheceu = State.flag('conheceu_' .. id)
  Text.print(conheceu and def.nome or '???', x + 64, y + 10)
  Text.print(def.oficio, x + 64, y + 21, Text.C.apagado)
  local hts = NPCs.coracoes(id)
  for k = 1, 10 do Assets.draw('icones', k <= hts and 'status_coracao' or 'status_sem_coracao', x + 64 + (k - 1) * 12, y + 32, 0, 0, 0.75) end
  local b = def.aniversario
  Text.print('Aniversário: ' .. b[2] .. ' de ' .. State.NOME_ESTACAO[b[1]]:lower(), x + 64, y + 48)
  local pts = NPCs.amizade(id).pontos or 0
  Text.print('Próximo coração: ' .. (hts >= 10 and 'máximo!' or (pts % 100) .. '/100'), x + 64, y + 58, Text.C.apagado)
  Text.print('Presentes que você já descobriu:', x + 8, y + 74)
  local known = (State.current.presentesConhecidos or {})[id] or {}
  local list = U.keys(known)
  if #list == 0 then Text.print('Nenhum ainda. Experimente dar algo!', x + 8, y + 88, Text.C.apagado) end
  for i, item in ipairs(list) do
    if i > 8 then break end
    local col, row = (i - 1) % 4, math.floor((i - 1) / 4)
    local ix, iy = x + 8 + col * 62, y + 86 + row * 20
    icon(item, ix, iy)
    local c = GOSTO_COR[known[item]] or Text.C.tinta
    Text.print(GOSTO_NOME[known[item]] or '', ix + 18, iy + 5, c)
  end
  if Gui.button('fechar_det', x + w - 64, y + h - 20, 56, 15, 'Voltar') then m.detalhe = nil end
end

--- mapa esquemático do vale: áreas, onde a Lia está e onde estão os moradores conhecidos
local AREAS = {
  { id = 'caverna', nome = 'Gruta', x = 200, y = 34, w = 70, h = 26 },
  { id = 'fazenda', nome = 'Pomar da Lia', x = 30, y = 66, w = 96, h = 50, dentro = { casa = 'Casa' } },
  { id = 'vila', nome = 'Vila do Orvalho', x = 170, y = 66, w = 120, h = 50, dentro = { loja = 'Mercearia' } },
  { id = 'praia', nome = 'Praia da Maré', x = 60, y = 128, w = 220, h = 26 },
}
function Menus.drawMap(m)
  Panel.draw('papel', 12, 28, 296, 132)
  local g = State.current
  local here = g.mapa
  if here == 'casa' then here = 'fazenda' elseif here == 'loja' then here = 'vila' elseif here:match('^mina_') then here = 'caverna' end
  -- caminhos
  love.graphics.setColor(0.74, 0.42, 0.29, 1)
  love.graphics.setLineWidth(3)
  love.graphics.line(126, 91, 170, 91)
  love.graphics.line(235, 60, 235, 66)
  love.graphics.line(90, 116, 90, 128)
  love.graphics.line(245, 116, 245, 128)
  love.graphics.setLineWidth(1)
  for _, a in ipairs(AREAS) do
    local cur = a.id == here
    Panel.draw(cur and 'ativo' or 'encaixe', a.x, a.y, a.w, a.h)
    Text.printc(a.nome, a.x + a.w / 2, a.y + 4, cur and Text.C.tinta or Text.C.apagado)
  end
  -- moradores conhecidos
  local count = {}
  for _, n in ipairs(NPCs.list) do
    if n.mapa and State.flag('conheceu_' .. n.id) then
      local area = n.mapa == 'loja' and 'vila' or (n.mapa:match('^mina') and 'caverna') or n.mapa
      for _, a in ipairs(AREAS) do
        if a.id == area then
          count[area] = (count[area] or 0) + 1
          local k = count[area]
          Assets.draw('retratos', n.def.retrato .. '_neutro', a.x + 4 + (k - 1) * 18, a.y + a.h - 19, 0, 0, 0.34)
        end
      end
    end
  end
  for _, a in ipairs(AREAS) do
    if a.id == here then
      local bob = math.floor(UI.time * 3) % 2
      Assets.draw('retratos', 'lia_feliz', a.x + a.w - 22, a.y + a.h - 21 - bob, 0, 0, 0.38)
    end
  end
  local fundo = (g.mina and g.mina.maisFundo) or 0
  Text.print('Mina: andar mais fundo ' .. fundo .. '/10', 18, 34, Text.C.apagado)
  Text.print(State.NOME_ESTACAO[State.estacao()] .. ', dia ' .. g.dia .. ' do ano ' .. g.ano, 18, 46, Text.C.apagado)
end

Menus.fabricar = function(estacao)
  local m = baseMenu('fabricar')
  m.draw = function(self)
    dim()
    Panel.draw('madeira', 6, 6, 308, 168)
    Gui.begin(self) Gui.navigate()
    Text.print(estacao == 'fogao' and 'Fogão' or 'Bancada', 16, 13, Text.C.creme)
    if closeButton(self) then return end
    Menus.drawCraft(self, estacao)
  end
  return m
end

-- ENVIO ------------------------------------------------------------------------------------
Menus.envio = function()
  local m = baseMenu('envio')
  m.draw = function(self)
    dim()
    Panel.draw('madeira', 6, 6, 308, 168)
    Gui.begin(self) Gui.navigate()
    Text.print('Caixa de envio', 16, 13, Text.C.creme)
    if closeButton(self) then return end
    local inv = State.current.inventario
    drawGrid(self, 14, 30, inv, function(i) self.sel = i end, { prefix = 'g' })
    local sel = self.focusSlot or self.sel or 1
    Panel.draw('papel', 150, 30, 158, 130)
    local s = inv[sel]
    if s then
      local it = ITEMS[s.id]
      icon(s.id, 154, 34)
      Text.print(it.nome, 174, 38)
      if it.tipo == 'ferramenta' then Text.print('Ferramentas não são vendidas.', 156, 58, Text.C.apagado)
      else
        Text.print(Inv.price(s.id, s.q) .. ' moedas cada', 156, 56, Text.C.verde)
        if Gui.button('env1', 156, 70, 70, 16, 'Enviar 1') then Economy.ship(sel, 1) Events.emit('som', 'enviar') end
        if Gui.button('envt', 230, 70, 74, 16, 'Enviar ' .. s.qtd) then Economy.ship(sel, s.qtd) Events.emit('som', 'enviar') end
      end
    end
    local env = State.current.envio
    local n = 0
    for _, e in ipairs(env) do n = n + e.qtd end
    Text.print('Na caixa: ' .. n .. ' item(ns)', 156, 98)
    Text.print('Valor: ' .. U.money(Economy.shipTotal()), 156, 110, Text.C.verde)
    for k = 1, math.min(7, #env) do icon(env[#env - k + 1].id, 154 + (k - 1) * 18, 120) end
    if #env > 0 and Gui.button('desf', 230, 140, 74, 16, 'Desfazer') then Economy.unship() end
    Text.print('O Nilo recolhe à noite.', 16, 162, Text.C.creme)
  end
  return m
end

-- LOJA ---------------------------------------------------------------------------------------
Menus.loja = function(shopId)
  local m = baseMenu('loja')
  m.tab = 'comprar'
  m.sel = 1
  m.draw = function(self)
    dim()
    local shop = Economy.shop(shopId)
    Panel.draw('madeira', 6, 6, 308, 168)
    Gui.begin(self) Gui.navigate()
    local tx = tabs(self, { { 'comprar', 'Comprar' }, { 'vender', 'Vender' } }, 10)
    Text.printr(shop.nome, 284, 14, Text.C.creme)
    if closeButton(self) then return end
    -- lado direito: atendente e dinheiro
    Panel.draw('papel', 214, 30, 94, 130)
    local def = NPCDATA[shop.atendente]
    Assets.draw('retratos', def.retrato .. '_feliz', 237, 34)
    Text.printc(def.nome, 261, 84)
    Assets.draw('icones', 'status_moeda', 222, 94)
    Text.print(U.money(State.current.dinheiro), 240, 98)
    if self.tab == 'comprar' then
      local stock = Economy.stock(shopId)
      local per, page = 6, self.page or 1
      local pages = math.max(1, math.ceil(#stock / per))
      page = U.clamp(page, 1, pages) self.page = page
      Panel.draw('papel', 14, 30, 196, 130)
      for k = 1, per do
        local idx = (page - 1) * per + k
        local e = stock[idx]
        if e then
          local y = 34 + (k - 1) * 17
          local pressed, foc = Gui.hit('s' .. idx, 18, y, 188, 16)
          if foc or self.sel == idx then Panel.draw(foc and 'ativo' or 'encaixe', 18, y, 188, 16) end
          if foc or pressed then self.sel = idx end
          icon(e.id, 20, y)
          Text.print(ITEMS[e.id].nome, 38, y + 4)
          Text.printr(tostring(e.preco), 202, y + 4, State.current.dinheiro >= e.preco and Text.C.tinta or Text.C.vermelho)
          if pressed and Input.touchMode then self.sel = idx end
        end
      end
      if pages > 1 then
        if Gui.button('pp', 18, 146, 20, 12, '<') then self.page = page - 1 end
        Text.printc(page .. '/' .. pages, 112, 147)
        if Gui.button('pn', 186, 146, 20, 12, '>') then self.page = page + 1 end
      end
      local e = stock[self.sel or 1]
      if e then
        if Gui.button('b1', 218, 112, 86, 16, 'Comprar 1') then
          local ok, why = Economy.buy(e.id, e.preco, 1)
          if ok then Events.emit('som', 'comprar') else UI.toast(why == 'dinheiro' and 'Dinheiro insuficiente.' or 'Mochila cheia.') Events.emit('som', 'erro') end
        end
        if Gui.button('b5', 218, 132, 86, 16, 'Comprar 5') then
          local ok, why = Economy.buy(e.id, e.preco, 5)
          if ok then Events.emit('som', 'comprar') else UI.toast(why == 'dinheiro' and 'Dinheiro insuficiente.' or 'Mochila cheia.') Events.emit('som', 'erro') end
        end
      end
    else
      local inv = State.current.inventario
      drawGrid(self, 14, 30, inv, function(i) self.vsel = i end, { prefix = 'v' })
      local sel = self.focusSlot or self.vsel or 1
      local s = inv[sel]
      if s and ITEMS[s.id].tipo ~= 'ferramenta' then
        local price = Economy.sellPrice(shopId, s)
        Text.print(ITEMS[s.id].nome, 148, 34)
        Text.print(price .. ' cada', 148, 46, Text.C.verde)
        if Gui.button('v1', 218, 112, 86, 16, 'Vender 1') then Economy.sell(shopId, sel, 1) Events.emit('som', 'vender') end
        if Gui.button('vt', 218, 132, 86, 16, 'Vender ' .. s.qtd) then Economy.sell(shopId, sel, s.qtd) Events.emit('som', 'vender') end
      end
    end
  end
  return m
end

-- BAÚ ------------------------------------------------------------------------------------------
Menus.bau = function(bau)
  local m = baseMenu('bau')
  bau.itens = bau.itens or {}
  for i = 1, 36 do if bau.itens[i] == nil then bau.itens[i] = false end end
  m.draw = function(self)
    dim()
    Panel.draw('madeira', 6, 6, 308, 168)
    Gui.begin(self) Gui.navigate()
    Text.print('Baú', 16, 13, Text.C.creme)
    Text.print('Mochila', 166, 13, Text.C.creme)
    if closeButton(self) then return end
    local inv = State.current.inventario
    drawGrid(self, 14, 30, bau.itens, function(i)
      local s = bau.itens[i]
      if s then local left = Inv.add(s.id, s.qtd, s.q) if left == 0 then bau.itens[i] = false else s.qtd = left end Events.emit('som', 'clique') end
    end, { prefix = 'b' })
    drawGrid(self, 166, 30, inv, function(i)
      local s = inv[i]
      if s and ITEMS[s.id].tipo ~= 'ferramenta' then
        for k = 1, 36 do if not bau.itens[k] then bau.itens[k] = { id = s.id, qtd = s.qtd, q = s.q } inv[i] = false break end end
        Events.emit('som', 'clique')
      end
    end, { prefix = 'i' })
    Text.print('Toque um item para mover.', 16, 162, Text.C.creme)
  end
  return m
end

-- PAUSA, OPÇÕES E SLOTS ----------------------------------------------------------------
Menus.pausa = function()
  local m = baseMenu('pausa')
  m.update = function(self)
    if Input.pressed('cancelar') or Input.pressed('pausa') then UI.pop(self) end
  end
  m.draw = function(self)
    dim(0.6)
    Panel.draw('madeira', 100, 22, 120, 140)
    Text.printc('Pausa', 160, 30, Text.C.creme)
    Gui.begin(self) Gui.navigate()
    local y = 44
    local function b(id, label) local p = Gui.button(id, 112, y, 96, 17, label) y = y + 21 return p end
    if b('cont', 'Continuar') then UI.pop(self) return end
    if b('salvar', 'Salvar') then UI.open('slots', 'salvar') end
    if b('carregar', 'Carregar') then UI.open('slots', 'carregar') end
    if b('opcoes', 'Opções') then UI.open('opcoes') end
    if b('titulo', 'Tela inicial') then UI.confirm('Voltar à tela inicial? O progresso desde o último save será perdido.', function() Events.emit('titulo') end) end
  end
  return m
end

Menus.opcoes = function()
  local m = baseMenu('opcoes')
  m.draw = function(self)
    dim(0.6)
    Panel.draw('madeira', 70, 24, 180, 140)
    Text.printc('Opções', 160, 38, Text.C.creme)
    Gui.begin(self) Gui.navigate()
    local o = UI.opcoes
    local function row(y, label, value, id, dec, inc)
      Panel.draw('papel', 80, y, 160, 18)
      Text.print(label, 86, y + 5)
      if Gui.button(id .. '-', 176, y + 1, 16, 16, '<') then dec() Events.emit('opcoes') end
      Text.printc(value, 207, y + 5)
      if Gui.button(id .. '+', 222, y + 1, 16, 16, '>') then inc() Events.emit('opcoes') end
    end
    row(54, 'Música', tostring(math.floor(o.musica * 10 + 0.5)), 'mus', function() o.musica = math.max(0, o.musica - 0.1) end, function() o.musica = math.min(1, o.musica + 0.1) end)
    row(76, 'Efeitos', tostring(math.floor(o.efeitos * 10 + 0.5)), 'efx', function() o.efeitos = math.max(0, o.efeitos - 0.1) end, function() o.efeitos = math.min(1, o.efeitos + 0.1) end)
    local modes = { 'auto', 'sempre', 'nunca' }
    local cycle = function(d) for i, v in ipairs(modes) do if v == o.toque then o.toque = modes[(i - 1 + d) % 3 + 1] return end end end
    row(98, 'Toque', o.toque, 'toq', function() cycle(-1) end, function() cycle(1) end)
    local fs = love.window and love.window.getFullscreen and love.window.getFullscreen() or false
    row(120, 'Tela cheia', fs and 'sim' or 'não', 'fs', function() pcall(love.window.setFullscreen, not fs) end, function() pcall(love.window.setFullscreen, not fs) end)
    if Gui.button('ok', 120, 144, 80, 16, 'Voltar') then UI.pop(self) end
  end
  return m
end

Menus.slots = function(modo)
  local m = baseMenu('slots')
  m.draw = function(self)
    dim(0.6)
    Panel.draw('madeira', 50, 24, 220, 136)
    Text.printc(modo == 'salvar' and 'Salvar em qual espaço?' or 'Carregar qual jogo?', 160, 32, Text.C.creme)
    Gui.begin(self) Gui.navigate()
    for i = 1, Save.SLOTS do
      local info = Save.info(i)
      local y = 46 + (i - 1) * 30
      local label = info and (info.erro and 'Save corrompido' or string.format('%s  %d de %s', info.nome or 'Lia', info.dia, info.estacao)) or 'Vazio'
      local pressed, foc = Gui.hit('slot' .. i, 60, y, 200, 26)
      Panel.draw(foc and 'ativo' or 'papel', 60, y, 200, 26)
      Text.print(i .. '.', 66, y + 9)
      Text.print(label, 80, y + 5)
      if info and not info.erro then Text.print(U.money(info.dinheiro) .. ' moedas', 80, y + 15, Text.C.apagado) end
      if pressed then
        if modo == 'salvar' then
          local function doSave()
            local ok = Save.write(i)
            UI.toast(ok and ('Jogo salvo no espaço ' .. i .. '.') or 'Erro ao salvar!')
            UI.pop(self)
          end
          if info and Save.slot ~= i then UI.confirm('Substituir o jogo do espaço ' .. i .. '?', doSave) else doSave() end
        elseif info and not info.erro then
          Events.emit('carregar', i)
        end
      end
    end
    if Gui.button('voltar', 120, 138, 80, 16, 'Voltar') then UI.pop(self) end
  end
  return m
end

return UI
