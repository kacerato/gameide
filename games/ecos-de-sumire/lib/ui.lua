-- Interface: HUD, caixa de diálogo com retrato, avisos e listas de menu.
local Atlas = require("lib.atlas")
local Input = require("lib.input")
local E = require("lib.estado")
local Itens = require("dados.itens")

local unpack = table.unpack or unpack
local Tela = require("lib.tela")
local M = {}
local W, H = display.contentWidth, display.contentHeight
M.W, M.H = W, H
M.cores = {
	tinta = { 0.247, 0.149, 0.192 }, papel = { 0.96, 0.91, 0.81 }, painel = { 0.13, 0.11, 0.18, 0.94 },
	carmim = { 0.82, 0.25, 0.29 }, ouro = { 0.95, 0.76, 0.31 }, lilas = { 0.61, 0.48, 0.82 }, branco = { 1, 1, 1 }, apagado = { 0.76, 0.73, 0.79 },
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
	local ox, oy, right = Tela.area()
	local placa = display.newRoundedRect(hud.g, ox, oy, 146, 40, 6)
	hud.placa = placa
	placa.anchorX, placa.anchorY = 0, 0
	placa:setFillColor(0.13, 0.11, 0.18, 0.80)
	hud.coracoes = display.newGroup(); hud.g:insert(hud.coracoes)
	hud.coracoes.x, hud.coracoes.y = ox + 10, oy + 10
	-- moedas e fragmentos
	local mo = Atlas.imagem(hud.g, "ui", "moeda"); mo.x, mo.y = ox + 14, oy + 28
	hud.moedas = M.texto(hud.g, "0", ox + 23, oy + 22, 10, C.papel)
	local fr = Atlas.imagem(hud.g, "ui", "fragmento"); fr.x, fr.y = ox + 100, oy + 28
	hud.frags = M.texto(hud.g, "0/3", ox + 110, oy + 22, 10, C.papel)
	hud.fragIcone = fr
	-- item rápido (perto do botão de item)
	hud.itemG = display.newGroup(); hud.g:insert(hud.itemG)
	-- pausa
	local fundoPausa = display.newRoundedRect(hud.g, right - 20, oy + 20, 40, 40, 6)
	fundoPausa:setFillColor(0.13, 0.11, 0.18, 0.80)
	local pb = Atlas.imagem(hud.g, "ui", "pausa")
	pb.x, pb.y = right - 20, oy + 20
	pb.xScale, pb.yScale = 1.3, 1.3
	hud.pausa = display.newRect(hud.g, pb.x, pb.y, 40, 40)
	hud.pausa.isVisible, hud.pausa.isHitTestable = false, true
	hud.pausa:addEventListener("touch", function(e)
		if e.phase == "began" and not Input.emMenu() and hud.aoPausar then hud.aoPausar() end
		return true
	end)
	hud.nomeMapa = M.texto(hud.g, "", W / 2, oy + 42, 13, C.papel, { ax = 0.5 })
	hud.nomeMapa.alpha = 0
	hud.avisoT = M.texto(hud.g, "", W / 2, oy + 68, 11, C.ouro, { ax = 0.5 })
	hud.avisoT.alpha = 0
	for _, label in ipairs({hud.nomeMapa, hud.avisoT}) do
		local fundo = display.newRoundedRect(hud.g, 0, 0, 40, 20, 4)
		fundo:setFillColor(unpack(C.painel))
		fundo.alpha = 0
		label.fundo = fundo
		label:toFront()
	end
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
	if hud.ultimo.moedas ~= G.moedas then
		hud.ultimo.moedas = G.moedas
		hud.moedas.text = tostring(G.moedas)
		M.limitar(hud.moedas, 66)
	end
	-- fragmentos da ilha atual enquanto a missão deles está ativa
	local ilha = M.mundo and M.mundo.mapa and M.mundo.mapa.props.ilha
	local item, missao = "fragmento_carmim", "fragmentos"
	if ilha == "bambu" then item, missao = "fragmento_verde", "verdes" end
	local mostrar = E.missao(missao) == "ativa"
	hud.frags.text = E.qtd(item) .. "/3"
	if hud.ultimo.fragItem ~= item then
		hud.ultimo.fragItem = item
		local x, y = hud.fragIcone.x, hud.fragIcone.y
		display.remove(hud.fragIcone)
		hud.fragIcone = item == "fragmento_carmim" and Atlas.imagem(hud.g, "ui", "fragmento") or Atlas.imagem(hud.g, "itens", item)
		hud.fragIcone.x, hud.fragIcone.y = x, y
	end
	hud.frags.isVisible, hud.fragIcone.isVisible = mostrar, mostrar
	local largura = mostrar and 146 or math.max(13 * (G.hpMax / 2) + 16, math.ceil(hud.moedas.width) + 33)
	if hud.placa.width ~= largura then hud.placa.width = largura end
	local rk = (G.rapido or "") .. ":" .. E.qtd(G.rapido or "")
	if hud.ultimo.rapido ~= rk then
		hud.ultimo.rapido = rk
		for i = hud.itemG.numChildren, 1, -1 do hud.itemG[i]:removeSelf() end
		if G.rapido and E.qtd(G.rapido) > 0 then
			local bx, by = display.screenOriginX + display.actualContentWidth - 30, display.screenOriginY + display.actualContentHeight - 100
			if Input.btnItem then bx, by = Input.btnItem.x, Input.btnItem.y end
			local placa = display.newRoundedRect(hud.itemG, bx - 39, by, 32, 34, 5)
			placa:setFillColor(unpack(C.painel))
			local ic = Atlas.imagem(hud.itemG, "itens", G.rapido)
			ic.x, ic.y = bx - 39, by - 6
			local qtd = M.texto(hud.itemG, "x" .. E.qtd(G.rapido), bx - 39, by + 3, 9, C.papel, { ax = 0.5 })
			M.limitar(qtd, 28)
		end
	end
end

local function mostrarFaixa(o, t, topo, atraso, entrada)
	o.text = t
	M.limitar(o, W - 72)
	local fundo = o.fundo
	fundo.width, fundo.height = o.width + 20, o.height + 8
	for _, v in ipairs({o, fundo}) do
		transition.cancel(v)
		v.x = W / 2
		v.y = topo + (v == fundo and o.height / 2 or 0)
		v.alpha = entrada and 0 or 1
		if entrada then transition.to(v, {alpha=1,time=250}) end
		transition.to(v, {alpha=0,time=500,delay=atraso})
	end
end

function M.nomeMapa(t)
	local o = M.hud and M.hud.nomeMapa
	if not o then return end
	mostrarFaixa(o, t, select(2, Tela.area()) + 46, 2000, true)
end

function M.aviso(t)
	local o = M.hud and M.hud.avisoT
	if not o then return end
	mostrarFaixa(o, t, select(2, Tela.area()) + 74, 1600, false)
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

-- Mede no próprio motor, inclusive quando o sistema substitui a fonte.
function M.limitar(o, largura)
	if o.width <= largura then return end
	local texto = o.text
	while o.width > largura and #texto > 0 do
		texto = texto:gsub("[^\128-\191][\128-\191]*$", "")
		o.text = texto .. "…"
	end
end

local function paginar(pai, linhas, largura, altura)
	local paginas = {}
	local prova = M.texto(pai, "", 0, 0, 11, C.papel, {fonte = M.fonteN})
	local function adicionar(l, t)
		paginas[#paginas + 1] = { q = l.q, h = l.h, t = t }
	end
	for _, l in ipairs(linhas) do
		local max = l.q and largura - 90 or largura - 34
		local pagina, linha = "", ""
		local function novaLinha()
			local tentativa = pagina == "" and linha or pagina .. "\n" .. linha
			prova.text = tentativa
			if prova.height > altura and pagina ~= "" then
				adicionar(l, pagina)
				pagina = linha
			else pagina = tentativa end
			linha = ""
		end
		for paragrafo in (l.t .. "\n"):gmatch("(.-)\n") do
			for palavra in paragrafo:gmatch("%S+") do
				prova.text = linha == "" and palavra or linha .. " " .. palavra
				if prova.width > max and linha ~= "" then novaLinha() end
				if linha ~= "" then linha = linha .. " " end
				prova.text = palavra
				if prova.width <= max then
					linha = linha .. palavra
				else
					for ch in palavra:gmatch("[^\128-\191][\128-\191]*") do
						prova.text = linha .. ch
						if prova.width > max and linha ~= "" then novaLinha() end
						linha = linha .. ch
					end
				end
			end
			novaLinha()
		end
		adicionar(l, pagina)
	end
	display.remove(prova)
	return paginas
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
	local left, _, right, bottom = Tela.area()
	local bw, bh = math.min(504, right - left - 24), 92
	local bx, by = math.floor((left + right - bw) / 2), bottom - bh - 4
	local paginas = paginar(g, dados.linhas, bw, bh - 36)
	-- véu leve para indicar o modo de conversa
	local veu = display.newRect(g, W / 2, H / 2, Tela.tamanho())
	veu:setFillColor(0, 0, 0, 0.18); veu.isHitTestable = true
	M.painel(g, bx, by, bw, bh)
	local moldura = display.newRect(g, bx + 8, by + 8, 52, 52); moldura.anchorX, moldura.anchorY = 0, 0
	moldura:setFillColor(unpack(C.papel))
	local retrato = nil
	local nome = M.texto(g, "", bx + 68, by + 6, 10, C.ouro)
	local txt = M.texto(g, "", bx + 68, by + 24, 11, C.papel, { fonte = M.fonteN })
	local seta = Atlas.imagem(g, "ui", "seta"); seta.x, seta.y = bx + bw - 10, by + bh - 9; seta.rotation = 90
	local i, completo, alvo, mostrados = 0, false, "", 0
	local fechado = false
	local function mostrar()
		local l = paginas[i]
		if retrato then retrato:removeSelf(); retrato = nil end
		-- linha sem personagem (placas, avisos): sem retrato, texto ocupa a caixa toda
		moldura.isVisible = l.q ~= nil
		if l.q then
			retrato = Atlas.imagem(g, "retratos", l.q .. "_" .. (l.h or "neutro"))
			retrato.x, retrato.y = bx + 34, by + 34
			nome.text = nomeDe(l.q)
			M.limitar(nome, bw - 88)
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
		if i > #paginas then fechar() else mostrar() end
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
	local alt = math.max(Tela.alvo, opts.altura or 0)
	local sel = math.min(#opcoes, opts.inicial or 1)
	-- A saída de uma lista longa permanece visível em todas as páginas.
	if opts.saida and #opcoes > 1 then
		local sair = opcoes[#opcoes]
		opcoes = {unpack(opcoes, 1, #opcoes-1)}
		sel = math.min(sel, #opcoes)
		M.lista(g, opts.saida[1], opts.saida[2], opts.saida[3], {sair}, {semCursor=true})
	end
	local porPagina = opts.paginar or #opcoes
	local paginas = math.ceil(#opcoes / porPagina)
	local linhas, indicador = {}, nil
	local cursor = Atlas.imagem(g, "ui", "cursor")
	cursor.isVisible = not opts.semCursor
	local function desenhar()
		local pag = math.ceil(sel / porPagina)
		if indicador then indicador.text = pag .. " / " .. paginas end
		for idx, l in ipairs(linhas) do
			l.g.isVisible = math.ceil(idx / porPagina) == pag
			l.fundo.alpha = opts.semCursor and 0.19 or idx == sel and 0.34 or (idx % 2 == 0 and 0.08 or 0.02)
			l.t:setFillColor(unpack(opcoes[idx].desativado and C.apagado or (idx == sel and C.ouro or C.papel)))
		end
		cursor.x, cursor.y = linhas[sel].x + 8, linhas[sel].y
		if opts.aoMudar then opts.aoMudar(sel, opcoes[sel]) end
	end
	local function ativar(op, menos)
		if op.desativado then return end
		if menos and op.menos then op.menos() elseif op.acao then op.acao(op) end
	end
	for idx, op in ipairs(opcoes) do
		local row = display.newGroup(); g:insert(row)
		local xx, yy = x, y + ((idx - 1) % porPagina) * alt + alt / 2
		if opts.segunda and idx >= opts.segunda then
			xx, yy = x + w + 12, y + (idx - 1) * alt + alt / 2 - alt * (#opcoes - opts.segunda + 1)
		end
		local fundo = display.newRect(row, xx + w / 2, yy, w, alt)
		fundo:setFillColor(unpack(C.lilas))
		local tx, fim = xx + 18, xx + w - 8
		if op.icone then local ic = Atlas.imagem(row, "itens", op.icone); ic.x, ic.y = xx + 26, yy; tx = xx + 40 end
		if op.direita then
			local preco = M.texto(row, op.direita, fim, yy, 10, C.ouro, {ax=1, ay=0.5})
			fim = fim - preco.width - 8
		elseif op.menos then
			M.texto(row, "−", xx + w - 54, yy, 16, C.ouro, {ax=0.5,ay=0.5})
			M.texto(row, "+", xx + w - 18, yy, 16, C.ouro, {ax=0.5,ay=0.5})
			fim = fim - 72
		end
		local t = M.texto(row, op.rotulo, tx, yy, opts.tam or 11, C.papel, {ay=0.5})
		M.limitar(t, fim - tx)
		if opts.semCursor then t.anchorX, t.x = 0.5, xx + w/2 end
		linhas[idx] = {g=row, fundo=fundo, t=t, x=xx, y=yy}
		fundo:addEventListener("touch", function(e)
			if e.phase == "began" then
				sel = idx; desenhar()
				ativar(op, e.x >= xx + w - 72 and e.x < xx + w - 36)
			end
			return true
		end)
	end
	if paginas > 1 then
		local yy = y + porPagina * alt + alt / 2
		indicador = M.texto(g, "", x+w/2, yy, 10, C.papel, {ax=0.5,ay=0.5})
		for _, d in ipairs({-1, 1}) do
			local xx = x + (d < 0 and 26 or w - 26)
			local seta = display.newRect(g, xx, yy, 52, alt)
			seta:setFillColor(unpack(C.lilas)); seta.alpha = 0.24
			M.texto(g, d < 0 and "<" or ">", xx, yy, 14, C.ouro, {ax=0.5,ay=0.5})
			seta:addEventListener("touch", function(e)
				if e.phase == "began" then
					sel = ((math.ceil(sel / porPagina) - 1 + d) % paginas) * porPagina + 1
					desenhar()
				end
				return true
			end)
		end
	end
	g.selecionado = function() return sel end
	g.acao = function(a)
		if a == "cima" then sel = (sel - 2) % #opcoes + 1; desenhar()
		elseif a == "baixo" then sel = sel % #opcoes + 1; desenhar()
		elseif a == "ok" then ativar(opcoes[sel])
		elseif a == "voltar" and opts.voltar then opts.voltar() end
	end
	desenhar()
	return g
end

function M.icone(id) return Itens[id] and Itens[id].icone or id end

return M
