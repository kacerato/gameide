-- Chefe 1: Pipa Carmim, guardiã da Ilha do Papel.
-- Fase 1: investidas telegrafadas e leques de estilhaços.
-- Fase 2 (<= 60%): fúria, invoca amassados e chuva de tinta marcada no chão.
-- Fase 3 (<= 25%): investidas duplas e leques mais largos.
-- Depois de cada investida ela pousa cansada e leva dano dobrado.
local Atlas = require("lib.atlas")
local E = require("lib.estado")
local UI = require("lib.ui")
local Som = require("lib.som")

local HP = 24

return function(mundo, o)
	local p = o.properties
	local ax, ay, aw, ah = 1, 2, 22, 17
	do local n = {}; for v in tostring(p.area or ""):gmatch("%-?%d+") do n[#n + 1] = tonumber(v) end; if #n == 4 then ax, ay, aw, ah = n[1], n[2], n[3], n[4] end end
	local area = { x0 = ax * 16 + 24, y0 = ay * 16 + 30, x1 = (ax + aw) * 16 - 24, y1 = (ay + ah) * 16 - 10 }
	local c = { tipo = "chefe", time = "inimigo", x = o.x + o.width / 2, y = o.y + o.height, hw = 12, hh = 6, hp = HP, hpMax = HP,
		hurt = { w = 34, h = 34, oy = 30 }, estado = "dormindo", t = 0, fase = 1, voo = 18, ativo = false, invul = 0, zOrdem = 4 }
	c.vis = display.newGroup(); mundo.gEnt:insert(c.vis)
	c.spr = Atlas.chefe(c.vis, "pipa")
	c.spr.anchorY = 1
	c.spr.alpha = 0.85
	mundo.sombra(c, 2.6)
	mundo.chefe = c
	local F = require("ent.fabrica")

	local function anim(n) Atlas.acao(c.spr, n) end
	local function alvoJ() return mundo.jogador end

	-- barra de vida
	local barra
	local function criarBarra()
		barra = display.newGroup(); mundo.gHud:insert(barra)
		local bw = 200
		barra.x, barra.y = display.contentWidth / 2, display.screenOriginY + display.actualContentHeight - 16
		local fundo = display.newRect(barra, 0, 0, bw + 4, 8); fundo:setFillColor(0.13, 0.11, 0.18)
		fundo.strokeWidth = 1; fundo:setStrokeColor(0.25, 0.15, 0.19)
		barra.vida = display.newRect(barra, -bw / 2, 0, bw, 4); barra.vida.anchorX = 0; barra.vida:setFillColor(0.82, 0.25, 0.29)
		barra.bw = bw
		UI.texto(barra, "Pipa Carmim", 0, -14, 9, UI.cores.papel, { ax = 0.5 })
	end
	local function atualizarBarra()
		if barra then barra.vida.width = math.max(0, barra.bw * c.hp / c.hpMax) end
	end

	-- barreira que fecha o corredor durante a luta
	local porta
	local function fecharArena()
		local g = mundo.mapa:objetosDoTipo("gatilho_chefe")[1]
		if not g then return end
		porta = { tipo = "barreira", x = g.x + g.width / 2, y = g.y + 20, hw = g.width / 2, hh = 6, solido = true }
		porta.vis = display.newGroup(); mundo.gEnt:insert(porta.vis)
		porta.vis.x, porta.vis.y = porta.x, porta.y
		for i = 0, g.width / 8 - 1 do
			local r = display.newRect(porta.vis, -g.width / 2 + 4 + i * 8, -6, 7, 14)
			r:setFillColor(0.82, 0.25, 0.29); r.strokeWidth = 1; r:setStrokeColor(0.25, 0.15, 0.19)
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
		mundo.tremer(4)
		timer.performWithDelay(700, function()
			mundo.dialogo("pipa_inicio", function()
				mundo.focoCamera = nil
				c.estado, c.t = "voar", 0
				c.spr.alpha = 1
				criarBarra()
				Som.musica("chefe")
			end)
		end)
	end

	local function novoAlvo()
		c.alvo = { area.x0 + math.random() * (area.x1 - area.x0), area.y0 + math.random() * (area.y1 - area.y0) * 0.5 }
	end
	novoAlvo()

	local linha
	local function limparLinha() if linha then display.remove(linha); linha = nil end end

	local function escolherAtaque()
		local r = math.random()
		if c.fase >= 2 and r < 0.33 then
			c.estado, c.t = "aviso_chuva", 0
			anim("aviso")
			c.marcas = {}
			local j = alvoJ()
			local n = c.fase == 3 and 5 or 4
			for i = 1, n do
				local mx, my
				if i == 1 then mx, my = j.x, j.y - 4 else mx, my = area.x0 + math.random() * (area.x1 - area.x0), area.y0 + math.random() * (area.y1 - area.y0) end
				local m = mundo.fx("aviso", mx, my, { manter = true })
				m.alpha = 0.8
				c.marcas[#c.marcas + 1] = m
			end
			Som.tocar("aviso")
		elseif r < 0.62 then
			c.estado, c.t = "aviso_investida", 0
			c.repeticoes = (c.fase == 3) and 2 or 1
			anim("aviso")
			Som.tocar("aviso")
		else
			c.estado, c.t = "aviso_rajada", 0
			anim("aviso")
			Som.tocar("aviso")
		end
	end

	local function mudarFase(f)
		c.fase = f
		c.estado, c.t = "furia", 0
		c.invul = 1.3
		limparLinha()
		anim("furia")
		mundo.tremer(6)
		Som.tocar("chefe")
		mundo.aviso(f == 2 and "A Pipa Carmim se enfurece!" or "A linha está quase se soltando!")
		if f == 2 then
			for i = 1, 2 do
				local ex = (i == 1) and area.x0 + 20 or area.x1 - 20
				F.inimigo(mundo, { x = ex - 8, y = area.y1 - 20, width = 16, height = 16, properties = { tipo = "amassado" } })
				mundo.fx("poeira", ex, area.y1 - 12, { escala = 1.5 })
			end
		end
	end

	function c:atualizar(dt)
		c.t = c.t + dt
		c.invul = math.max(0, c.invul - dt)
		local j = alvoJ()
		local st = c.estado
		local alturaAlvo = 18
		if st == "dormindo" then
			alturaAlvo = 14 + math.sin(c.t * 2) * 2
		elseif st == "voar" then
			local dx, dy = c.alvo[1] - c.x, c.alvo[2] - c.y
			local l = math.sqrt(dx * dx + dy * dy)
			local vel = c.fase == 1 and 50 or 70
			if l < 4 then novoAlvo() else c.x, c.y = c.x + dx / l * vel * dt, c.y + dy / l * vel * dt end
			alturaAlvo = 18 + math.sin(c.t * 3) * 4
			anim(c.fase >= 2 and "furia" or "voo")
			if c.t > (c.fase == 1 and 2.0 or 1.4) then escolherAtaque() end
		elseif st == "aviso_investida" then
			local dx, dy = j.x - c.x, j.y - c.y
			local l = math.max(1, math.sqrt(dx * dx + dy * dy))
			c.dx, c.dy = dx / l, dy / l
			limparLinha()
			linha = display.newRect(mundo.gSombras, c.x + c.dx * 90, c.y - 4 + c.dy * 90, 180, 10)
			linha.rotation = math.deg(math.atan(dy, dx))
			linha:setFillColor(0.82, 0.25, 0.29, 0.25 + 0.25 * (math.floor(c.t * 12) % 2))
			c.spr.alpha = (math.floor(c.t * 16) % 2 == 0) and 0.6 or 1
			local tempo = c.fase == 1 and 0.85 or 0.6
			if c.t > tempo then
				limparLinha()
				c.spr.alpha = 1
				c.estado, c.t = "investida", 0
				Som.tocar("investida")
				anim("furia")
			end
			alturaAlvo = 22
		elseif st == "investida" then
			local vel = c.fase == 1 and 240 or 280
			local nx, ny = c.x + c.dx * vel * dt, c.y + c.dy * vel * dt
			local fora = nx < area.x0 - 12 or nx > area.x1 + 12 or ny < area.y0 - 16 or ny > area.y1 + 8
			if not fora then c.x, c.y = nx, ny end
			alturaAlvo = 6
			if fora or c.t > 0.75 then
				c.repeticoes = (c.repeticoes or 1) - 1
				if c.repeticoes > 0 then
					c.estado, c.t = "aviso_investida", 0.3
				else
					c.estado, c.t = "cansada", 0
					mundo.tremer(3)
					mundo.fx("poeira", c.x, c.y - 4, { escala = 2.2 })
					Som.tocar("pouso")
				end
			end
		elseif st == "cansada" then
			alturaAlvo = 2
			anim("voo")
			c.spr.rotation = math.sin(c.t * 10) * 4
			if c.t > (c.fase == 3 and 1.0 or 1.4) then c.spr.rotation = 0; c.estado, c.t = "voar", 0; novoAlvo() end
		elseif st == "aviso_rajada" then
			c.spr.alpha = (math.floor(c.t * 16) % 2 == 0) and 0.6 or 1
			if c.t > 0.6 then
				c.spr.alpha = 1
				local ondas = c.fase >= 2 and 2 or 1
				local n = c.fase == 3 and 7 or 5
				for w = 0, ondas - 1 do
					timer.performWithDelay(w * 350, function()
						if c.morto then return end
						local base = math.atan(j.y - (c.y - 24), j.x - c.x)
						for i = 0, n - 1 do
							local a = base + (i - (n - 1) / 2) * 0.32
							F.projetil(mundo, c.x, c.y - 24, math.cos(a) * 95, math.sin(a) * 95, { clip = "estilhaco", dano = 1, atravessa = true, vida = 3.5 })
						end
						Som.tocar("tiro")
					end)
				end
				c.estado, c.t = "voar", -0.4
			end
		elseif st == "aviso_chuva" then
			if c.t > 1.0 then
				for _, m in ipairs(c.marcas) do
					local mx, my = m.x, m.y
					display.remove(m)
					mundo.fx("gota", mx, my - 8, { escala = 2 })
					mundo.fx("impacto", mx, my, { escala = 1.5, cor = { 0.5, 0.4, 0.7 } })
					mundo.golpe({ x = mx, y = my, w = 30, h = 26, dano = 2, time = "inimigo", dur = 0.15 })
				end
				c.marcas = nil
				mundo.tremer(3)
				Som.tocar("explosao")
				c.estado, c.t = "voar", 0
			end
		elseif st == "furia" then
			c.spr.rotation = math.sin(c.t * 30) * 6
			if c.t > 1.3 then c.spr.rotation = 0; c.estado, c.t = "voar", 0 end
		elseif st == "morrendo" then
			c.spr.rotation = math.sin(c.t * 25) * 10
			c.spr.alpha = 1 - c.t / 2.6
			if math.floor(c.t * 8) ~= math.floor((c.t - dt) * 8) then
				mundo.fx("cor", c.x + math.random(-20, 20), c.y - 20 + math.random(-16, 16), { escala = 1.5 })
				mundo.tremer(2)
			end
			if c.t > 2.6 then c:derrotada() end
		end
		c.voo = c.voo + (alturaAlvo - c.voo) * math.min(1, dt * 6)
		c.spr.y = -c.voo + 6
		c.hurt.oy = c.voo + 14
		-- contato
		if c.ativo and j and c.estado ~= "morrendo" and c.estado ~= "intro" and c.estado ~= "dormindo" then
			local x2, y2, w2, h2 = mundo.hurtbox(j)
			if mundo.sobrepoe(c.x, c.y - c.voo * 0.5 - 10, 28, 18, x2, y2, w2, h2) then j:sofrer(c.estado == "investida" and 2 or 1, c.x, c.y) end
		end
		c.vis.x, c.vis.y = c.x, c.y
	end

	function c:sofrer(dano, fx, fy)
		if not c.ativo or c.invul > 0 or c.estado == "intro" or c.estado == "morrendo" then return false end
		if c.estado == "cansada" then dano = dano * 2 end
		c.hp = c.hp - dano
		c.invul = 0.15
		mundo.numero(tostring(dano), c.x, c.y - 44, c.estado == "cansada" and { 1, 0.5, 0.4 } or { 1, 0.9, 0.5 })
		Som.tocar("acerto")
		anim("dano")
		timer.performWithDelay(100, function() if not c.morto and c.estado ~= "morrendo" then anim(c.fase >= 2 and "furia" or "voo") end end)
		atualizarBarra()
		if c.hp <= 0 then
			c.estado, c.t = "morrendo", 0
			limparLinha()
			if c.marcas then for _, m in ipairs(c.marcas) do display.remove(m) end c.marcas = nil end
			-- some com os ajudantes
			for _, e in ipairs(mundo.ents) do if e.tipo == "inimigo" and not e.morto then e:morrer() end end
			Som.musica(nil)
			Som.tocar("chefe")
		elseif c.fase == 1 and c.hp <= HP * 0.6 then mudarFase(2)
		elseif c.fase == 2 and c.hp <= HP * 0.25 then mudarFase(3)
		end
		return true
	end

	function c:derrotada()
		c.morto, c.apagar = true, true
		mundo.chefe = nil
		if barra then display.remove(barra) end
		E.G.mortos[p.id] = true
		E.G.habilidades.vento = true
		E.G.cores.papel = true
		E.concluirMissao("pipa")
		E.G.hp = E.G.hpMax
		if porta then porta.morto, porta.apagar = true, true end
		mundo.fx("cor", c.x, c.y - 20, { escala = 3 })
		Som.tocar("cor")
		mundo.tremer(6)
		mundo.mapa:restaurarCor(c.x, c.y, function()
			mundo.aviso("O carmim voltou à Ilha do Papel!")
			E.salvar()
			timer.performWithDelay(900, function()
				mundo.dialogo("pipa_fim", function()
					Som.musica("templo")
					E.salvar()
				end)
			end)
		end)
		-- pena de vento no chão, só visual
		F.coletavel(mundo, c.x, c.y, "item", 1, "pena_grou")
	end

	function c:remover() display.remove(c.vis); display.remove(c.sombra); limparLinha(); if barra then display.remove(barra) end end

	c.vis.x, c.vis.y = c.x, c.y
	return mundo.add(c)
end
