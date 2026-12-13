-- Fábrica de entidades a partir dos objetos da camada "Entidades" do tilemap.
local Atlas = require("lib.atlas")
local E = require("lib.estado")
local Itens = require("dados.itens")
local Som = require("lib.som")

local F = {}
F.jogador = require("ent.jogador")
F.inimigo = require("ent.inimigo")

local function centro(o) return o.x + o.width / 2, o.y + o.height / 2 end

-- ------------------------------------------------------------- NPC
function F.npc(mundo, o)
	local p = o.properties
	if p.flag and not E.flag(p.flag) then return end
	local x, y = o.x + 8, o.y + 13
	local n = { tipo = "npc", x = x, y = y, hw = 5, hh = 4, solido = true, dir = p.dir or "sul", id = p.id, casa = { x, y }, t = math.random() * 3 }
	n.vis = display.newGroup(); mundo.gEnt:insert(n.vis)
	n.spr = Atlas.sprite(n.vis, "moradores", p.id .. "_" .. n.dir)
	n.spr.anchorY = 1; n.spr.y = 3
	mundo.sombra(n)
	n.balao = Atlas.imagem(n.vis, "ui", "balao"); n.balao.y = -24; n.balao.isVisible = false
	function n:podeInteragir() return true end
	function n:interagir(j)
		local dx, dy = j.x - n.x, j.y - n.y
		n.dir = math.abs(dx) > math.abs(dy) and (dx > 0 and "leste" or "oeste") or (dy > 0 and "sul" or "norte")
		Atlas.tocar(n.spr, p.id .. "_" .. n.dir)
		Som.tocar("falar")
		mundo.dialogo(p.dialogo)
	end
	function n:atualizar(dt)
		n.t = n.t + dt
		local j = mundo.jogador
		n.balao.isVisible = j and j.alvo == n
		if p.vagar and n.t > 3 then
			n.t = 0
			local a = math.random() * math.pi * 2
			n.alvo = { n.casa[1] + math.cos(a) * p.vagar * 16, n.casa[2] + math.sin(a) * p.vagar * 10 }
		end
		if n.alvo and not (j and j.alvo == n) then
			local dx, dy = n.alvo[1] - n.x, n.alvo[2] - n.y
			local l = math.sqrt(dx * dx + dy * dy)
			if l < 1 then n.alvo = nil else
				local bateu = mundo.mover(n, dx / l * 20 * dt, dy / l * 20 * dt)
				if bateu then n.alvo = nil end
				local nd = math.abs(dx) > math.abs(dy) and (dx > 0 and "leste" or "oeste") or (dy > 0 and "sul" or "norte")
				if nd ~= n.dir then n.dir = nd; Atlas.tocar(n.spr, p.id .. "_" .. n.dir) end
			end
		end
		n.vis.x, n.vis.y = n.x, n.y
	end
	function n:remover() display.remove(n.vis); display.remove(n.sombra) end
	return mundo.add(n)
end

-- ------------------------------------------------------------- baú
function F.bau(mundo, o)
	local p = o.properties
	local x, y = o.x + 8, o.y + 13
	local aberto = E.G.baus[p.id] == true
	local b = { tipo = "bau", x = x, y = y, hw = 7, hh = 4, solido = true }
	b.vis = display.newGroup(); mundo.gEnt:insert(b.vis)
	b.spr = Atlas.imagem(b.vis, "efeitos", aberto and "bau_1" or "bau_0")
	b.spr.anchorY = 1; b.spr.y = 5
	function b:podeInteragir() return not aberto end
	function b:interagir(j)
		aberto = true
		E.G.baus[p.id] = true
		display.remove(b.spr)
		b.spr = Atlas.imagem(b.vis, "efeitos", "bau_1"); b.spr.anchorY = 1; b.spr.y = 5
		Som.tocar("bau")
		F.receber(mundo, p.item, p.qtd or 1, b.x, b.y - 14)
	end
	b.vis.x, b.vis.y = x, y
	function b:remover() display.remove(b.vis) end
	return mundo.add(b)
end

--- entrega um item com aviso e ícone subindo
function F.receber(mundo, item, qtd, x, y)
	qtd = qtd or 1
	if item == "moedas" then
		E.dar("moedas", qtd)
		mundo.aviso("+" .. qtd .. " moedas")
		Som.tocar("moeda")
		return
	end
	E.dar(item, qtd)
	local it = Itens[item]
	local ic = Atlas.imagem(mundo.gFx, "itens", it.icone)
	ic.x, ic.y = x, y
	transition.to(ic, { y = y - 14, time = 500, transition = easing.outBack, tag = "mundo" })
	transition.to(ic, { alpha = 0, time = 300, delay = 1200, onComplete = function() display.remove(ic) end, tag = "mundo" })
	if item == "fragmento_carmim" or item == "fragmento_verde" then
		local n = E.qtd(item)
		local verde = item == "fragmento_verde"
		mundo.aviso((verde and "Fragmento verde! (" or "Fragmento carmim! (") .. n .. "/3)")
		Som.tocar("fragmento")
		mundo.fx("cor", x, y, { escala = 1.4, cor = verde and { 0.5, 1, 0.6 } or nil })
		if n >= 3 then
			if verde then E.concluirMissao("verdes"); E.iniciarMissao("guardiao") else E.concluirMissao("fragmentos"); E.iniciarMissao("pipa") end
			timer.performWithDelay(1400, function() mundo.aviso(verde and "Três fragmentos verdes! O selo do templo vai se abrir." or "Os três fragmentos! O selo do santuário vai se abrir.") end)
		end
	else
		mundo.aviso("Obteve: " .. it.nome .. (qtd > 1 and (" x" .. qtd) or ""))
		Som.tocar("item")
	end
end

-- ------------------------------------------------------------- lanterna (save)
function F.lanterna(mundo, o)
	local x, y = o.x + 8, o.y + 13
	local l = { tipo = "lanterna", x = x, y = y, hw = 4, hh = 3, solido = true }
	l.vis = display.newGroup(); mundo.gEnt:insert(l.vis)
	l.spr = Atlas.sprite(l.vis, "efeitos", "lanterna_save")
	l.spr.anchorY = 1; l.spr.y = 5
	l.vis.x, l.vis.y = x, y
	function l:interagir(j)
		E.G.hp = E.G.hpMax
		E.G.mapa = mundo.mapa.id
		-- renasce em frente à lanterna
		E.G.spawn = "lanterna"
		E.G.lanterna = { mapa = mundo.mapa.id, x = l.x, y = l.y + 14 }
		E.salvar()
		Som.tocar("salvar")
		mundo.fx("brilho", l.x, l.y - 12)
		mundo.aviso("Corações restaurados. Progresso salvo.")
	end
	function l:remover() display.remove(l.vis) end
	return mundo.add(l)
end

-- ------------------------------------------------------------- placa
function F.placa(mundo, o)
	local x, y = o.x + 8, o.y + 12
	local s = { tipo = "placa", x = x, y = y, hw = 0, hh = 0 }
	function s:interagir() mundo.dialogo({ linhas = { { t = o.properties.texto } } }) end
	return mundo.add(s)
end

-- ------------------------------------------------------------- portas e zonas
function F.porta(mundo, o)
	local cx, cy = centro(o)
	local z = { tipo = "porta", x = cx, y = cy, w = o.width, h = o.height }
	function z:atualizar()
		local j = mundo.jogador
		if j and j.estado ~= "morto" and mundo.sobrepoe(j.x, j.y, 6, 6, z.x, z.y, z.w, z.h) then
			mundo.mudarMapa(o.properties.para, o.properties.spawn)
		end
	end
	return mundo.add(z)
end

function F.bloqueio(mundo, o)
	local p = o.properties
	if p.semFlag and E.flag(p.semFlag) then return end
	local cx, cy = centro(o)
	local b = { tipo = "bloqueio", x = cx, y = cy, hw = o.width / 2, hh = o.height / 2, solido = true, cd = 0 }
	function b:ehSolidoPara(e) return not (p.semFlag and E.flag(p.semFlag)) end
	function b:atualizar(dt)
		b.cd = math.max(0, b.cd - dt)
		local j = mundo.jogador
		if j and b.cd <= 0 and j.y < b.y + b.hh + 6 and math.abs(j.x - b.x) < b.hw and not (p.semFlag and E.flag(p.semFlag)) then
			b.cd = 4
			j.y = j.y + 4
			mundo.dialogo(p.fala)
		end
	end
	return mundo.add(b)
end

function F.selo(mundo, o)
	local p = o.properties
	local x, y = o.x + 8, o.y + 14
	local s = { tipo = "selo", x = x, y = y, hw = 8, hh = 4, solido = true }
	s.vis = display.newGroup(); mundo.gEnt:insert(s.vis)
	s.vis.x, s.vis.y = x, y
	local aberto = E.flag("selo_" .. mundo.mapa.id)
	local function desenhar()
		if s.spr then display.remove(s.spr) end
		if not aberto then s.spr = Atlas.sprite(s.vis, "efeitos", "selo_porta"); s.spr.anchorY = 1; s.spr.y = 4 end
	end
	desenhar()
	function s:ehSolidoPara() return not aberto end
	function s:podeInteragir() return not aberto end
	function s:interagir(j)
		local n = E.qtd(p.precisa)
		if n >= (p.qtd or 3) then
			E.tirar(p.precisa, p.qtd or 3)
			aberto = true
			E.marcar("selo_" .. mundo.mapa.id)
			mundo.fx("cor", s.x, s.y - 10, { escala = 2, cor = p.cor == "verde" and { 0.5, 1, 0.6 } or nil })
			mundo.tremer(4)
			Som.tocar("selo")
			mundo.aviso(p.cor == "verde" and "O selo de jade se desfez." or "O selo carmim se desfez.")
			desenhar()
			E.salvar()
		else
			mundo.dialogo({ linhas = { { t = (p.cor == "verde" and "Um selo de jade sem brilho. Há " or "Um selo de papel vermelho-acinzentado. Há ") .. (p.qtd or 3) .. " encaixes em forma de fragmento. (Você tem " .. n .. ".)" } } })
		end
	end
	function s:atualizar()
		local j = mundo.jogador
		if aberto and j and mundo.sobrepoe(j.x, j.y, 6, 6, s.x, s.y - 6, 14, 8) then mundo.mudarMapa(p.para, p.spawn) end
	end
	function s:remover() display.remove(s.vis) end
	return mundo.add(s)
end

--- barreira de vento: só o Passo de Vento a desfaz
function F.portao(mundo, o)
	local p = o.properties
	local chave = "portao_" .. (p.id or (mundo.mapa.id .. o.id))
	if E.flag(chave) then return end
	local cx, cy = centro(o)
	local b = { tipo = "portao", x = cx, y = cy + 4, hw = o.width / 2, hh = o.height / 2, solido = true, cd = 0, t = 0 }
	b.vis = display.newGroup(); mundo.gEnt:insert(b.vis)
	b.vis.x, b.vis.y = cx, cy + 4
	b.particulas = {}
	for i = 1, 6 do
		local r = display.newRect(b.vis, 0, 0, 6, 1)
		r:setFillColor(0.86, 0.94, 1, 0.8)
		b.particulas[i] = r
	end
	local fundo = display.newRect(b.vis, 0, -o.height / 2 + 4, o.width, o.height)
	fundo:setFillColor(0.7, 0.85, 1, 0.22)
	function b:atualizar(dt)
		b.t = b.t + dt
		b.cd = math.max(0, b.cd - dt)
		for i, r in ipairs(b.particulas) do
			local k = (b.t * 1.3 + i / 6) % 1
			r.x = -o.width / 2 + k * o.width
			r.y = -o.height + 4 + ((i * 7) % o.height)
			r.alpha = math.sin(k * math.pi)
		end
	end
	function b:aoEsbarrar(j)
		if b.cd > 0 then return end
		b.cd = 2
		if E.tem(p.habilidade) then return end
		mundo.aviso("Uma barreira de vento sopra forte. É preciso um Passo de Vento.")
	end
	function b:quebrarComVento()
		E.marcar(chave)
		b.morto = true; b.apagar = true
		mundo.fx("poeira", b.x, b.y - 8, { escala = 2, cor = { 0.8, 0.9, 1 } })
		mundo.tremer(2)
		Som.tocar("vento")
		mundo.aviso("A barreira de vento se desfez!")
	end
	function b:remover() display.remove(b.vis) end
	-- empurrar contra a barreira andando também avisa
	local base = b.atualizar
	function b:atualizar(dt)
		base(b, dt)
		local j = mundo.jogador
		if j and j.estado == "livre" and math.abs(j.x - b.x) < b.hw + j.hw + 1 and math.abs(j.y - b.y) < b.hh + j.hh + 1 then b:aoEsbarrar(j) end
	end
	return mundo.add(b)
end

-- ------------------------------------------------------------- coletáveis
--- tipo: "moeda" | "coracao" | "item"
function F.coletavel(mundo, x, y, tipo, valor, item)
	local c = { tipo = "coletavel", x = x, y = y, hw = 3, hh = 3, t = 0, vy = -60 - math.random() * 30, z = 0 }
	c.vx = (math.random() - 0.5) * 50
	c.vis = display.newGroup(); mundo.gEnt:insert(c.vis)
	if tipo == "item" then c.spr = Atlas.imagem(c.vis, "itens", Itens[item].icone)
	else c.spr = Atlas.sprite(c.vis, "efeitos", tipo == "moeda" and "moeda" or "coracao"); c.spr.xScale, c.spr.yScale = 0.8, 0.8 end
	c.spr.anchorY = 1
	function c:atualizar(dt)
		c.t = c.t + dt
		if c.z < 0 or c.vy < 0 then
			c.vy = c.vy + 300 * dt
			c.z = math.min(0, c.z + c.vy * dt)
			mundo.mover(c, c.vx * dt, 0, { ignorarEnts = true })
		end
		local j = mundo.jogador
		if j and j.estado ~= "morto" and c.t > 0.35 then
			local dx, dy = j.x - c.x, (j.y - 4) - c.y
			local d = math.sqrt(dx * dx + dy * dy)
			if d < 28 then c.x, c.y = c.x + dx * dt * 6, c.y + dy * dt * 6 end
			if d < 8 then
				c.morto, c.apagar = true, true
				if tipo == "moeda" then E.dar("moedas", valor or 1); Som.tocar("moeda")
				elseif tipo == "coracao" then E.G.hp = math.min(E.G.hpMax, E.G.hp + (valor or 2)); Som.tocar("cura")
				else F.receber(mundo, item, valor or 1, c.x, c.y - 10) end
			end
		end
		if c.t > 12 and tipo ~= "item" then c.spr.alpha = (math.floor(c.t * 10) % 2) == 0 and 0.3 or 1 end
		if c.t > 15 and tipo ~= "item" then c.morto, c.apagar = true, true end
		c.vis.x, c.vis.y = c.x, c.y + c.z + math.sin(c.t * 5) * 1
	end
	function c:remover() display.remove(c.vis) end
	return mundo.add(c)
end

-- ------------------------------------------------------------- projéteis e bomba
function F.projetil(mundo, x, y, vx, vy, opts)
	opts = opts or {}
	local pr = { tipo = "projetil", x = x, y = y, hw = 2, hh = 2, t = 0, zOrdem = 6 }
	pr.vis = display.newGroup(); mundo.gEnt:insert(pr.vis)
	pr.spr = Atlas.sprite(pr.vis, "efeitos", opts.clip or "gota")
	pr.spr.xScale, pr.spr.yScale = opts.escala or 0.8, opts.escala or 0.8
	local hb = mundo.golpe({ x = x, y = y, w = 8, h = 8, dano = opts.dano or 1, time = opts.time or "inimigo", dono = pr, dur = 99,
		seguir = function() return pr.x, pr.y end, aoAcertar = function() pr.morto, pr.apagar = true, true end })
	function pr:atualizar(dt)
		pr.t = pr.t + dt
		pr.x, pr.y = pr.x + vx * dt, pr.y + vy * dt
		local tx, ty = math.floor(pr.x / 16), math.floor((pr.y + 6) / 16)
		if pr.t > (opts.vida or 3) or (not opts.atravessa and mundo.mapa:solido(tx, ty) and not mundo.mapa:fenda(tx, ty) and pr.t > 0.08) then
			pr.morto, pr.apagar = true, true
			mundo.fx("impacto", pr.x, pr.y, { escala = 0.5 })
		end
		pr.vis.x, pr.vis.y = pr.x, pr.y
	end
	function pr:remover() display.remove(pr.vis); hb.dur = 0 end
	return mundo.add(pr)
end

function F.bomba(mundo, x, y, dx, dy)
	local b = { tipo = "bomba", x = x, y = y, hw = 3, hh = 3, t = 0, vx = dx * 90, vy = dy * 90 }
	b.vis = display.newGroup(); mundo.gEnt:insert(b.vis)
	b.spr = Atlas.imagem(b.vis, "itens", "bomba_tinta"); b.spr.anchorY = 1
	Som.tocar("esquiva")
	function b:atualizar(dt)
		b.t = b.t + dt
		mundo.mover(b, b.vx * dt, b.vy * dt, { ignorarEnts = true })
		b.vx, b.vy = b.vx * 0.9, b.vy * 0.9
		b.spr.alpha = (b.t > 0.5 and math.floor(b.t * 14) % 2 == 0) and 0.4 or 1
		if b.t > 1.0 then
			b.morto, b.apagar = true, true
			mundo.golpe({ x = b.x, y = b.y - 4, w = 48, h = 44, dano = 3, time = "jogador", dur = 0.12, kb = 200, bomba = true })
			-- a bomba também pode ferir a mensageira
			mundo.golpe({ x = b.x, y = b.y - 4, w = 30, h = 26, dano = 1, time = "neutro", dur = 0.1 })
			for i = 0, 5 do local a = i * math.pi / 3; mundo.fx("gota", b.x + math.cos(a) * 14, b.y - 4 + math.sin(a) * 10, { escala = 1.2 }) end
			mundo.fx("impacto", b.x, b.y - 4, { escala = 2 })
			mundo.tremer(5)
			Som.tocar("explosao")
		end
		b.vis.x, b.vis.y = b.x, b.y
	end
	function b:remover() display.remove(b.vis) end
	return mundo.add(b)
end

-- ------------------------------------------------------------- chefe
function F.chefe(mundo, o)
	local p = o.properties
	if E.G.mortos[p.id] then return end
	if p.tipo == "guardiao" then return require("ent.chefe_guardiao")(mundo, o) end
	return require("ent.chefe_pipa")(mundo, o)
end

-- ------------------------------------------------------------- travessias e obstáculos
--- barco entre ilhas (precisaFlag opcional)
function F.barco(mundo, o)
	local p = o.properties
	local b = { tipo = "barco", x = o.x + 8, y = o.y + 12, hw = 6, hh = 4, alcance = 22 }
	function b:interagir(j)
		if p.precisaFlag and not E.flag(p.precisaFlag) then
			mundo.dialogo({ linhas = { { t = "O barco do Seu Nori. Sem vento bom, ninguém se arrisca no mar." } } })
			return
		end
		Som.tocar("confirmar")
		mundo.dialogo({ linhas = { { q = "pescador", h = "feliz", t = p.para == "vila" and "De volta à Vila Dobradura? Segura firme!" or "Rumo à Ilha do Bambu! Segura firme!" } } }, function()
			mundo.mudarMapa(p.para, p.spawn, true)
		end)
	end
	return mundo.add(b)
end

--- touceira de bambu: só o Corte de Jade derruba
function F.moita(mundo, o)
	local p = o.properties
	local chave = "moita_" .. (p.id or o.id)
	if E.flag(chave) then return end
	local m = { tipo = "moita", time = "obstaculo", x = o.x + o.width / 2, y = o.y + o.height - 4, hw = o.width / 2, hh = o.height / 2 - 2, solido = true, cd = 0,
		hurt = { w = o.width, h = o.height, oy = o.height / 2 - 2 } }
	m.vis = display.newGroup(); mundo.gEnt:insert(m.vis)
	for i = 0, o.height / 16 - 1 do
		local s = Atlas.imagem(m.vis, "efeitos", "moita_0"); s.anchorY = 1; s.y = 4 - i * 14
	end
	m.vis.x, m.vis.y = m.x, m.y
	function m:sofrer(dano, fx, fy, hb)
		if not E.tem(p.habilidade or "jade") then
			if hb and hb.time == "jogador" and m.cd <= 0 then m.cd = 1.5; mundo.aviso("O bambu é duro demais para o pincel. (Corte de Jade)"); Som.tocar("erro") end
			return false
		end
		E.marcar(chave)
		m.morto, m.apagar = true, true
		mundo.fx("poeira", m.x, m.y - 8, { escala = 1.6, cor = { 0.6, 1, 0.6 } })
		for i = 1, 3 do mundo.fx("papel_voando", m.x + math.random(-6, 6), m.y - 10 - i * 4, { cor = { 0.5, 0.9, 0.5 } }) end
		Som.tocar("golpe")
		mundo.aviso("A touceira caiu!")
		return true
	end
	function m:atualizar(dt) m.cd = math.max(0, m.cd - dt) end
	function m:remover() display.remove(m.vis) end
	return mundo.add(m)
end

--- parede rachada: só uma bomba de tinta derruba
function F.rachadura(mundo, o)
	local p = o.properties
	local chave = "rachadura_" .. (p.id or o.id)
	if E.flag(chave) then return end
	local r = { tipo = "rachadura", time = "obstaculo", x = o.x + o.width / 2, y = o.y + o.height - 4, hw = o.width / 2, hh = o.height / 2 - 2, solido = true, cd = 0,
		hurt = { w = o.width + 4, h = o.height, oy = o.height / 2 - 2 } }
	r.vis = display.newGroup(); mundo.gEnt:insert(r.vis)
	for i = 0, o.height / 16 - 1 do
		local s = Atlas.imagem(r.vis, "efeitos", "rachadura_0"); s.anchorY = 1; s.y = 6 - i * 16
	end
	r.vis.x, r.vis.y = r.x, r.y
	function r:sofrer(dano, fx, fy, hb)
		if not (hb and hb.bomba) then
			if hb and hb.time == "jogador" and r.cd <= 0 then r.cd = 1.5; mundo.aviso("A parede está rachada... uma bomba de tinta resolveria."); Som.tocar("erro") end
			return false
		end
		E.marcar(chave)
		r.morto, r.apagar = true, true
		mundo.fx("poeira", r.x, r.y - 10, { escala = 2.2 })
		mundo.tremer(5)
		Som.tocar("explosao")
		mundo.aviso("A parede desabou!")
		return true
	end
	function r:atualizar(dt) r.cd = math.max(0, r.cd - dt) end
	function r:remover() display.remove(r.vis) end
	return mundo.add(r)
end

function F.gatilho_chefe(mundo, o)
	local p = o.properties
	if E.G.mortos[p.chefe] then return end
	local cx, cy = centro(o)
	local g = { tipo = "gatilho", x = cx, y = cy }
	function g:atualizar()
		local j = mundo.jogador
		if j and j.y < g.y - 6 and mundo.chefe and not mundo.chefe.ativo then
			g.morto, g.apagar = true, true
			mundo.chefe:despertar(o)
		end
	end
	return mundo.add(g)
end

function F.spawn() end

-- ------------------------------------------------------------- despacho
function F.criar(mundo, o)
	local fn = F[o.type]
	if not fn then return end
	if o.type == "jogador" then return end
	return fn(mundo, o)
end

return F
