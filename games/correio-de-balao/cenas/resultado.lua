-- Resultado do voo (overlay): estrelas, entregas, selos, recorde e próximos passos.
local composer = require("composer")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Perfil = require("lib.perfil")

local cena = composer.newScene()
local C = UI.cores
local menu

local function proximaRota(id)
	local r, n = id:match("r(%d)%-(%d)")
	r, n = tonumber(r), tonumber(n)
	if n < 5 then return ("r%d-%d"):format(r, n + 1) end
	if r < 4 then return ("r%d-1"):format(r + 1) end
	return nil
end

function cena:create(e)
	local view = self.view
	local d = e.params or {}
	local pai = e.parent
	UI.veu(view, 0.55)
	UI.painel(view, 240, 133, 300, 222, "papel")
	local titulo
	if d.modo == "infinito" then titulo = d.recorde and "Novo recorde!" or "Fim do voo"
	else titulo = d.sucesso and "Entrega concluída!" or "Voo interrompido" end
	Fonte.texto(view, titulo, 240, 40, { alinhar = "centro", ancoraY = 0.5, escala = 2, cor = d.sucesso and C.vermelho or C.azul, contorno = false })
	Fonte.texto(view, d.motivo or "", 240, 60, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })

	if d.modo == "campanha" then
		-- três estrelas que aparecem uma a uma
		for k = 1, 3 do
			local vazia = UI.icone(view, "estrela_vazia", 240 + (k - 2) * 40, 92, 2)
			if k <= (d.estrelas or 0) then
				local s = UI.icone(view, "estrela", vazia.x, vazia.y, 2)
				s.xScale, s.yScale, s.alpha = 0.2, 0.2, 0
				transition.to(s, { delay = 250 + k * 320, time = 260, xScale = 2, yScale = 2, alpha = 1, transition = easing.outBack,
					onStart = function() Som.tocar("estrela") end })
			end
		end
		local dicas = { "Concluir", "Todas as caixas", "Sem rasgos" }
		for k = 1, 3 do
			Fonte.texto(view, dicas[k], 240 + (k - 2) * 100, 116, { alinhar = "centro", ancoraY = 0.5, cor = k <= (d.estrelas or 0) and C.tinta or C.cinza, contorno = false })
		end
		Fonte.texto(view, ("Entregas: %d de %d"):format(d.entregas or 0, d.caixas or 0), 150, 138, { ancoraY = 0.5, cor = C.tinta, contorno = false })
		Fonte.texto(view, ("Pontos: %s"):format(Fonte.numero(d.pontos)), 150, 154, { ancoraY = 0.5, cor = C.tinta, contorno = false })
		Fonte.texto(view, ("Selos: +%d"):format((d.selos or 0) + (d.bonus or 0)), 268, 138, { ancoraY = 0.5, cor = C.tinta, contorno = false })
		Fonte.texto(view, ("Melhor combo: x%d"):format(math.max(1, d.combo or 0)), 268, 154, { ancoraY = 0.5, cor = C.tinta, contorno = false })
	else
		Fonte.texto(view, Fonte.numero(d.metros or 0) .. " m", 240, 96, { alinhar = "centro", ancoraY = 0.5, escala = 3, cor = C.vermelho, contorno = false })
		Fonte.texto(view, "Recorde: " .. Fonte.numero(Perfil.dados.recorde) .. " m", 240, 124, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
		Fonte.texto(view, ("Entregas: %d   Pontos: %s"):format(d.entregas or 0, Fonte.numero(d.pontos)), 240, 142, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
		Fonte.texto(view, ("Selos: +%d (bônus de distância %d)"):format((d.selos or 0) + (d.bonus or 0), d.bonus or 0), 240, 158, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
	end
	if d.conquistas and #d.conquistas > 0 then
		Fonte.texto(view, "Conquista: " .. d.conquistas[1].nome .. (#d.conquistas > 1 and (" (+" .. (#d.conquistas - 1) .. ")") or ""), 240, 176, { alinhar = "centro", ancoraY = 0.5, cor = C.vermelho, contorno = false })
	end

	menu = UI.menu(function() pai:sair(d.modo == "infinito" and "cenas.titulo" or "cenas.mapa") end)
	local y = 214
	if d.modo == "campanha" then
		local prox = d.sucesso and proximaRota(d.rota)
		local r = tonumber(d.rota:match("r(%d)"))
		local bp
		if prox then
			bp = UI.botao(view, { x = 322, y = y, w = 104, h = 38, texto = "Próxima", icone = "play", estilo = "coral", som = "confirma",
				aoTocar = function() pai:sair("cenas.voo", { modo = "campanha", rota = prox }) end })
		end
		UI.botao(view, { x = prox and 218 or 290, y = y, w = 100, h = 38, texto = "Repetir", icone = "voltar", estilo = prox and "papel" or "coral",
			aoTocar = function() pai:sair("cenas.ponte", { destino = "cenas.voo", params = { modo = "campanha", rota = d.rota } }) end })
		UI.botao(view, { x = prox and 130 or 190, y = y, w = 72, h = 38, texto = "Mapa", estilo = "papel", som = "voltar",
			aoTocar = function() pai:sair("cenas.mapa", { regiao = r }) end })
	else
		UI.botao(view, { x = 290, y = y, w = 132, h = 38, texto = "Voar de novo", icone = "play", estilo = "coral", som = "confirma",
			aoTocar = function() pai:sair("cenas.ponte", { destino = "cenas.voo", params = { modo = "infinito" } }) end })
		UI.botao(view, { x = 170, y = y, w = 96, h = 38, texto = "Título", estilo = "papel", som = "voltar",
			aoTocar = function() pai:sair("cenas.titulo") end })
	end
	menu:fechar()
end

function cena:destroy() if menu then menu:destruir(); menu = nil end end
function cena:hide(e) if e.phase == "will" and menu then menu:destruir(); menu = nil end end
cena:addEventListener("create", cena)
cena:addEventListener("hide", cena)
cena:addEventListener("destroy", cena)
return cena
