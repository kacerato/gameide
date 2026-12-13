-- Loja: lista de itens, descrição, compra com moedas.
local UI = require("lib.ui")
local Input = require("lib.input")
local E = require("lib.estado")
local Itens = require("dados.itens")
local Lojas = require("dados.lojas")
local Atlas = require("lib.atlas")
local Som = require("lib.som")

local M = {}

function M.abrir(pai, id)
	local loja = Lojas[id]
	local W, H = UI.W, UI.H
	local g = display.newGroup(); pai:insert(g)
	local veu = display.newRect(g, W / 2, H / 2, display.actualContentWidth, display.actualContentHeight)
	veu:setFillColor(0, 0, 0, 0.45); veu.isHitTestable = true
	veu:addEventListener("touch", function() return true end)
	local px, py, pw, ph = 40, 22, W - 80, H - 44
	UI.painel(g, px, py, pw, ph)
	UI.texto(g, loja.nome, px + 10, py + 8, 12, UI.cores.ouro)
	local moedas = UI.texto(g, "", px + pw - 10, py + 9, 10, UI.cores.papel, { ax = 1 })
	local desc = UI.texto(g, "", px + 214, py + 60, 9, UI.cores.papel, { largura = pw - 224, fonte = UI.fonteN })
	local nomeSel = UI.texto(g, "", px + 214, py + 40, 10, UI.cores.ouro, { largura = pw - 224 })
	local ret = Atlas.imagem(g, "retratos", loja.dono .. "_feliz"); ret.x, ret.y = px + pw - 34, py + ph - 34
	local lista
	local fechar
	local function opcoes()
		local ops = {}
		for _, iid in ipairs(loja.itens) do
			local it = Itens[iid]
			local esgotado = it.unico and (E.G.compras[iid] or (it.efeito == "dano" and E.G.dano >= (it.valor or 2)))
			ops[#ops + 1] = { rotulo = it.nome, icone = it.icone, direita = esgotado and "--" or tostring(it.preco), desativado = esgotado or E.G.moedas < it.preco, id = iid,
				acao = function(op) M.comprar(op.id, g, function() lista.atualizar() end) end }
		end
		ops[#ops + 1] = { rotulo = "Sair", acao = function() fechar() end }
		return ops
	end
	local function construir(sel)
		if lista then display.remove(lista) end
		lista = UI.lista(g, px + 6, py + 26, 200, opcoes(), { altura = 19, inicial = sel, voltar = function() fechar() end,
			aoMudar = function(_, op)
				if op.id then local it = Itens[op.id]; nomeSel.text = it.nome; desc.text = it.desc .. "\n\nNa mochila: " .. E.qtd(op.id)
				else nomeSel.text = ""; desc.text = "Volte sempre!" end
			end })
		lista.atualizar = function() construir(lista.selecionado()) end
		moedas.text = "Moedas: " .. E.G.moedas
	end
	local function acao(a) if lista then lista.acao(a) end end
	fechar = function()
		Input.desempilharMenu(acao)
		g:removeSelf()
	end
	Input.empilharMenu(acao)
	construir(1)
	return g
end

function M.comprar(iid, g, depois)
	local it = Itens[iid]
	if E.G.moedas < it.preco then Som.tocar("erro") return end
	E.G.moedas = E.G.moedas - it.preco
	if it.unico then E.G.compras[iid] = true end
	E.dar(iid, 1)
	Som.tocar("moeda")
	UI.aviso("Comprou: " .. it.nome)
	if depois then depois() end
end

return M
