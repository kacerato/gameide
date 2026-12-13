-- Pausa (overlay Composer): continuar, mochila, missões, controles e voltar ao título.
local composer = require("composer")
local UI = require("lib.ui")
local Input = require("lib.input")
local E = require("lib.estado")
local Itens = require("dados.itens")
local Missoes = require("dados.missoes")
local Som = require("lib.som")

local scene = composer.newScene()
local acaoAtual
local conteudo

local function limpar() if conteudo then display.remove(conteudo); conteudo = nil end end

local function fechar()
	composer.hideOverlay("fade", 120)
end

local menuPrincipal

local function tela(titulo)
	limpar()
	conteudo = display.newGroup(); scene.view:insert(conteudo)
	local W, H = UI.W, UI.H
	UI.painel(conteudo, 30, 16, W - 60, H - 32)
	UI.texto(conteudo, titulo, 42, 24, 13, UI.cores.ouro)
	return conteudo
end

local function mochila()
	local g = tela("Mochila")
	local desc = UI.texto(g, "", 250, 64, 9, UI.cores.papel, { largura = 190, fonte = UI.fonteN })
	local nome = UI.texto(g, "", 250, 46, 10, UI.cores.ouro, { largura = 190 })
	local ops = {}
	for _, id in ipairs(Itens._ordem) do
		local n = E.qtd(id)
		if n > 0 then
			local it = Itens[id]
			ops[#ops + 1] = { rotulo = it.nome .. ((E.G.rapido == id) and "  *" or ""), icone = it.icone, direita = "x" .. n, id = id,
				acao = function(op) if Itens[op.id].usavel then E.G.rapido = op.id; Som.tocar("menu"); mochila() end end }
		end
	end
	ops[#ops + 1] = { rotulo = "Voltar", acao = function() menuPrincipal() end }
	local visiveis = 10
	local lista = UI.lista(g, 40, 44, 200, ops, { altura = 18, tam = 9, voltar = function() menuPrincipal() end,
		aoMudar = function(i, op)
			if op.id then local it = Itens[op.id]; nome.text = it.nome; desc.text = it.desc .. (it.usavel and "\n\nConfirmar: usar no botão de item." or "")
			else nome.text = ""; desc.text = "" end
			-- rolagem simples
			local alvo = 0
			if i > visiveis then alvo = -(i - visiveis) * 18 end
			if g.lista then g.lista.y = alvo end
		end })
	g.lista = lista
	-- máscara simples: esconde linhas fora da caixa
	local orig = lista.acao
	lista.acao = function(a) orig(a) end
	acaoAtual = function(a) lista.acao(a) end
	UI.texto(g, "Moedas: " .. E.G.moedas .. "    Corações: " .. math.floor(E.G.hpMax / 2), 250, UI.H - 40, 9, UI.cores.papel)
end

local function missoes()
	local g = tela("Missões")
	local y = 48
	for _, m in ipairs(Missoes) do
		local st = E.missao(m.id)
		if st then
			UI.texto(g, (st == "concluida" and "[feito] " or "") .. m.titulo, 46, y, 10, st == "concluida" and UI.cores.apagado or UI.cores.ouro)
			UI.texto(g, m.desc(E), 56, y + 13, 9, st == "concluida" and UI.cores.apagado or UI.cores.papel, { largura = UI.W - 130, fonte = UI.fonteN })
			y = y + 36
		end
	end
	local lista = UI.lista(g, 40, UI.H - 46, 120, { { rotulo = "Voltar", acao = function() menuPrincipal() end } }, { voltar = function() menuPrincipal() end })
	acaoAtual = function(a) lista.acao(a) end
end

local function controles()
	local g = tela("Controles")
	local txt = "Teclado\n  Mover: setas ou WASD\n  Golpe / falar / abrir: J, Z, espaço ou Enter\n  Esquiva: K, X ou Shift\n  Item rápido: L ou C    Trocar item: Q ou Tab\n  Pausa: Esc ou P\n\nToque\n  Joystick: arraste no lado esquerdo da tela\n  Botões à direita: golpe (vira balão perto de alguém), esquiva e item\n\nDica: esquivar no instante do golpe inimigo atravessa o ataque."
	UI.texto(g, txt, 46, 46, 9, UI.cores.papel, { largura = UI.W - 110, fonte = UI.fonteN })
	local lista = UI.lista(g, 40, UI.H - 46, 120, { { rotulo = "Voltar", acao = function() menuPrincipal() end } }, { voltar = function() menuPrincipal() end })
	acaoAtual = function(a) lista.acao(a) end
end

-- mapa das ilhas: lugares visitados, onde a mensageira está e as cores devolvidas
local LUGARES = {
	{ ilha = "papel", nome = "Ilha do Papel", cor = { 0.82, 0.25, 0.29 }, x = 120, mapas = {
		{ id = "santuario", nome = "Santuário", dx = 0, dy = -66 }, { id = "bosque", nome = "Bosque de Origami", dx = 46, dy = -34 },
		{ id = "trilha", nome = "Trilha dos Varais", dx = -40, dy = -10 }, { id = "vila", nome = "Vila Dobradura", dx = 0, dy = 34 } } },
	{ ilha = "bambu", nome = "Ilha do Bambu", cor = { 0.25, 0.66, 0.47 }, x = 330, mapas = {
		{ id = "templo_bambu", nome = "Templo do Bambu", dx = 10, dy = -66 }, { id = "lago", nome = "Lago de Jade", dx = 46, dy = -24 },
		{ id = "bambuzal", nome = "Bambuzal", dx = -44, dy = -20 }, { id = "porto", nome = "Porto do Bambu", dx = 0, dy = 34 } } },
}
local function mapa()
	local g = tela("Mapa das ilhas")
	local vis = E.G.visitados or {}
	for _, ilha in ipairs(LUGARES) do
		local cx, cy = ilha.x, 140
		local restaurada = E.G.cores[ilha.ilha]
		local fundo = display.newCircle(g, cx, cy - 10, 74)
		fundo:setFillColor(0.96, 0.91, 0.81, 0.12); fundo.strokeWidth = 1
		fundo:setStrokeColor(table.unpack(restaurada and ilha.cor or UI.cores.apagado))
		UI.texto(g, ilha.nome .. (restaurada and "  (cor devolvida)" or ""), cx, cy + 66, 9, restaurada and ilha.cor or UI.cores.papel, { ax = 0.5 })
		for i, m in ipairs(ilha.mapas) do
			local x, y = cx + m.dx, cy + m.dy
			if i < #ilha.mapas then
				local n = ilha.mapas[i + 1]
				local l = display.newLine(g, x, y, cx + n.dx, cy + n.dy); l:setStrokeColor(0.62, 0.58, 0.68, 0.6); l.strokeWidth = 1
			end
			local ponto = display.newCircle(g, x, y, 5)
			ponto:setFillColor(table.unpack(vis[m.id] and (restaurada and ilha.cor or { 0.85, 0.82, 0.78 }) or { 0.3, 0.27, 0.35 }))
			UI.texto(g, vis[m.id] and m.nome or "???", x, y + 7, 7.5, UI.cores.papel, { ax = 0.5 })
			if E.G.mapa == m.id then
				local aqui = display.newCircle(g, x, y, 8); aqui:setFillColor(0, 0, 0, 0); aqui.strokeWidth = 2; aqui:setStrokeColor(table.unpack(UI.cores.ouro))
			end
		end
	end
	local lista = UI.lista(g, 40, UI.H - 46, 120, { { rotulo = "Voltar", acao = function() menuPrincipal() end } }, { voltar = function() menuPrincipal() end })
	acaoAtual = function(a) lista.acao(a) end
end

menuPrincipal = function()
	local g = tela("Pausa")
	local m = E.G
	UI.texto(g, string.format("Tempo de jogo  %d:%02d", math.floor(m.tempo / 60), math.floor(m.tempo % 60)), 250, 50, 9, UI.cores.papel)
	UI.texto(g, "Fragmentos carmim: " .. E.qtd("fragmento_carmim"), 250, 64, 9, UI.cores.papel)
	UI.texto(g, "Passo de Vento: " .. (E.tem("vento") and "sim" or "não"), 250, 78, 9, UI.cores.papel)
	UI.texto(g, "Corte de Jade: " .. (E.tem("jade") and "sim" or "não"), 250, 92, 9, UI.cores.papel)
	UI.texto(g, "Fragmentos verdes: " .. E.qtd("fragmento_verde"), 250, 106, 9, UI.cores.papel)
	local lista = UI.lista(g, 40, 46, 180, {
		{ rotulo = "Continuar", acao = fechar },
		{ rotulo = "Mochila", acao = mochila },
		{ rotulo = "Missões", acao = missoes },
		{ rotulo = "Mapa", acao = mapa },
		{ rotulo = "Opções", acao = function()
			limpar()
			acaoAtual = nil
			require("lib.opcoes").tela(scene.view, function() menuPrincipal() end)
		end },
		{ rotulo = "Controles", acao = controles },
		{ rotulo = "Salvar e ir ao título", acao = function()
			E.salvar()
			composer.hideOverlay()
			composer.gotoScene("cenas.titulo", { effect = "fade", time = 300 })
		end },
	}, { altura = 20, voltar = fechar })
	acaoAtual = function(a) lista.acao(a) end
end

function scene:create(event)
	local veu = display.newRect(self.view, UI.W / 2, UI.H / 2, display.actualContentWidth, display.actualContentHeight)
	veu:setFillColor(0.05, 0.04, 0.08, 0.6)
	veu.isHitTestable = true
	veu:addEventListener("touch", function() return true end)
end

function scene:show(event)
	if event.phase == "will" then
		-- o menu usa um único despachante que encaminha para a tela atual
		scene.despachar = function(a) if acaoAtual then acaoAtual(a) end end
		Input.empilharMenu(scene.despachar)
		menuPrincipal()
	end
end

function scene:hide(event)
	if event.phase == "will" then
		Input.desempilharMenu(scene.despachar)
		limpar()
	end
end

scene:addEventListener("create", scene)
scene:addEventListener("show", scene)
scene:addEventListener("hide", scene)
return scene
