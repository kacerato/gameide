-- Inimigos: patrulha/vagar, perseguição, ataque telegrafado e knockback.
-- Estados: patrulha -> perseguir -> aviso -> atacar -> recuar (e dano/morto)
local Atlas = require("lib.atlas")
local E = require("lib.estado")
local Dados = require("dados.inimigos")
local Som = require("lib.som")

local function dist(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2) end

return function(mundo, obj)
	local p = obj.properties or {}
	local d = Dados[p.tipo]
	assert(d, "tipo de inimigo desconhecido: " .. tostring(p.tipo))
	if p.id and E.G.mortos[p.id] then return nil end
	local esc = d.escala or 1
	local x0, y0 = obj.x + obj.width / 2, obj.y + obj.height - 3
	local e = { tipo = "inimigo", time = "inimigo", d = d, x = x0, y = y0, hw = 5 * esc, hh = 3 * esc, hp = d.hp, hpMax = d.hp,
		hurt = { w = 12 * esc, h = 12 * esc, oy = 7 * esc }, estado = "patrulha", t = 0, rec = math.random() * 1.0, invul = 0,
		casa = { x0, y0 }, alvoP = nil, id = p.id, drop = p.drop }
	e.contato = d.dano
	e.voa = d.voa
	if p.patrulha then
		e.pontos = {}
		for px, py in tostring(p.patrulha):gmatch("(%-?%d+),(%-?%d+)") do e.pontos[#e.pontos + 1] = { tonumber(px) * 16 + 8, tonumber(py) * 16 + 12 } end
		e.ip = 1
	end
	e.vis = display.newGroup(); mundo.gEnt:insert(e.vis)
	e.spr = Atlas.inimigo(e.vis, d.base or d.sprite)
	e.spr.anchorY = 1; e.spr.y = 3
	e.spr.xScale, e.spr.yScale = esc, esc
	if d.cor then e.spr:setFillColor(table.unpack(d.cor)) end
	if e.voa then e.spr.y = -4; e.sombraOy = 4 end
	mundo.sombra(e, esc)
	local aviso = Atlas.imagem(e.vis, "ui", "exclamacao")
	aviso.y = -18 * esc - (e.voa and 6 or 0); aviso.isVisible = false
	e.marcaAviso = aviso

	local function virar(dx) if dx ~= 0 and d.sprite ~= "amassado" then e.spr.xScale = (dx < 0 and -1 or 1) * esc end end
	local function anim(atk) Atlas.acao(e.spr, atk and "ataque" or "andar") end
	local opts = { voa = e.voa, atravessa = e.voa }
	local function andarPara(tx, ty, vel, dt)
		local dx, dy = tx - e.x, ty - e.y
		local l = math.sqrt(dx * dx + dy * dy)
		if l < 1 then return true end
		virar(dx)
		local bateu = mundo.mover(e, dx / l * vel * dt, dy / l * vel * dt, opts)
		return bateu
	end

	local linhaAviso = nil
	local function limparAviso()
		aviso.isVisible = false
		e.spr.alpha = 1
		if linhaAviso then display.remove(linhaAviso); linhaAviso = nil end
	end

	local function iniciarAtaque(j)
		e.estado, e.t = "aviso", 0
		e.ax, e.ay = j.x, j.y
		aviso.isVisible = true
		anim(true)
		Som.tocar("aviso")
		if d.ataque == "mergulho" or d.ataque == "pulo" then
			local dx, dy = j.x - e.x, j.y - e.y
			local l = math.max(1, math.sqrt(dx * dx + dy * dy))
			local comp = (d.ataque == "mergulho") and 90 or 40
			linhaAviso = display.newRect(mundo.gSombras, e.x + dx / l * comp / 2, e.y - 4 + dy / l * comp / 2, comp, 3)
			linhaAviso.rotation = math.deg(math.atan(dy, dx))
			linhaAviso:setFillColor(0.82, 0.25, 0.29, 0.5)
		end
	end

	local function atacar()
		limparAviso()
		e.estado, e.t = "atacar", 0
		local j = mundo.jogador
		local dx, dy = e.ax - e.x, e.ay - e.y
		local l = math.max(1, math.sqrt(dx * dx + dy * dy))
		e.dx, e.dy = dx / l, dy / l
		virar(dx)
		local F = require("ent.fabrica")
		if d.ataque == "tiro" then
			F.projetil(mundo, e.x, e.y - 8, e.dx * 95, e.dy * 95, { clip = "gota", dano = d.dano })
			Som.tocar("tiro")
		elseif d.ataque == "rajada" then
			local n = (e.fase or 0) + 4
			local base = math.random() * math.pi
			for i = 0, n * 2 - 1 do
				local a = base + i * math.pi / n
				F.projetil(mundo, e.x, e.y - 10, math.cos(a) * 70, math.sin(a) * 70, { clip = "estilhaco", dano = d.dano, escala = 0.7 })
			end
			Som.tocar("tiro")
		elseif d.ataque == "estocada" then
			mundo.golpe({ x = e.x + e.dx * 16 * esc, y = e.y - 6 + e.dy * 12, w = 20 * esc, h = 14 * esc, dano = d.dano, time = "inimigo", dono = e, dur = 0.22,
				seguir = function() return e.x + e.dx * 16 * esc, e.y - 6 + e.dy * 12 end })
			Som.tocar("golpe_inimigo")
		else
			Som.tocar("golpe_inimigo")
		end
	end

	function e:atualizar(dt)
		local j = mundo.jogador
		e.t = e.t + dt
		e.rec = math.max(0, e.rec - dt)
		e.invul = math.max(0, e.invul - dt)
		local dj = (j and j.estado ~= "morto") and dist(e, j) or 9999
		local st = e.estado
		if st == "patrulha" then
			anim(false)
			if dj < d.visao * (e.irritado and 1.6 or 1) then e.estado = "perseguir"
			elseif e.pontos then
				local alvo = e.pontos[e.ip]
				if andarPara(alvo[1], alvo[2], d.vel * 0.6, dt) or dist(e, { x = alvo[1], y = alvo[2] }) < 3 then e.ip = e.ip % #e.pontos + 1 end
			else
				if not e.alvoP or e.t > 2.2 then
					e.t = 0
					local a = math.random() * math.pi * 2
					e.alvoP = { e.casa[1] + math.cos(a) * 30, e.casa[2] + math.sin(a) * 24 }
					if math.random() < 0.35 then e.alvoP = { e.x, e.y } end
				end
				if andarPara(e.alvoP[1], e.alvoP[2], d.vel * 0.5, dt) then e.alvoP = { e.x, e.y } end
			end
		elseif st == "perseguir" then
			anim(false)
			if dj > d.visao * 2 then e.estado = "patrulha"; e.irritado = false
			elseif dj < d.alcance and e.rec <= 0 then iniciarAtaque(j)
			elseif d.ia == "distancia" and dj < d.alcance * 0.6 then
				andarPara(e.x - (j.x - e.x), e.y - (j.y - e.y), d.vel, dt)
			elseif d.ia == "distancia" and dj < d.alcance then
				-- parado mirando
			else
				andarPara(j.x, j.y, d.vel, dt)
			end
		elseif st == "aviso" then
			e.spr.alpha = (math.floor(e.t * 16) % 2 == 0) and 0.55 or 1
			if d.ataque == "tiro" or d.ataque == "estocada" or d.ataque == "corte" then e.ax, e.ay = j.x, j.y end
			if e.t >= d.aviso then atacar() end
		elseif st == "atacar" then
			local fim = 0.3
			if d.ataque == "pulo" then
				mundo.mover(e, e.dx * 140 * dt, e.dy * 140 * dt, opts); fim = 0.3
			elseif d.ataque == "mergulho" then
				mundo.mover(e, e.dx * 190 * dt, e.dy * 190 * dt, opts); fim = 0.5
			elseif d.ataque == "corte" then
				mundo.mover(e, e.dx * 170 * dt, e.dy * 170 * dt, opts); fim = 0.22
			elseif d.ataque == "estocada" then
				if e.t < 0.12 then mundo.mover(e, e.dx * 110 * dt, e.dy * 110 * dt, opts) end
				fim = 0.35
			end
			if e.t >= fim then e.estado, e.t = "recuar", 0; e.rec = d.recarga end
		elseif st == "recuar" then
			anim(false)
			if j and e.t < 0.35 then andarPara(e.x - (j.x - e.x), e.y - (j.y - e.y), d.vel * 0.8, dt) end
			if e.t > 0.7 then e.estado = "perseguir" end
		elseif st == "dano" then
			mundo.mover(e, e.kbx * dt, e.kby * dt, opts)
			e.kbx, e.kby = e.kbx * 0.82, e.kby * 0.82
			e.spr.alpha = (math.floor(e.t * 24) % 2 == 0) and 0.3 or 1
			if e.t > 0.25 then e.spr.alpha = 1; e.estado = "perseguir"; e.irritado = true end
		end
		-- dano por contato (não durante dano)
		if j and e.contato and st ~= "dano" and st ~= "aviso" and j.hurt then
			local x, y, w, h = mundo.hurtbox(e)
			local x2, y2, w2, h2 = mundo.hurtbox(j)
			if mundo.sobrepoe(x, y, w * 0.7, h * 0.7, x2, y2, w2, h2) then
				-- fora do ataque, encostar só fere se o inimigo estiver avançando; depois ele recua
				if (st == "atacar" or st == "perseguir") and j:sofrer(e.contato, e.x, e.y) then
					e.estado, e.t = "recuar", 0
					e.rec = math.max(e.rec, d.recarga)
				end
			end
		end
		e.vis.x, e.vis.y = e.x, e.y
	end

	function e:sofrer(dano, fx, fy, hb)
		if e.invul > 0 then return false end
		e.hp = e.hp - dano
		e.invul = 0.12
		limparAviso()
		mundo.numero(tostring(dano), e.x, e.y - 18, { 1, 0.9, 0.5 })
		Som.tocar("acerto")
		if e.hp <= 0 then e:morrer() return true end
		local dx, dy = e.x - fx, e.y - fy
		local l = math.max(0.01, math.sqrt(dx * dx + dy * dy))
		local kb = (hb and hb.kb or 100) / (d.escala or 1)
		e.kbx, e.kby = dx / l * kb, dy / l * kb
		e.estado, e.t = "dano", 0
		e.rec = math.max(e.rec, 0.4)
		return true
	end

	function e:morrer()
		e.morto = true
		limparAviso()
		mundo.fx("poeira", e.x, e.y - 6, { escala = 1.4 * esc })
		mundo.fx("papel_voando", e.x, e.y - 8)
		Som.tocar("derrotado")
		mundo.tremer(1.5)
		if e.id then E.G.mortos[e.id] = true end
		local F = require("ent.fabrica")
		local m = d.moedas or { 1, 2 }
		local n = math.random(m[1], m[2])
		for i = 1, math.min(n, 6) do F.coletavel(mundo, e.x + math.random(-6, 6), e.y + math.random(-4, 4), "moeda", math.ceil(n / math.min(n, 6))) end
		local chanceCor = E.qtd("amuleto_folha") > 0 and 0.35 or 0.18
		if math.random() < chanceCor then F.coletavel(mundo, e.x, e.y + 2, "coracao", 2) end
		if d.drop and math.random() < (d.chanceDrop or 1) then F.coletavel(mundo, e.x, e.y, "item", 1, d.drop) end
		if e.drop then F.coletavel(mundo, e.x, e.y - 2, "item", 1, e.drop) end
		e.apagar = true
	end

	function e:remover() display.remove(e.vis); display.remove(e.sombra); limparAviso() end

	return mundo.add(e)
end
