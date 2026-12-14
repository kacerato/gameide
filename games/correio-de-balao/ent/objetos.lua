-- Objetos do mundo criados a partir das entidades da rota (lib/gameide_scene.lua) ou do gerador infinito.
-- Cada objeto: { x, tipo, criar(V), atualizar(V, dt), destruir() }. São criados só quando entram na tela.
local Atlas = require("lib.atlas")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local physics = require("physics")

local M = {}
local TIPOS = {}

local function dist2(ax, ay, bx, by) local dx, dy = ax - bx, ay - by return dx * dx + dy * dy end

-- ------------------------------------------------------------------ coletáveis
TIPOS.carta = {
	criar = function(o, V)
		o.spr = Atlas.sprite(V.camadas.itens, "objetos", "carta")
		o.spr.x, o.spr.y = o.x, o.y
		o.fase = (o.x % 7)
	end,
	atualizar = function(o, V, dt)
		o.fase = o.fase + dt
		o.spr.y = o.y + math.sin(o.fase * 3) * 2
		local B = V.balao
		if not o.pego and not B.caiu and B:tocaCirculo(o.x, o.spr.y, 8) then
			if B.bolsa < B.bolsaMax then
				o.pego = true
				B.bolsa = B.bolsa + 1
				V.evento("carta", o)
				transition.to(o.spr, { x = B.x, y = B.y + 14, xScale = 0.3, yScale = 0.3, time = 160, onComplete = function() display.remove(o.spr) end })
				o.morto = true
			else
				V.evento("bolsaCheia", o)
			end
		end
	end,
}

TIPOS.selo = {
	criar = function(o, V)
		o.spr = Atlas.sprite(V.camadas.itens, "objetos", "selo")
		o.spr.x, o.spr.y = o.x, o.y
	end,
	atualizar = function(o, V, dt)
		local B = V.balao
		if B.caiu then return end
		local d2 = dist2(o.x, o.y, B.x, B.y)
		if B.ima > 0 and d2 < B.ima * B.ima then
			-- ímã: o selo voa para o cesto
			local k = math.min(1, dt * 7)
			o.x = o.x + (B.x - o.x) * k
			o.y = o.y + (B.y + 10 - o.y) * k
		end
		o.spr.x, o.spr.y = o.x, o.y
		if B:tocaCirculo(o.x, o.y, 7) then
			o.morto = true
			V.evento("selo", o)
			display.remove(o.spr)
		end
	end,
}

TIPOS.combustivel = {
	criar = function(o, V)
		o.spr = Atlas.imagem(V.camadas.itens, "objetos", "combustivel")
		o.spr.x, o.spr.y = o.x, o.y
		o.t = 0
	end,
	atualizar = function(o, V, dt)
		o.t = o.t + dt
		o.spr.y = o.y + math.sin(o.t * 2.5) * 2
		if not V.balao.caiu and V.balao:tocaCirculo(o.x, o.spr.y, 8) then
			o.morto = true
			V.evento("combustivel", o)
			display.remove(o.spr)
		end
	end,
}

-- ------------------------------------------------------------------ ilha com caixa de correio
TIPOS.caixa = {
	criar = function(o, V)
		local g = display.newGroup()
		V.camadas.cenario:insert(g)
		o.g = g
		o.ilha = Atlas.imagem(g, "objetos", "ilha")
		o.ilha.x, o.ilha.y = o.x - 6, o.y + 7
		o.caixa = Atlas.sprite(g, "objetos", o.entregue and "caixa_entregue" or "caixa")
		o.caixa.anchorY = 1
		o.caixa.x, o.caixa.y = o.x, o.y
		-- chão da ilha (estático) e fenda da caixa (sensor), no grupo dos pacotes
		local chao = display.newRect(V.camadas.pacotes, o.x - 6, o.y - 2, 60, 6)
		chao.isVisible = false
		physics.addBody(chao, "static", { friction = 0.8, bounce = 0.1 })
		chao.tipo, chao.dono = "ilha", o
		o.chao = chao
		local fenda = display.newRect(V.camadas.pacotes, o.x - 1, o.y - 14, 24, 18)
		fenda.isVisible = false
		physics.addBody(fenda, "static", { isSensor = true })
		fenda.tipo, fenda.dono = "fenda", o
		o.fenda = fenda
		-- seta indicando a caixa ainda não atendida
		o.seta = Atlas.imagem(g, "objetos", "vento")
		o.seta.rotation = 90
		o.seta:setFillColor(UI.cores.ouro[1], UI.cores.ouro[2], UI.cores.ouro[3])
		o.seta.x, o.seta.y = o.x - 1, o.y - 40
		o.t = 0
		if o.entregue then o.seta.isVisible = false end
	end,
	atualizar = function(o, V, dt)
		o.t = o.t + dt
		if o.seta.isVisible then o.seta.y = o.y - 40 + math.sin(o.t * 5) * 3 end
	end,
	destruir = function(o)
		display.remove(o.g); display.remove(o.chao); display.remove(o.fenda)
	end,
}
--- marca a caixa como atendida (bandeira levantada)
function M.entregar(o)
	if o.entregue then return false end
	o.entregue = true
	if o.caixa then Atlas.tocar(o.caixa, "caixa_entregue") end
	if o.seta then o.seta.isVisible = false end
	return true
end

-- ------------------------------------------------------------------ ameaças
TIPOS.passaro = {
	criar = function(o, V)
		local especie = o.props.especie or "gaivota"
		o.spr = Atlas.sprite(V.camadas.ameacas, "objetos", especie)
		o.spr.x, o.spr.y = o.x, o.y
		o.y0, o.t, o.vel, o.amp = o.y, (o.x % 5), o.props.vel or 40, o.props.amp or 10
		o.grasnou = false
	end,
	atualizar = function(o, V, dt)
		o.t = o.t + dt
		if o.fugindo then
			o.x = o.x - o.vel * 1.6 * dt
			o.y = o.y - 90 * dt
		else
			o.x = o.x - o.vel * dt
			o.y = o.y0 + math.sin(o.t * 2.2) * o.amp
		end
		o.spr.x, o.spr.y = o.x, o.y
		local B = V.balao
		if not o.grasnou and o.x - B.x < 160 and o.x > B.x then o.grasnou = true; V.evento("passaroPerto", o) end
		if not o.fugindo and B:tocaCirculo(o.x, o.y, 6) then
			o.fugindo = true
			V.evento("bicada", o)
		end
		if o.y < -40 then o.morto = true; display.remove(o.spr) end
	end,
}

TIPOS.tempestade = {
	criar = function(o, V)
		o.spr = Atlas.sprite(V.camadas.ameacas, "objetos", "tempestade")
		o.spr.x, o.spr.y = o.x, o.y
		o.raio = Atlas.sprite(V.camadas.ameacas, "objetos", "raio")
		o.raio.anchorY = 0
		o.raio.x, o.raio.y = o.x, o.y + 12
		o.raio.yScale = 100 / 128 -- o raio alcança 100 px: passar por baixo é a saída
		o.raio.isVisible = false
		o.periodo = o.props.periodo or 3.2
		o.t = -(o.props.atraso or 0)
		o.estado = "calmo"
		-- chuva só debaixo da nuvem (emissor do editor de partículas)
		if not V.chuvaGlobal then
			o.chuva = Atlas.emissor(V.camadas.ameacas, "chuva")
			o.chuva.x, o.chuva.y = o.x, o.y + 16
			o.chuva.sourcePositionVariancex = 26
			o.chuva.maxParticles = 30
		end
	end,
	atualizar = function(o, V, dt)
		o.t = o.t + dt
		local ciclo = o.t % o.periodo
		local B = V.balao
		local novo
		if o.t < 0 or ciclo < o.periodo - 1.35 then novo = "calmo"
		elseif ciclo < o.periodo - 0.35 then novo = "carga"
		else novo = "raio" end
		if novo ~= o.estado then
			o.estado = novo
			Atlas.tocar(o.spr, novo == "calmo" and "tempestade" or "tempestade_carga")
			o.raio.isVisible = novo == "raio"
			local naTela = o.x > V.camX - 20 and o.x < V.camX + V.viewW + 20
			if naTela then
				if novo == "carga" then V.evento("raioAviso", o) elseif novo == "raio" then V.evento("raio", o) end
			end
		end
		if o.estado == "raio" and math.abs(B.x - o.x) < 13 and B.y - 20 < o.y + 112 then
			V.evento("choque", o)
		end
	end,
	destruir = function(o) display.remove(o.spr); display.remove(o.raio); display.remove(o.chuva) end,
}
--- corrente fria embaixo da tempestade
function M.ventoTempestade(o, x, y)
	if math.abs(x - o.x) < 40 and y > o.y then return 38 end
	return 0
end

-- ------------------------------------------------------------------ ventos
TIPOS.vento = {
	criar = function(o, V)
		local g = display.newGroup()
		V.camadas.ventos:insert(g)
		o.g = g
		local fundo = display.newRect(g, o.x, o.y, o.w, o.h)
		local vx, vy = o.props.vx or 0, o.props.vy or 0
		local cor = vx > 0 and { 0.75, 0.9, 1 } or vx < 0 and { 1, 0.82, 0.75 } or vy < 0 and { 1, 0.9, 0.56 } or { 0.66, 0.72, 1 }
		fundo:setFillColor(cor[1], cor[2], cor[3], V.regiao == "tempestade" and 0.04 or 0.08)
		-- riscos de vento (2 px, na cor da corrente) e setas que andam no sentido da corrente
		local escuro = { cor[1] * 0.55, cor[2] * 0.6, cor[3] * 0.75 }
		o.riscos = {}
		local n = math.max(5, math.floor(o.w * o.h / 2000))
		for i = 1, n do
			local horizontal = vy == 0
			local comp = 10 + (i % 3) * 6
			local r = display.newRect(g, 0, 0, horizontal and comp or 2, horizontal and 2 or comp)
			local c = (i % 2 == 0) and cor or { 1, 1, 1 }
			r:setFillColor(c[1], c[2], c[3])
			r.u, r.v = ((i * 0.618) % 1), ((i * 0.377 + 0.13) % 1)
			o.riscos[i] = r
		end
		local nSetas = math.max(1, math.floor(o.w / 120))
		for i = 1, nSetas do
			local s = Atlas.imagem(g, "objetos", "vento")
			s.rotation = vx < 0 and 180 or vy < 0 and -90 or vy > 0 and 90 or 0
			s:setFillColor(escuro[1], escuro[2], escuro[3])
			s.u, s.v = (i - 0.5) / nSetas, 0.5
			s.seta = true
			o.riscos[#o.riscos + 1] = s
		end
		o.vx, o.vy = vx, vy
	end,
	atualizar = function(o, V, dt)
		local vel = (o.vx ~= 0) and o.vx * 1.6 or o.vy * 1.6
		for _, r in ipairs(o.riscos) do
			if o.vy == 0 then r.u = (r.u + vel * dt / o.w) % 1 else r.v = (r.v + vel * dt / o.h) % 1 end
			r.x = o.x - o.w / 2 + r.u * o.w
			r.y = o.y - o.h / 2 + r.v * o.h
			local borda = math.min(r.u, 1 - r.u, r.v, 1 - r.v)
			r.alpha = math.min(1, borda * 8) * (r.seta and 0.7 or 0.8)
		end
	end,
	destruir = function(o) display.remove(o.g) end,
}
--- quanto do vento atua no ponto (suaviza 18 px nas bordas)
function M.pesoVento(o, x, y)
	local dx = o.w / 2 - math.abs(x - o.x)
	local dy = o.h / 2 - math.abs(y - o.y)
	if dx <= 0 or dy <= 0 then return 0 end
	return math.min(1, dx / 18) * math.min(1, dy / 18)
end

-- ------------------------------------------------------------------ cenário
TIPOS.vila = {
	criar = function(o, V)
		o.spr = Atlas.imagem(V.camadas.cenario, "objetos", o.props.papel == "chegada" and "vila_1" or "vila_0")
		o.spr.anchorY = 1
		o.spr.x, o.spr.y = o.x, o.y
	end,
	atualizar = function() end,
}

-- dica: quando o balão chega perto, aparece uma faixa no rodapé da tela (não cobre o caminho)
TIPOS.dica = {
	criar = function(o, V) end,
	atualizar = function(o, V, dt)
		if V.balao.x >= o.x - 120 then
			o.morto = true
			if V.mostrarDica then V.mostrarDica(o.props.texto or "") end
		end
	end,
	destruir = function(o) end,
}

-- ------------------------------------------------------------------ fábrica
--- converte entidades (do .scene.json ou do gerador) em objetos ordenados por x
function M.preparar(entidades)
	local lista = {}
	for _, e in ipairs(entidades) do
		local tipo = e.props and e.props.tipo
		if tipo and TIPOS[tipo] then
			local o = { tipo = tipo, x = e.x, y = e.y, w = e.w, h = e.h, props = e.props, nome = e.name }
			-- objetos largos (ventos) entram pela borda esquerda
			o.inicio = tipo == "vento" and (e.x - (e.w or 0) / 2) or tipo == "vila" and e.x - 80 or e.x - 40
			o.fim = tipo == "vento" and (e.x + (e.w or 0) / 2) or tipo == "vila" and e.x + 80 or e.x + 40
			lista[#lista + 1] = o
		end
	end
	table.sort(lista, function(a, b) return a.inicio < b.inicio end)
	return lista
end

function M.criar(o, V)
	o.vivo = true
	TIPOS[o.tipo].criar(o, V)
end

function M.atualizar(o, V, dt) TIPOS[o.tipo].atualizar(o, V, dt) end

function M.destruir(o)
	o.vivo = false
	local t = TIPOS[o.tipo]
	if t.destruir then t.destruir(o) else display.remove(o.spr) end
end

M.TIPOS = TIPOS
return M
