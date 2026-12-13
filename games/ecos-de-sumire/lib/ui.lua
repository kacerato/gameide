-- Interface: HUD, caixa de diálogo com retrato, avisos e listas de menu.
local Atlas = require("lib.atlas")
local Input = require("lib.input")
local E = require("lib.estado")
local Itens = require("dados.itens")

local unpack = table.unpack or unpack
local M = {}
local W, H = display.contentWidth, display.contentHeight
M.W, M.H = W, H
M.cores = {
	tinta = { 0.247, 0.149, 0.192 }, papel = { 0.96, 0.91, 0.81 }, painel = { 0.13, 0.11, 0.18, 0.94 },
	carmim = { 0.82, 0.25, 0.29 }, ouro = { 0.95, 0.76, 0.31 }, lilas = { 0.61, 0.48, 0.82 }, branco = { 1, 1, 1 }, apagado = { 0.62, 0.58, 0.68 },
}
local C = M.cores
M.fonte = native.systemFontBold
M.fonteN = native.systemFont

function M.texto(pai, t, x, y, tam, cor, opts)
	opts = opts or {}
	local o = display.newText({ parent = pai, text = t, x = x, y = y, font = opts.fonte or M.fonte, fontSize = tam or 10, width = opts.largura, align = opts.alinhar or "left" })
	o.anchorX, o.anchorY = opts.ax or 0, opts.ay or 0
	o:setFillColor(unpack(cor or C.branco))
	return o
end

function M.painel(pai, x, y, w, h, cor)
	local r = display.newRoundedRect(pai, x, y, w, h, 4)
	r.anchorX, r.anchorY = 0, 0
	r:setFillColor(unpack(cor or C.painel))
	r.strokeWidth = 1
	r:setStrokeColor(unpack(C.lilas))
	return r
end

-- ------------------------------------------------------------- HUD
function M.criarHUD(pai)
	local hud = { g = display.newGroup() }
	pai:insert(hud.g)
	local ox, oy = display.screenOriginX, display.screenOriginY
	local aw = display.actualContentWidth
	hud.coracoes = display.newGroup(); hud.g:insert(hud.coracoes)
	hud.coracoes.x, hud.coracoes.y = ox + 10, oy + 10
	-- moedas e fragmentos
	local mo = Atlas.imagem(hud.g, "ui", "moeda"); mo.x, mo.y = ox + 14, oy + 28
	hud.moedas = M.texto(hud.g, "0", ox + 23, oy + 22, 10, C.papel)
	local fr = Atlas.imagem(hud.g, "ui", "fragmento"); fr.x, fr.y = ox + 62, oy + 28
	hud.frags = M.texto(hud.g, "0/3", ox + 72, oy + 22, 10, C.papel)
	hud.fragIcone = fr
	-- item rápido (perto do botão de item)
	hud.itemG = display.newGroup(); hud.g:insert(hud.itemG)
	-- pausa
	local pb = Atlas.imagem(hud.g, "ui", "pausa")
	pb.x, pb.y = ox + aw - 16, oy + 16
	pb.xScale, pb.yScale = 1.3, 1.3
	pb:addEventListener("touch", function(e)
		if e.phase == "began" and not Input.emMenu() and hud.aoPausar then hud.aoPausar() end
		return true
	end)
	hud.nomeMapa = M.texto(hud.g, "", W / 2, oy + 30, 13, C.papel, { ax = 0.5 })
	hud.nomeMapa.alpha = 0
	hud.avisoT = M.texto(hud.g, "", W / 2, oy + 54, 10, C.ouro, { ax = 0.5 })
	hud.avisoT.alpha = 0
	hud.ultimo = {}
	M.hud = hud
	return hud
end

function M.atualizarHUD()
	local hud = M.hud
	if not hud then return end
	local G = E.G
	local chave = G.hp .. "/" .. G.hpMax
	if hud.ultimo.hp ~= chave then
		hud.ultimo.hp = chave
		for i = hud.coracoes.numChildren, 1, -1 do hud.coracoes[i]:removeSelf() end
		for i = 1, G.hpMax / 2 do
			local v = G.hp - (i - 1) * 2
			local f = v >= 2 and "coracao_cheio" or v == 1 and "coracao_meio" or "coracao_vazio"
			local c = Atlas.imagem(hud.coracoes, "ui", f)
			c.x, c.y = (i - 1) * 13 + 4, 4
		end
	end
	hud.moedas.text = tostring(G.moedas)
	-- fragmentos da ilha atual enquanto a missão deles está ativa
	local ilha = M.mundo and M.mundo.mapa and M.mundo.mapa.props.ilha
	local item, missao = "fragmento_carmim", "fragmentos"
	if ilha == "bambu" then item, missao = "fragmento_verde", "verdes" end
	local mostrar = E.missao(missao) == "ativa"
	hud.frags.isVisible, hud.fragIcone.isVisible = mostrar, mostrar
	hud.frags.text = E.qtd(item) .. "/3"
	if hud.ultimo.fragItem ~= item then
		hud.ultimo.fragItem = item
		local x, y = hud.fragIcone.x, hud.fragIcone.y
		display.remove(hud.fragIcone)
		hud.fragIcone = item == "fragmento_carmim" and Atlas.imagem(hud.g, "ui", "fragmento") or Atlas.imagem(hud.g, "itens", item)
		hud.fragIcone.x, hud.fragIcone.y = x, y
	end
	local rk = (G.rapido or "") .. ":" .. E.qtd(G.rapido or "")
	if hud.ultimo.rapido ~= rk then
		hud.ultimo.rapido = rk
		for i = hud.itemG.numChildren, 1, -1 do hud.itemG[i]:removeSelf() end
		if G.rapido and E.qtd(G.rapido) > 0 then
			local bx, by = display.screenOriginX + display.actualContentWidth - 30, display.screenOriginY + display.actualContentHeight - 100
			if Input.btnItem then bx, by = Input.btnItem.x, Input.btnItem.y end
			local ic = Atlas.imagem(hud.itemG, "itens", G.rapido)
			ic.x, ic.y = bx - 26, by - 2
			M.texto(hud.itemG, "x" .. E.qtd(G.rapido), bx - 26, by + 6, 8, C.papel, { ax = 0.5 })
		end
	end
end

function M.nomeMapa(t)
	local o = M.hud and M.hud.nomeMapa
	if not o then return end
	o.text = t
	transition.cancel(o)
	o.alpha = 0
	transition.to(o, { alpha = 1, time = 300 })
	transition.to(o, { alpha = 0, time = 600, delay = 2000 })
end

function M.aviso(t)
	local o = M.hud and M.hud.avisoT
	if not o then return end
	o.text = t
	transition.cancel(o)
	o.alpha = 1
	o.y = display.screenOriginY + 58
	transition.to(o, { alpha = 0, y = o.y - 8, time = 500, delay = 1600 })
end

-- ------------------------------------------------------------- diálogo
local Dialogos = require("dados.dialogos")
local elenco = nil
local function nomeDe(id)
	if not elenco then
		elenco = {}
		local lista = Atlas.lerJson(Atlas.arquivo("elenco")) or {}
		for _, c in ipairs(lista) do elenco[c.id] = c.nome end
	end
	return elenco[id] or id
end

--- abre um diálogo; chama aoFim(dados) quando a última linha fecha
function M.dialogo(pai, id, aoFim)
	local dados
	if type(id) == "table" then dados = id else
		local fn = Dialogos[id]
		if not fn then if aoFim then aoFim() end return end
		dados = fn(E)
	end
	local g = display.newGroup(); pai:insert(g)
	local bx, by, bw, bh = 40, H - 84, W - 80, 74
	-- véu leve para indicar o modo de conversa
	local veu = display.newRect(g, W / 2, H / 2, display.actualContentWidth, display.actualContentHeight)
	veu:setFillColor(0, 0, 0, 0.18); veu.isHitTestable = true
	M.painel(g, bx, by, bw, bh)
	local moldura = display.newRect(g, bx + 8, by + 8, 52, 52); moldura.anchorX, moldura.anchorY = 0, 0
	moldura:setFillColor(unpack(C.papel))
	local retrato = nil
	local nome = M.texto(g, "", bx + 68, by + 6, 10, C.ouro)
	local txt = M.texto(g, "", bx + 68, by + 20, 9.5, C.papel, { largura = bw - 80, fonte = M.fonteN })
	local seta = Atlas.imagem(g, "ui", "seta"); seta.x, seta.y = bx + bw - 10, by + bh - 9; seta.rotation = 90
	local i, completo, alvo, mostrados, acc = 0, false, "", 0, 0
	local fechado = false
	local function mostrar()
		local l = dados.linhas[i]
		if retrato then retrato:removeSelf(); retrato = nil end
		-- linha sem personagem (placas, avisos): sem retrato, texto ocupa a caixa toda
		moldura.isVisible = l.q ~= nil
		if l.q then
			retrato = Atlas.imagem(g, "retratos", l.q .. "_" .. (l.h or "neutro"))
			retrato.x, retrato.y = bx + 34, by + 34
			nome.text = nomeDe(l.q)
			nome.x, txt.x = bx + 68, bx + 68
		else
			nome.text = ""
			nome.x, txt.x = bx + 12, bx + 12
		end
		alvo, mostrados, completo = l.t, 0, false
		txt.text = ""
	end
	local loop
	local function fechar()
		if fechado then return end
		fechado = true
		Runtime:removeEventListener("enterFrame", loop)
		Input.desempilharMenu(M._dlg)
		g:removeSelf()
		if M.mundo then M.mundo.esperaInteracao = system.getTimer() + 350 end
		if dados.fim then dados.fim(M.mundo) end
		if aoFim then aoFim(dados) end
	end
	local function avancar()
		if not completo then
			mostrados = #alvo; txt.text = alvo; completo = true
			return
		end
		i = i + 1
		if i > #dados.linhas then fechar() else mostrar() end
	end
	loop = function()
		seta.isVisible = completo and (math.floor(system.getTimer() / 300) % 2 == 0)
		if completo then return end
		mostrados = mostrados + 1.4
		local n = math.floor(mostrados)
		-- não cortar caracteres UTF-8 ao meio
		while n < #alvo do
			local b = alvo:byte(n + 1)
			if b and b >= 0x80 and b < 0xC0 then n = n + 1 else break end
		end
		if n >= #alvo then n = #alvo; completo = true end
		txt.text = alvo:sub(1, n)
	end
	Runtime:addEventListener("enterFrame", loop)
	M._dlg = function(a) if a == "ok" or a == "voltar" then avancar() end end
	Input.empilharMenu(M._dlg)
	veu:addEventListener("touch", function(e) if e.phase == "began" then avancar() end return true end)
	i = 1
	mostrar()
	return g
end

-- ------------------------------------------------------------- lista de menu genérica
--- opcoes: { {rotulo=, acao=fn, desativado=bool, icone=frame, direita=texto}, ... }
function M.lista(pai, x, y, w, opcoes, opts)
	opts = opts or {}
	local g = display.newGroup(); pai:insert(g)
	local alt = opts.altura or 18
	local sel = opts.inicial or 1
	local linhas = {}
	local cursor = Atlas.imagem(g, "ui", "cursor")
	local function desenhar()
		for idx, l in ipairs(linhas) do
			l.fundo.alpha = (idx == sel) and 0.35 or 0
			l.t:setFillColor(unpack(opcoes[idx].desativado and C.apagado or (idx == sel and C.ouro or C.papel)))
		end
		if linhas[sel] then cursor.x, cursor.y = x + 7, linhas[sel].y end
		if opts.aoMudar then opts.aoMudar(sel, opcoes[sel]) end
	end
	for idx, op in ipairs(opcoes) do
		local yy = y + (idx - 1) * alt + alt / 2
		local fundo = display.newRect(g, x + w / 2, yy, w, alt - 2); fundo:setFillColor(unpack(C.lilas)); fundo.alpha = 0
		fundo.isHitTestable = true
		local tx = x + 16
		if op.icone then local ic = Atlas.imagem(g, "itens", op.icone); ic.x, ic.y = x + 24, yy; tx = x + 36 end
		local t = M.texto(g, op.rotulo, tx, yy, opts.tam or 10, C.papel, { ay = 0.5 })
		if op.direita then M.texto(g, op.direita, x + w - 6, yy, opts.tam or 10, C.ouro, { ax = 1, ay = 0.5 }) end
		linhas[idx] = { fundo = fundo, t = t, y = yy }
		fundo:addEventListener("touch", function(e)
			if e.phase == "began" then
				sel = idx; desenhar()
				if not op.desativado and op.acao then op.acao(op) end
			end
			return true
		end)
	end
	g.selecionado = function() return sel end
	g.acao = function(a)
		if a == "cima" then sel = (sel - 2) % #opcoes + 1; desenhar()
		elseif a == "baixo" then sel = sel % #opcoes + 1; desenhar()
		elseif a == "ok" then local op = opcoes[sel]; if op and not op.desativado and op.acao then op.acao(op) end
		elseif a == "voltar" and opts.voltar then opts.voltar()
		end
	end
	desenhar()
	return g
end

function M.icone(id) return Itens[id] and Itens[id].icone or id end

return M
