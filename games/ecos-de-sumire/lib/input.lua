-- Entrada unificada: teclado + joystick virtual e botões de toque.
-- Jogo: Input.eixo(), Input.segurando(b), Input.pegou(b) (borda, consome).
-- Menus: Input.empilharMenu(fn) recebe "cima","baixo","esq","dir","ok","voltar".
local Atlas = require("lib.atlas")

local M = {}
local Tela = require("lib.tela")

local teclas = {}         -- tecla -> true
local seg = {}            -- botão -> contagem de fontes segurando
local bordas = {}         -- botão -> pressionado neste quadro
local joy = { x = 0, y = 0, ativo = false }
local menus = {}
M.toqueVisivel = true

local MAPA = {
	w = "cima", up = "cima", s = "baixo", down = "baixo", a = "esq", left = "esq", d = "dir", right = "dir",
	j = "golpe", z = "golpe", space = "golpe", enter = "golpe",
	k = "esquiva", x = "esquiva", leftShift = "esquiva", rightShift = "esquiva",
	l = "item", c = "item", q = "trocar", tab = "trocar", escape = "pausa", back = "pausa", p = "pausa",
}
local MENU = { w = "cima", up = "cima", s = "baixo", down = "baixo", a = "esq", left = "esq", d = "dir", right = "dir",
	enter = "ok", space = "ok", j = "ok", z = "ok", escape = "voltar", back = "voltar", x = "voltar", k = "voltar", p = "voltar", backspace = "voltar", deleteBack = "voltar", q = "esq", e = "dir" }

local function apertar(b) seg[b] = (seg[b] or 0) + 1; bordas[b] = true end
local function soltar(b) seg[b] = math.max(0, (seg[b] or 0) - 1) end

function M.empilharMenu(fn) menus[#menus + 1] = fn; M.limpar() end
function M.desempilharMenu(fn)
	for i = #menus, 1, -1 do if menus[i] == fn then table.remove(menus, i) break end end
	M.limpar()
end
function M.emMenu() return #menus > 0 end

local function onKey(e)
	local k = e.keyName
	if e.phase == "down" then
		if teclas[k] then return true end
		teclas[k] = true
		if #menus > 0 then
			local a = MENU[k]
			if a then menus[#menus](a) end
			return a ~= nil
		end
		local b = MAPA[k]
		if b then apertar(b) return true end
	else
		if not teclas[k] then return false end
		teclas[k] = nil
		local b = MAPA[k]
		if b then soltar(b) return true end
	end
	return false
end
Runtime:addEventListener("key", onKey)

function M.segurando(b) return (seg[b] or 0) > 0 end
function M.pegou(b)
	if bordas[b] then bordas[b] = nil return true end
	return false
end
function M.fimQuadro() bordas = {} end
function M.limpar() bordas = {}; seg = {}; teclas = {}; joy.x, joy.y = 0, 0 end

function M.eixo()
	local x, y = joy.x, joy.y
	if M.segurando("esq") then x = x - 1 end
	if M.segurando("dir") then x = x + 1 end
	if M.segurando("cima") then y = y - 1 end
	if M.segurando("baixo") then y = y + 1 end
	local l = math.sqrt(x * x + y * y)
	if l > 1 then x, y = x / l, y / l end
	if l < 0.18 then return 0, 0 end
	return x, y
end

-- ------------------------------------------------------------- controles de toque
function M.criarToque(pai)
	local g = display.newGroup()
	pai:insert(g)
	M.grupo = g
	local ox, oy, rx, ry = Tela.area()
	local aw, ah = rx - ox, ry - oy
	-- zona do joystick: metade esquerda inferior
	local zona = display.newRect(g, ox, oy + ah * 0.35, aw * 0.42, ah * 0.65)
	zona.anchorX, zona.anchorY = 0, 0
	zona.isVisible = false; zona.isHitTestable = true
	local base = Atlas.imagem(g, "controles", "base")
	local pino = Atlas.imagem(g, "controles", "pino")
	local bx0, by0 = ox + 52, oy + ah - 52
	base.x, base.y, pino.x, pino.y = bx0, by0, bx0, by0
	base.alpha, pino.alpha = 0.55, 0.8
	local R = 22
	zona:addEventListener("touch", function(e)
		if #menus > 0 and e.phase ~= "ended" and e.phase ~= "cancelled" then return false end
		if e.phase == "began" then
			display.getCurrentStage():setFocus(zona, e.id)
			base.x = math.max(ox + 25, math.min(ox + aw * 0.42 - 25, e.x))
			base.y = math.min(ry - 25, e.y)
			joy.ativo = true
		end
		if joy.ativo and (e.phase == "began" or e.phase == "moved") then
			local dx, dy = e.x - base.x, e.y - base.y
			local l = math.sqrt(dx * dx + dy * dy)
			if l > R then dx, dy = dx / l * R, dy / l * R end
			pino.x, pino.y = base.x + dx, base.y + dy
			joy.x, joy.y = dx / R, dy / R
			base.alpha = 0.8
		elseif e.phase == "ended" or e.phase == "cancelled" then
			display.getCurrentStage():setFocus(nil, e.id)
			joy.ativo = false; joy.x, joy.y = 0, 0
			base.x, base.y, pino.x, pino.y = bx0, by0, bx0, by0
			base.alpha = 0.55
		end
		return true
	end)
	-- botões
	local function botao(frame, x, y, b, escala)
		local o = Atlas.imagem(g, "controles", frame)
		o.x, o.y = x, y
		o.xScale, o.yScale = escala or 1, escala or 1
		o.alpha = 0.85
		local alvo = display.newRect(g, x, y, 44, 44)
		alvo.isVisible, alvo.isHitTestable = false, true
		o.alvo = alvo
		alvo:addEventListener("touch", function(e)
			if e.phase == "began" then
				display.getCurrentStage():setFocus(alvo, e.id)
				if #menus > 0 then menus[#menus]("ok") else apertar(b) end
				o.alpha = 1; o.xScale, o.yScale = (escala or 1) * 0.92, (escala or 1) * 0.92
			elseif e.phase == "ended" or e.phase == "cancelled" then
				display.getCurrentStage():setFocus(nil, e.id)
				if #menus == 0 then soltar(b) end
				o.alpha = M.alfa or 0.85; o.xScale, o.yScale = escala or 1, escala or 1
			end
			return true
		end)
		return o
	end
	M.btnGolpe = botao("golpe", rx - 42, ry - 44, "golpe", 1.1)
	M.btnFalar = Atlas.imagem(g, "controles", "falar")
	M.btnFalar.x, M.btnFalar.y = M.btnGolpe.x, M.btnGolpe.y
	M.btnFalar.xScale, M.btnFalar.yScale = 1.1, 1.1
	M.btnFalar.isVisible = false
	M.btnEsquiva = botao("esquiva", rx - 98, ry - 34, "esquiva", 0.85)
	M.btnItem = botao("item", rx - 34, ry - 102, "item", 0.75)
	return g
end

--- opacidade e visibilidade dos controles de toque (Opções)
function M.aparencia(alfa, visivel)
	M.alfa = alfa or 0.85
	if not M.grupo then return end
	M.grupo.isVisible = visivel ~= false
	for _, b in ipairs({ M.btnGolpe, M.btnEsquiva, M.btnItem }) do if b then b.alpha = M.alfa end end
end

--- troca o ícone do botão principal quando há algo para falar/abrir por perto
function M.contexto(falar)
	if not M.btnFalar then return end
	M.btnFalar.isVisible = falar and true or false
	M.btnGolpe.alpha = falar and 0.01 or (M.alfa or 0.85)
end

return M
