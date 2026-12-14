-- Peças de interface em pixel art: painéis, botões, ícones, barras, avisos.
-- Botões têm alvo mínimo de 36×36 unidades (≈ 170 px físicos num celular 2772×1280) e navegam pelo teclado.
local Fonte = require("lib.fonte")
local Som = require("lib.som")
local Tela = require("lib.tela")
local Teclado = require("lib.teclado")

local M = {}

local function hex(h)
	h = h:gsub("#", "")
	return { tonumber(h:sub(1, 2), 16) / 255, tonumber(h:sub(3, 4), 16) / 255, tonumber(h:sub(5, 6), 16) / 255 }
end
M.hex = hex
M.cores = {
	tinta = hex("2b1d34"), creme = hex("fff1c1"), papel = hex("fff8e6"), coral = hex("ef6f5c"), vermelho = hex("c8443f"),
	ouro = hex("ffc857"), celeste = hex("6fa8dc"), azul = hex("3d5a8a"), verde = hex("6cbf6a"), ameixa = hex("4a2d4f"),
	branco = hex("fffcf5"), cinza = hex("8b8aa0"), marrom = hex("8a5a3c"), lavanda = hex("9a7fc4"),
}
local C = M.cores

local ESTILOS = {
	papel = { fundo = hex("fff1c1"), luz = hex("fffbea"), sombra = hex("e9cf98"), borda = C.tinta, texto = C.tinta },
	noite = { fundo = hex("33233f"), luz = hex("47325a"), sombra = hex("251a2f"), borda = hex("140c1a"), texto = C.creme },
	coral = { fundo = hex("ef6f5c"), luz = hex("ff9a7f"), sombra = hex("c24f45"), borda = C.tinta, texto = C.branco },
	ceu = { fundo = hex("5fa8e0"), luz = hex("8fc8f2"), sombra = hex("3f7fb8"), borda = C.tinta, texto = C.branco },
	verde = { fundo = hex("6cbf6a"), luz = hex("95d98a"), sombra = hex("4a9452"), borda = C.tinta, texto = C.branco },
	ouro = { fundo = hex("ffc857"), luz = hex("ffe08f"), sombra = hex("d99a3a"), borda = C.tinta, texto = C.tinta },
	creme = { fundo = hex("fff8e6"), luz = hex("ffffff"), sombra = hex("e8d6b0"), borda = C.tinta, texto = C.tinta },
	apagado = { fundo = hex("b9adb8"), luz = hex("cdc3cc"), sombra = hex("9a8e9a"), borda = hex("5b4d5f"), texto = hex("5b4d5f") },
}
M.estilos = ESTILOS

local function retangulo(g, x, y, w, h, cor, a)
	local r = display.newRect(g, x, y, w, h)
	r.anchorX, r.anchorY = 0, 0
	r:setFillColor(cor[1], cor[2], cor[3], a or 1)
	return r
end

--- painel com cantos recortados, luz em cima e sombra embaixo (centro em x, y)
function M.painel(pai, x, y, w, h, estilo, opaco)
	local E = ESTILOS[estilo or "papel"] or estilo
	local g = display.newGroup()
	if pai then pai:insert(g) end
	w, h = math.floor(w), math.floor(h)
	local x0, y0 = -math.floor(w / 2), -math.floor(h / 2)
	retangulo(g, x0 + 1, y0 + 2, w, h, C.tinta, opaco == false and 0 or 0.35) -- sombra projetada
	retangulo(g, x0 + 2, y0, w - 4, h, E.borda)
	retangulo(g, x0, y0 + 2, w, h - 4, E.borda)
	retangulo(g, x0 + 1, y0 + 1, w - 2, h - 2, E.borda)
	retangulo(g, x0 + 2, y0 + 1, w - 4, h - 2, E.fundo)
	retangulo(g, x0 + 1, y0 + 2, w - 2, h - 4, E.fundo)
	retangulo(g, x0 + 2, y0 + 1, w - 4, 2, E.luz)
	retangulo(g, x0 + 2, y0 + h - 3, w - 4, 2, E.sombra)
	g.x, g.y = math.floor(x), math.floor(y)
	g.w, g.h = w, h
	g.estilo = E
	return g
end

--- ícone 14×13 da folha de UI (assets/ui.atlas.json)
local folhaUI
local function ui()
	if folhaUI then return folhaUI end
	local json = require("json")
	local f = io.open(system.pathForFile("assets/ui.atlas.json", system.ResourceDirectory), "r")
	local atlas = json.decode(f:read("*a")); f:close()
	local frames, idx = {}, {}
	for i, fr in ipairs(atlas.frames) do frames[i] = { x = fr.x, y = fr.y, width = fr.w, height = fr.h }; idx[fr.name] = i end
	folhaUI = { sheet = graphics.newImageSheet(atlas.image, { frames = frames }), idx = idx }
	return folhaUI
end
function M.icone(pai, nome, x, y, escala)
	local f = ui()
	local img = display.newImage(pai, f.sheet, f.idx[nome] or f.idx.fechar)
	img.x, img.y = math.floor(x), math.floor(y)
	img.xScale, img.yScale = escala or 1, escala or 1
	return img
end

-- ------------------------------------------------------------- botões e navegação
local menuAtivo = nil

--- botão; op = { x, y, w, h, texto, icone, estilo, aoTocar, escala, desativado, som, rotulo }
function M.botao(pai, op)
	local w, h = math.max(36, op.w or 100), math.max(36, op.h or 36)
	local g = display.newGroup()
	if pai then pai:insert(g) end
	g.x, g.y = math.floor(op.x), math.floor(op.y)
	g.op = op
	local corpo = display.newGroup(); g:insert(corpo)
	g.corpo = corpo
	local function desenhar()
		for i = corpo.numChildren, 1, -1 do corpo[i]:removeSelf() end
		local est = g.desativado and "apagado" or (op.estilo or "papel")
		local p = M.painel(corpo, 0, 0, w, h, est)
		local cor = ESTILOS[est].texto
		local esc = op.escala or 1
		local temTexto = op.texto and op.texto ~= ""
		if op.icone then
			local ix = temTexto and (-math.floor(w / 2) + 14 + (op.iconeEscala or 1) * 4) or 0
			M.icone(corpo, op.icone, ix, 0, op.iconeEscala or 1)
		end
		if temTexto then
			local tx = op.icone and 10 or 0
			g.rotulo = Fonte.texto(corpo, op.texto, tx, 0, { escala = esc, alinhar = "centro", ancoraY = 0.5, contorno = false, cor = cor })
		end
		return p
	end
	g.desativado = op.desativado
	desenhar()
	-- alvo de toque (cobre o botão todo, inclusive a borda)
	local alvo = display.newRect(g, 0, 0, w, h)
	alvo.isVisible = false
	alvo.isHitTestable = true
	g.alvo = alvo
	local foco = display.newGroup(); g:insert(foco)
	local fr = display.newRect(foco, 0, 0, w + 6, h + 6)
	fr:setFillColor(0, 0, 0, 0); fr.strokeWidth = 2; fr:setStrokeColor(C.ouro[1], C.ouro[2], C.ouro[3])
	foco.isVisible = false
	g.foco = foco
	g.desativado = op.desativado

	function g:acionar()
		if self.desativado then Som.tocar("erro") return end
		Som.tocar(op.som or "menu")
		if op.aoTocar then op.aoTocar(self) end
	end
	function g:definirDesativado(v)
		if self.desativado == v then return end
		self.desativado = v
		desenhar()
	end
	function g:redesenhar() desenhar() end
	local pressionado = false
	alvo:addEventListener("touch", function(e)
		if e.phase == "began" then
			display.getCurrentStage():setFocus(alvo, e.id)
			pressionado = true
			corpo.y = 1
		elseif e.phase == "moved" then
			local b = alvo.contentBounds
			local dentro = e.x >= b.xMin and e.x <= b.xMax and e.y >= b.yMin and e.y <= b.yMax
			corpo.y = dentro and 1 or 0
		elseif e.phase == "ended" or e.phase == "cancelled" then
			display.getCurrentStage():setFocus(nil, e.id)
			corpo.y = 0
			if pressionado and e.phase == "ended" then
				local b = alvo.contentBounds
				if e.x >= b.xMin and e.x <= b.xMax and e.y >= b.yMin and e.y <= b.yMax then g:acionar() end
			end
			pressionado = false
		end
		return true
	end)
	if menuAtivo and op.navegavel ~= false then menuAtivo:add(g) end
	return g
end

--- menu navegável pelo teclado; os botões criados enquanto o menu está "aberto" entram nele
function M.menu(voltar)
	local m = { itens = {}, i = 0, voltar = voltar }
	function m:add(b) self.itens[#self.itens + 1] = b end
	function m:mostrar(i)
		for k, b in ipairs(self.itens) do if b.foco then b.foco.isVisible = (k == i) end end
		self.i = i
	end
	function m:fechar() if menuAtivo == self then menuAtivo = nil end end
	m.tratador = Teclado.empilhar(function(e)
		if e.fase ~= "down" then return false end
		local n = #m.itens
		if e.nome == "voltar" then if m.voltar then m.voltar(); return true end return false end
		if n == 0 then return false end
		if e.nome == "cima" or e.nome == "esquerda" then
			local i = m.i
			repeat i = (i - 2) % n + 1 until not m.itens[i].desativado or i == m.i
			m:mostrar(i) Som.tocar("menu", 0.5) return true
		elseif e.nome == "baixo" or e.nome == "direita" or e.tecla == "tab" then
			local i = m.i
			repeat i = i % n + 1 until not m.itens[i].desativado or i == m.i
			m:mostrar(i) Som.tocar("menu", 0.5) return true
		elseif e.nome == "ok" or e.nome == "espaco" then
			local b = m.itens[m.i]
			if b and b.parent then b:acionar() return true end
			if n > 0 then m:mostrar(1) return true end
		end
		return false
	end)
	function m:destruir()
		Teclado.remover(self.tratador)
		if menuAtivo == self then menuAtivo = nil end
	end
	menuAtivo = m
	return m
end
function M.fecharMenu() menuAtivo = nil end

--- barra de progresso: g:valor(0..1)
function M.barra(pai, x, y, w, h, cor, fundo)
	local g = display.newGroup()
	if pai then pai:insert(g) end
	g.x, g.y = math.floor(x), math.floor(y)
	retangulo(g, -1, -1, w + 2, h + 2, C.tinta)
	retangulo(g, 0, 0, w, h, fundo or hex("4a3a55"))
	local enche = retangulo(g, 0, 0, w, h, cor or C.ouro)
	local brilho = retangulo(g, 0, 0, w, 1, { 1, 1, 1 }, 0.35)
	function g:valor(v)
		v = math.max(0, math.min(1, v))
		local px = math.max(0, math.floor(w * v + 0.5))
		enche.width = math.max(0.001, px); brilho.width = math.max(0.001, px)
		enche.isVisible = px > 0; brilho.isVisible = px > 0
	end
	function g:cor(c) enche:setFillColor(c[1], c[2], c[3]) end
	g:valor(1)
	return g
end

--- véu escuro cobrindo a tela visível inteira
function M.veu(pai, alfa)
	local l, t, r, b = Tela.tudo()
	local v = display.newRect(pai, (l + r) / 2, (t + b) / 2, r - l + 4, b - t + 4)
	v:setFillColor(C.tinta[1], C.tinta[2], C.tinta[3], alfa or 0.6)
	v:addEventListener("touch", function() return true end)
	v:addEventListener("tap", function() return true end)
	return v
end

--- aviso que desce do topo (conquistas, compras)
local fila, mostrando = {}, false
local function proximo()
	if #fila == 0 then mostrando = false return end
	mostrando = true
	local item = table.remove(fila, 1)
	local _, T = Tela.area()
	local g = display.newGroup()
	local largura = Fonte.medir(item.texto) + 44
	local p = M.painel(g, 0, 0, largura, 30, "noite")
	M.icone(g, item.icone or "trofeu", -largura / 2 + 16, 0)
	Fonte.texto(g, item.texto, 9, 0, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	g.x, g.y = 240, T - 40
	transition.to(g, { y = T + 18, time = 260, transition = easing.outBack })
	transition.to(g, { y = T - 40, delay = 2300, time = 240, onComplete = function() g:removeSelf(); proximo() end })
	Som.tocar(item.som or "conquista")
end
function M.aviso(texto, icone, som)
	fila[#fila + 1] = { texto = texto, icone = icone, som = som }
	if not mostrando then proximo() end
end

return M
