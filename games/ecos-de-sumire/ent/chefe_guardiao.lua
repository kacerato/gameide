-- Chefe 2: Guardião de Jade, protetor da Ilha do Bambu.
-- Blindado: só leva dano quando o núcleo de jade fica EXPOSTO (depois do pisão
-- ou de uma investida que bate na parede).
-- Fase 1: anda até a mensageira; pisão telegrafado (anel) e linha de brotos de bambu.
-- Fase 2 (<= 60%): fúria, invoca tesouras de jade, brotos em leque de 3 linhas.
-- Fase 3 (<= 25%): investidas telegrafadas e pisões mais rápidos.
local Atlas = require("lib.atlas")
local E = require("lib.estado")
local UI = require("lib.ui")
local Som = require("lib.som")

local HP = 18

return function(mundo, o)
	local p = o.properties
	local ax, ay, aw, ah = 1, 2, 22, 17
	do local n = {}; for v in tostring(p.area or ""):gmatch("%-?%d+") do n[#n + 1] = tonumber(v) end; if #n == 4 then ax, ay, aw, ah = n[1], n[2], n[3], n[4] end end
	local area = { x0 = ax * 16 + 20, y0 = ay * 16 + 34, x1 = (ax + aw) * 16 - 20, y1 = (ay + ah) * 16 - 8 }
	local c = { tipo = "chefe", time = "inimigo", id = p.id, x = o.x + o.width / 2, y = o.y + o.height, hw = 14, hh = 6, hp = HP, hpMax = HP,
		hurt = { w = 30, h = 34, oy = 20 }, estado = "dormindo", t = 0, fase = 1, ativo = false, invul = 0, zOrdem = 4, avisouBlindagem = false }
	c.vis = display.newGroup(); mundo.gEnt:insert(c.vis)
	c.spr = Atlas.chefe(c.vis, "guardiao")
	c.spr.anchorY = 1; c.spr.y = 4
	c.spr.alpha = 0.8
	mundo.sombra(c, 3)
	mundo.chefe = c
	local F = require("ent.fabrica")
	local function anim(n, r) Atlas.acao(c.spr, n, r) end

	-- barra de vida
	local barra
	local function criarBarra()
		barra = display.newGroup(); mundo.gHud:insert(barra)
		local bw = 200
		barra.x, barra.y = display.contentWidth / 2, display.screenOriginY + display.actualContentHeight - 16
		local fundo = display.newRect(barra, 0, 0, bw + 4, 8); fundo:setFillColor(0.13, 0.11, 0.18)
		barra.vida = display.newRect(barra, -bw / 2, 0, bw, 4); barra.vida.anchorX = 0; barra.vida:setFillColor(0.25, 0.66, 0.47)
		barra.bw = bw
		UI.texto(barra, "Guardião de Jade", 0, -14, 9, UI.cores.papel, { ax = 0.5 })
	end
	local function atualizarBarra() if barra then barra.vida.width = math.max(0, barra.bw * c.hp / c.hpMax) end end

	local porta
	local function fecharArena()
		local g = mundo.mapa:objetosDoTipo("gatilho_chefe")[1]
		if not g then return end
		porta = { tipo = "barreira", x = g.x + g.width / 2, y = g.y + 20, hw = g.width / 2, hh = 6, solido = true }
		porta.vis = display.newGroup(); mundo.gEnt:insert(porta.vis)
		porta.vis.x, porta.vis.y = porta.x, porta.y
		for i = 0, g.width / 8 - 1 do
			local r = display.newRect(porta.vis, -g.width / 2 + 4 + i * 8, -6, 6, 14)
			r:setFillColor(0.31, 0.55, 0.27); r.strokeWidth = 1; r:setStrokeColor(0.25, 0.15, 0.19)
		end
		function porta:remover() display.remove(porta.vis) end
		mundo.add(porta)
	end

	function c:despertar()
		c.ativo = true
		c.estado, c.t = "intro", 0
		mundo.focoCamera = { x = c.x, y = c.y - 20 }
		fecharArena()
		Som.musica(nil)
		Som.tocar("chefe")
		mundo.tremer(5)
		timer.performWithDelay(700, function()
			mundo.dialogo("guardiao_inicio", function()
				mundo.focoCamera = nil
				c.estado, c.t = "andar", 0
				c.spr.alpha = 1
				criarBarra()
				Som.musica("chefe")
			end)
		end)
	end

	local marcas = {}
	local function limparMarcas() for _, m in ipairs(marcas) do display.remove(m) end; marcas = {} end
	local linha
	local function limparLinha() if linha then display.remove(linha); linha = nil end end

	local function linhaDeBrotos(angulo)
		local pts = {}
		for i = 1, 7 do
			local px, py = c.x + math.cos(angulo) * (14 + i * 18), c.y - 2 + math.sin(angulo) * (14 + i * 18)
			if px > area.x0 - 16 and px < area.x1 + 16 and py > area.y0 - 24 and py < area.y1 + 10 then
				local m = mundo.fx("aviso", px, py, { manter = true, escala = 0.6 })
				m.alpha = 0.7
				marcas[#marcas + 1] = m
				pts[#pts + 1] = { px, py }
			end
		end
		return pts
	end

	local function escolher()
		local j = mundo.jogador
		local d = math.sqrt((j.x - c.x) ^ 2 + (j.y - c.y) ^ 2)
		local r = math.random()
		if c.fase == 3 and r < 0.35 then
			c.estado, c.t = "aviso_investida", 0
			anim("aviso", true); Som.tocar("aviso")
		elseif d < 70 or r < 0.4 then
			c.estado, c.t = "aviso_pisao", 0
			anim("aviso", true); Som.tocar("aviso")
			local m = mundo.fx("aviso", c.x, c.y - 4, { manter = true, escala = 2.8 })
			m.alpha = 0.8
			marcas[#marcas + 1] = m
		else
			c.estado, c.t = "aviso_brotos", 0
			anim("aviso", true); Som.tocar("aviso")
			local base = math.atan(j.y - c.y, j.x - c.x)
			c.linhas = {}
			local angs = c.fase >= 2 and { base - 0.45, base, base + 0.45 } or { base }
			for _, a in ipairs(angs) do c.linhas[#c.linhas + 1] = linhaDeBrotos(a) end
		end
	end

	local function expor(dur)
		c.estado, c.t = "exposto", 0
		c.durExposto = dur
		anim("exposto", true)
	end

	local function mudarFase(f)
		c.fase = f
		c.estado, c.t = "furia", 0
		c.invul = 1.2
		limparMarcas(); limparLinha()
		anim("furia", true)
		mundo.tremer(6)
		Som.tocar("chefe")
		mundo.aviso(f == 2 and "O Guardião de Jade range as pedras!" or "A linha de tinta está cedendo!")
		if f == 2 then
			for i = 1, 2 do
				local ex = (i == 1) and area.x0 + 16 or area.x1 - 16
				F.inimigo(mundo, { x = ex - 8, y = area.y0 + 10, width = 16, height = 16, properties = { tipo = "tesoura_jade" } })
				mundo.fx("poeira", ex, area.y0 + 18, { escala = 1.5 })
			end
		end
	end

	function c:atualizar(dt)
		c.t = c.t + dt
		c.invul = math.max(0, c.invul - dt)
		local j = mundo.jogador
		local st = c.estado
		if st == "andar" then
			anim(c.fase >= 2 and "furia" or "andar")
			local vel = ({ 26, 34, 44 })[c.fase]
			local dx, dy = j.x - c.x, j.y - c.y
			local l = math.max(1, math.sqrt(dx * dx + dy * dy))
			if l > 30 then mundo.mover(c, dx / l * vel * dt, dy / l * vel * dt, { ignorarEnts = true }) end
			if c.t > ({ 1.6, 1.2, 0.9 })[c.fase] then escolher() end
		elseif st == "aviso_pisao" then
			c.spr.alpha = (math.floor(c.t * 16) % 2 == 0) and 0.6 or 1
			if c.t > ({ 0.85, 0.7, 0.55 })[c.fase] then
				c.spr.alpha = 1
				limparMarcas()
				mundo.golpe({ x = c.x, y = c.y - 6, w = 76, h = 56, dano = 2, time = "inimigo", dur = 0.12, kb = 220 })
				for i = 0, 2 do timer.performWithDelay(i * 90, function() mundo.fx("onda", c.x, c.y - 4, { escala = 1.6 + i }) end) end
				mundo.fx("poeira", c.x, c.y - 4, { escala = 2.6 })
				mundo.tremer(6)
				Som.tocar("pouso")
				expor(c.fase == 3 and 1.0 or 1.4)
			end
		elseif st == "aviso_brotos" then
			if c.t > 0.75 then
				limparMarcas()
				for _, pts in ipairs(c.linhas) do
					for i, pt in ipairs(pts) do
						timer.performWithDelay(i * 70, function()
							if c.morto then return end
							mundo.fx("broto", pt[1], pt[2] - 8)
							mundo.golpe({ x = pt[1], y = pt[2] - 4, w = 16, h = 14, dano = 1, time = "inimigo", dur = 0.18 })
							if i == 1 then Som.tocar("tiro") end
						end)
					end
				end
				c.linhas = nil
				c.estado, c.t = "andar", -0.6
			end
		elseif st == "aviso_investida" then
			local dx, dy = j.x - c.x, j.y - c.y
			local l = math.max(1, math.sqrt(dx * dx + dy * dy))
			c.dx, c.dy = dx / l, dy / l
			limparLinha()
			linha = display.newRect(mundo.gSombras, c.x + c.dx * 90, c.y - 4 + c.dy * 90, 180, 14)
			linha.rotation = math.deg(math.atan(dy, dx))
			linha:setFillColor(0.25, 0.66, 0.47, 0.25 + 0.25 * (math.floor(c.t * 12) % 2))
			if c.t > 0.65 then limparLinha(); c.estado, c.t = "investida", 0; Som.tocar("investida"); anim("furia", true) end
		elseif st == "investida" then
			local bateu = mundo.mover(c, c.dx * 210 * dt, c.dy * 210 * dt, { ignorarEnts = true })
			local fora = c.x < area.x0 or c.x > area.x1 or c.y < area.y0 or c.y > area.y1
			if bateu or fora or c.t > 1.1 then
				c.x = math.max(area.x0, math.min(area.x1, c.x)); c.y = math.max(area.y0, math.min(area.y1, c.y))
				mundo.tremer(5); Som.tocar("pouso")
				mundo.fx("poeira", c.x, c.y - 4, { escala = 2 })
				expor(1.5)
			end
		elseif st == "exposto" then
			if c.t > c.durExposto then c.estado, c.t = "andar", 0 end
		elseif st == "furia" then
			c.spr.rotation = math.sin(c.t * 30) * 3
			if c.t > 1.2 then c.spr.rotation = 0; c.estado, c.t = "andar", 0 end
		elseif st == "morrendo" then
			c.spr.rotation = math.sin(c.t * 25) * 6
			c.spr.alpha = 1 - c.t / 2.6
			if math.floor(c.t * 8) ~= math.floor((c.t - dt) * 8) then
				mundo.fx("cor", c.x + math.random(-20, 20), c.y - 20 + math.random(-16, 16), { escala = 1.5, cor = { 0.5, 1, 0.6 } })
				mundo.tremer(2)
			end
			if c.t > 2.6 then c:derrotado() end
		end
		-- contato: empurra e fere (não quando exposto ou morrendo)
		if c.ativo and j and st ~= "morrendo" and st ~= "intro" and st ~= "exposto" then
			local x2, y2, w2, h2 = mundo.hurtbox(j)
			if mundo.sobrepoe(c.x, c.y - 14, 28, 24, x2, y2, w2, h2) then j:sofrer(st == "investida" and 2 or 1, c.x, c.y) end
		end
		c.vis.x, c.vis.y = c.x, c.y
	end

	function c:sofrer(dano, fx, fy, hb)
		if not c.ativo or c.invul > 0 or c.estado == "intro" or c.estado == "morrendo" or c.estado == "dormindo" then return false end
		if c.estado ~= "exposto" then
			-- blindado: faísca e dica
			mundo.fx("impacto", fx, fy, { escala = 0.7 })
			Som.tocar("erro")
			if not c.avisouBlindagem then c.avisouBlindagem = true; mundo.aviso("A pedra é dura demais! Acerte o núcleo quando ele brilhar.") end
			c.invul = 0.2
			return false
		end
		dano = dano * 2
		c.hp = c.hp - dano
		c.invul = 0.15
		mundo.numero(tostring(dano), c.x, c.y - 44, { 0.6, 1, 0.7 })
		Som.tocar("acerto")
		atualizarBarra()
		if c.hp <= 0 then
			c.estado, c.t = "morrendo", 0
			limparMarcas(); limparLinha()
			for _, e in ipairs(mundo.ents) do if e.tipo == "inimigo" and not e.morto then e:morrer() end end
			Som.musica(nil)
			Som.tocar("chefe")
		elseif c.fase == 1 and c.hp <= HP * 0.6 then mudarFase(2)
		elseif c.fase == 2 and c.hp <= HP * 0.25 then mudarFase(3)
		end
		return true
	end

	function c:derrotado()
		c.morto, c.apagar = true, true
		mundo.chefe = nil
		if barra then display.remove(barra) end
		E.G.mortos[p.id] = true
		E.G.habilidades.jade = true
		E.G.cores.bambu = true
		E.concluirMissao("guardiao")
		E.G.hp = E.G.hpMax
		if porta then porta.morto, porta.apagar = true, true end
		mundo.fx("cor", c.x, c.y - 20, { escala = 3, cor = { 0.5, 1, 0.6 } })
		Som.tocar("cor")
		mundo.tremer(6)
		mundo.mapa:restaurarCor(c.x, c.y, function()
			mundo.aviso("O verde voltou à Ilha do Bambu!")
			E.salvar()
			timer.performWithDelay(900, function()
				mundo.dialogo("guardiao_fim", function() Som.musica("templo"); E.salvar() end)
			end)
		end)
	end

	function c:remover() display.remove(c.vis); display.remove(c.sombra); limparMarcas(); limparLinha(); if barra then display.remove(barra) end end

	c.vis.x, c.vis.y = c.x, c.y
	return mundo.add(c)
end
