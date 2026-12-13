-- Opções do jogador (fora do save: valem para todos os jogos) e telas de
-- Opções e Créditos, usadas pelo título e pela pausa.
local json = require("json")
local UI = require("lib.ui")
local Input = require("lib.input")
local Som = require("lib.som")

local M = {}
local ARQ = "ecos-de-sumire.opcoes.json"
M.v = { musica = 0.5, efeitos = 0.8, toque = 0.85, toqueVisivel = true, vibrar = true }

function M.carregar()
	local f = io.open(system.pathForFile(ARQ, system.DocumentsDirectory), "r")
	if f then
		local ok, d = pcall(json.decode, f:read("*a")); f:close()
		if ok and type(d) == "table" then for k, v in pairs(d) do if M.v[k] ~= nil then M.v[k] = v end end end
	end
	M.aplicar()
end

function M.salvar()
	local f = io.open(system.pathForFile(ARQ, system.DocumentsDirectory), "w")
	if f then f:write(json.encode(M.v)); f:close() end
end

function M.aplicar()
	Som.volumes(M.v.musica, M.v.efeitos)
	Input.aparencia(M.v.toque, M.v.toqueVisivel)
end

function M.vibrar() if M.v.vibrar then system.vibrate() end end

--- tela de opções; aoSair() ao voltar
function M.tela(pai, aoSair)
	local g = display.newGroup(); pai:insert(g)
	local W, H = UI.W, UI.H
	local veu = display.newRect(g, W / 2, H / 2, display.actualContentWidth, display.actualContentHeight)
	veu:setFillColor(0.05, 0.04, 0.08, 0.7); veu.isHitTestable = true
	veu:addEventListener("touch", function() return true end)
	UI.painel(g, 70, 30, W - 140, H - 60)
	UI.texto(g, "Opções", 82, 38, 13, UI.cores.ouro)
	local lista, acao
	local function pct(v) return math.floor(v * 100 + 0.5) .. "%" end
	local function construir(sel)
		if lista then display.remove(lista) end
		local function passo(k, d, min, max)
			return function() M.v[k] = math.max(min, math.min(max, M.v[k] + d)); M.aplicar(); Som.tocar("menu"); construir(lista.selecionado()) end
		end
		local ops = {
			{ rotulo = "Música   < " .. pct(M.v.musica) .. " >", k = "musica" },
			{ rotulo = "Efeitos   < " .. pct(M.v.efeitos) .. " >", k = "efeitos" },
			{ rotulo = "Botões de toque   < " .. pct(M.v.toque) .. " >", k = "toque" },
			{ rotulo = "Mostrar botões de toque: " .. (M.v.toqueVisivel and "sim" or "não"), alternar = "toqueVisivel" },
			{ rotulo = "Vibrar ao levar dano: " .. (M.v.vibrar and "sim" or "não"), alternar = "vibrar" },
			{ rotulo = "Voltar", sair = true },
		}
		for _, op in ipairs(ops) do
			if op.k then op.acao = passo(op.k, 0.1, op.k == "toque" and 0.3 or 0, 1); op.menos = passo(op.k, -0.1, op.k == "toque" and 0.3 or 0, 1)
			elseif op.alternar then op.acao = function() M.v[op.alternar] = not M.v[op.alternar]; M.aplicar(); Som.tocar("menu"); construir(lista.selecionado()) end
			else op.acao = function() M.salvar(); Input.desempilharMenu(acao); g:removeSelf(); if aoSair then aoSair() end end end
		end
		lista = UI.lista(g, 80, 60, W - 160, ops, { altura = 22, inicial = sel, voltar = function() ops[#ops].acao() end })
		lista.ops = ops
	end
	acao = function(a)
		local op = lista.ops[lista.selecionado()]
		if a == "esq" and op.menos then op.menos()
		elseif a == "dir" and op.k then op.acao()
		else lista.acao(a) end
	end
	Input.empilharMenu(acao)
	construir(1)
	UI.texto(g, "Esquerda/direita ajustam. Toque na linha para aumentar.", 82, H - 48, 8, UI.cores.apagado, { fonte = UI.fonteN })
	return g
end

local CREDITOS = [[
Ecos de Sumirê, uma fatia vertical feita dentro da GameIDE.

Jogo, código, mapas, arte e sons temporários: projeto GameIDE (CC0).
Título e arte final: agente de design da GameIDE (CC0).
Motor: Solar2D (preview web da GameIDE).

Ilha do Papel: a cor carmim.
Ilha do Bambu: o verde.
Obrigado por jogar!]]

function M.creditos(pai, aoSair)
	local g = display.newGroup(); pai:insert(g)
	local W, H = UI.W, UI.H
	local veu = display.newRect(g, W / 2, H / 2, display.actualContentWidth, display.actualContentHeight)
	veu:setFillColor(0.05, 0.04, 0.08, 0.85); veu.isHitTestable = true
	local acao
	local function sair() Input.desempilharMenu(acao); g:removeSelf(); if aoSair then aoSair() end end
	veu:addEventListener("touch", function(e) if e.phase == "ended" then sair() end return true end)
	UI.texto(g, "Créditos", W / 2, 34, 14, UI.cores.ouro, { ax = 0.5 })
	UI.texto(g, CREDITOS, W / 2, 60, 10, UI.cores.papel, { ax = 0.5, largura = W - 120, alinhar = "center", fonte = UI.fonteN })
	UI.texto(g, "Toque ou confirme para voltar", W / 2, H - 26, 8, UI.cores.apagado, { ax = 0.5 })
	acao = function(a) if a == "ok" or a == "voltar" then sair() end end
	Input.empilharMenu(acao)
	return g
end

return M
