-- Núcleo do mundo: entidades, movimento com colisão, hitbox/hurtbox,
-- câmera com limites, efeitos e troca de mapa. Usado pela cena cenas/mundo.lua.
local Atlas = require("lib.atlas")
local Mapa = require("lib.mapa")
local E = require("lib.estado")
local UI = require("lib.ui")

local M = {}
local W, H = display.contentWidth, display.contentHeight

M.ents = {}
M.hitboxes = {}
M.tempo = 0
M.tremor = 0

-- ------------------------------------------------------------- grupos
function M.iniciar(view)
	M.view = view
	M.raiz = display.newGroup(); view:insert(M.raiz)
	M.gChao = display.newGroup(); M.raiz:insert(M.gChao)
	M.gSombras = display.newGroup(); M.raiz:insert(M.gSombras)
	M.gEnt = display.newGroup(); M.raiz:insert(M.gEnt)
	M.gAcima = display.newGroup(); M.raiz:insert(M.gAcima)
	M.gFx = display.newGroup(); M.raiz:insert(M.gFx)
	M.gHud = display.newGroup(); view:insert(M.gHud)
	M.gUI = display.newGroup(); view:insert(M.gUI)
	M.veu = display.newRect(view, W / 2, H / 2, display.actualContentWidth + 4, display.actualContentHeight + 4)
	M.veu:setFillColor(0.08, 0.06, 0.1); M.veu.alpha = 0
	UI.mundo = M
end

function M.limparMapa()
	for i = #M.ents, 1, -1 do local e = M.ents[i]; if e.remover then e:remover() end end
	M.ents, M.hitboxes = {}, {}
	for _, g in ipairs({ M.gChao, M.gSombras, M.gEnt, M.gAcima, M.gFx }) do
		for i = g.numChildren, 1, -1 do g[i]:removeSelf() end
	end
	transition.cancel("mundo")
	M.chefe = nil
end

-- ------------------------------------------------------------- entidades
function M.add(e)
	M.ents[#M.ents + 1] = e
	e.mundo = M
	return e
end

function M.sombra(e, larg)
	local s = Atlas.imagem(M.gSombras, "efeitos", "sombra_0")
	s.alpha = 0.35
	s.xScale = (larg or 1)
	e.sombra = s
	return s
end

--- caixas sólidas de entidades (portões, baús, NPCs...) que bloqueiam o movimento
local function bloqueiaEnt(e, x, y)
	for _, o in ipairs(M.ents) do
		if o ~= e and o.solido and not o.morto and (not o.ehSolidoPara or o:ehSolidoPara(e)) then
			if math.abs(x - o.x) < (e.hw + o.hw) and math.abs(y - o.y) < (e.hh + o.hh) then return o end
		end
	end
	return nil
end
M.bloqueiaEnt = bloqueiaEnt

--- move com colisão por eixo; retorna true se bateu em algo
function M.mover(e, dx, dy, opts)
	opts = opts or {}
	local mapa = M.mapa
	local bateu, quem = false, nil
	local function livre(x, y)
		if not opts.atravessa and mapa:caixaSolida(x, y, e.hw, e.hh, opts.fendaLivre) then return false end
		if opts.voa and (x - e.hw < 0 or y - e.hh < 0 or x + e.hw > mapa.pw or y + e.hh > mapa.ph) then return false end
		if not opts.ignorarEnts then
			local o = bloqueiaEnt(e, x, y)
			if o then quem = o; return false end
		end
		return true
	end
	-- passos de no máximo 4 px para não atravessar paredes
	local passos = math.max(1, math.ceil(math.max(math.abs(dx), math.abs(dy)) / 4))
	local sx, sy = dx / passos, dy / passos
	for _ = 1, passos do
		if sx ~= 0 then
			if livre(e.x + sx, e.y) then e.x = e.x + sx else bateu = true; sx = 0 end
		end
		if sy ~= 0 then
			if livre(e.x, e.y + sy) then e.y = e.y + sy else bateu = true; sy = 0 end
		end
	end
	return bateu, quem
end

-- ------------------------------------------------------------- combate
--- hitbox: { x, y, w, h (centro), dano, time, dono, dur, kb, efeito }
function M.golpe(hb)
	hb.atingidos = {}
	hb.dur = hb.dur or 0.1
	M.hitboxes[#M.hitboxes + 1] = hb
	return hb
end

local function sobrepoe(ax, ay, aw, ah, bx, by, bw, bh)
	return math.abs(ax - bx) * 2 < (aw + bw) and math.abs(ay - by) * 2 < (ah + bh)
end
M.sobrepoe = sobrepoe

function M.hurtbox(e)
	local hb = e.hurt
	if not hb then return nil end
	return e.x, e.y - (hb.oy or 0), hb.w, hb.h
end

local function processarHitboxes(dt)
	for i = #M.hitboxes, 1, -1 do
		local hb = M.hitboxes[i]
		if hb.seguir then hb.x, hb.y = hb.seguir() end
		for _, e in ipairs(M.ents) do
			if e.hurt and not e.morto and e.time and e.time ~= hb.time and not hb.atingidos[e] and e.sofrer then
				local x, y, w, h = M.hurtbox(e)
				if sobrepoe(hb.x, hb.y, hb.w, hb.h, x, y, w, h) then
					hb.atingidos[e] = true
					if e:sofrer(hb.dano, hb.x, hb.y, hb) and hb.aoAcertar then hb.aoAcertar(e) end
				end
			end
		end
		hb.dur = hb.dur - dt
		if hb.dur <= 0 or (hb.dono and hb.dono.morto and not hb.persistente) then table.remove(M.hitboxes, i) end
	end
end

-- ------------------------------------------------------------- efeitos
function M.fx(clip, x, y, opts)
	opts = opts or {}
	local s = Atlas.sprite(M.gFx, "efeitos", clip)
	s.x, s.y = x, y
	s.rotation = opts.rot or 0
	s.xScale, s.yScale = opts.escala or 1, opts.escala or 1
	if opts.cor then s:setFillColor(table.unpack(opts.cor)) end
	if not opts.manter then
		s:addEventListener("sprite", function(ev) if ev.phase == "ended" then display.remove(s) end end)
		-- clipes em loop (gota, brilho...) somem sozinhos
		timer.performWithDelay(opts.vida or 700, function() if s.removeSelf then transition.to(s, { alpha = 0, time = 200, onComplete = function() display.remove(s) end }) end end)
	end
	return s
end

function M.numero(txt, x, y, cor)
	local t = UI.texto(M.gFx, txt, x, y, 9, cor or UI.cores.papel, { ax = 0.5, ay = 0.5 })
	transition.to(t, { y = y - 14, alpha = 0, time = 650, transition = easing.outQuad, onComplete = function() display.remove(t) end, tag = "mundo" })
end

function M.tremer(f) M.tremor = math.max(M.tremor, f or 3) end
function M.congelar(s) M.pausaImpacto = math.max(M.pausaImpacto or 0, s or 0.05) end

-- ------------------------------------------------------------- câmera
function M.camera(dt)
	local j = M.jogador
	if not j then return end
	local mapa = M.mapa
	local vw, vh = display.actualContentWidth, display.actualContentHeight
	local alvoX, alvoY = j.x - vw / 2, j.y - 8 - vh / 2
	if M.focoCamera then alvoX, alvoY = M.focoCamera.x - vw / 2, M.focoCamera.y - vh / 2
	elseif M.chefe and M.chefe.ativo and not M.chefe.morto then
		-- luta: enquadra a mensageira e a chefe
		local c = M.chefe
		alvoX = j.x * 0.6 + c.x * 0.4 - vw / 2
		alvoY = (j.y - 8) * 0.6 + (c.y - 30) * 0.4 - vh / 2
	end
	M.cx = M.cx and (M.cx + (alvoX - M.cx) * math.min(1, dt * 8)) or alvoX
	M.cy = M.cy and (M.cy + (alvoY - M.cy) * math.min(1, dt * 8)) or alvoY
	-- limites do mapa (centraliza se o mapa for menor que a tela)
	local cx, cy = M.cx, M.cy
	if mapa.pw <= vw then cx = (mapa.pw - vw) / 2 else cx = math.max(0, math.min(mapa.pw - vw, cx)) end
	if mapa.ph <= vh then cy = (mapa.ph - vh) / 2 else cy = math.max(0, math.min(mapa.ph - vh, cy)) end
	M.cx, M.cy = cx, cy
	local tx, ty = 0, 0
	if M.tremor > 0 then
		tx, ty = (math.random() - 0.5) * M.tremor * 2, (math.random() - 0.5) * M.tremor * 2
		M.tremor = math.max(0, M.tremor - dt * 20)
	end
	M.raiz.x = math.floor(display.screenOriginX - cx + tx + 0.5)
	M.raiz.y = math.floor(display.screenOriginY - cy + ty + 0.5)
	mapa:cullar(cx, cy, vw, vh)
end

-- ------------------------------------------------------------- laço
local function ordenar()
	-- ordenação por y (inserção; poucas entidades)
	local lista = {}
	for _, e in ipairs(M.ents) do if e.vis and not e.morto then lista[#lista + 1] = e end end
	table.sort(lista, function(a, b) return (a.y + (a.zOrdem or 0)) < (b.y + (b.zOrdem or 0)) end)
	for _, e in ipairs(lista) do e.vis:toFront() end
end

function M.atualizar(dt)
	if M.pausaImpacto and M.pausaImpacto > 0 then
		M.pausaImpacto = M.pausaImpacto - dt
		M.camera(dt)
		return
	end
	M.tempo = M.tempo + dt
	local lista = { table.unpack(M.ents) }
	for _, e in ipairs(lista) do
		if not e.morto and e.atualizar then e:atualizar(dt) end
	end
	processarHitboxes(dt)
	for i = #M.ents, 1, -1 do
		local e = M.ents[i]
		if e.morto and e.apagar then
			if e.remover then e:remover() end
			table.remove(M.ents, i)
		end
	end
	for _, e in ipairs(M.ents) do
		if e.sombra and e.vis then e.sombra.x, e.sombra.y = e.x, e.y - 10 + (e.sombraOy or 0); e.sombra.isVisible = e.vis.isVisible and not e.morto end
	end
	ordenar()
	M.camera(dt)
end

-- ------------------------------------------------------------- mapas
local Ent = nil
function M.carregarMapa(id, spawnId)
	Ent = Ent or require("ent.fabrica")
	M.limparMapa()
	local mapa = Mapa.carregar(id)
	M.mapa = mapa
	if mapa.props.interior then display.setDefault("background", 0.1, 0.08, 0.14) else display.setDefault("background", 0.36, 0.61, 0.84) end
	local ilha = mapa.props.ilha
	mapa:construir({ chao = M.gChao, acima = M.gAcima }, (not ilha) or E.G.cores[ilha] == true)
	E.G.mapa, E.G.spawn = id, spawnId
	E.G.visitados = E.G.visitados or {}
	E.G.visitados[id] = true
	local x, y, dir = mapa:spawn(spawnId)
	local L = E.G.lanterna
	if spawnId == "lanterna" and L and L.mapa == id then x, y, dir = L.x, L.y, "sul" end
	M.jogador = Ent.jogador(M, x, y, dir)
	for _, o in ipairs(mapa.objetos) do Ent.criar(M, o) end
	M.cx, M.cy = nil, nil
	M.camera(1)
	UI.nomeMapa(mapa.props.nome or id)
	if not M.chefe or E.G.mortos[M.chefe.id or ""] then require("lib.som").musica(mapa.props.musica) end
end

function M.mudarMapa(para, spawn, viagem)
	if M.trocando then return end
	M.trocando = true
	local legenda
	transition.to(M.veu, { alpha = 1, time = viagem and 600 or 220, onComplete = function()
		if viagem then
			-- travessia de barco: um respiro com o nome do destino
			legenda = UI.texto(M.view, "Atravessando o mar de papel...", W / 2, H / 2, 12, UI.cores.papel, { ax = 0.5, ay = 0.5 })
			require("lib.som").tocar("vento")
		end
		timer.performWithDelay(viagem and 1400 or 1, function()
			display.remove(legenda)
			M.carregarMapa(para, spawn)
			E.salvar() -- autosave a cada troca de mapa
			transition.to(M.veu, { alpha = 0, time = viagem and 600 or 260, onComplete = function() M.trocando = false end })
		end)
	end })
end

function M.aviso(t) UI.aviso(t) end
function M.abrirLoja(id) require("lib.loja").abrir(M.gUI, id) end
function M.dialogo(id, aoFim) return UI.dialogo(M.gUI, id, aoFim) end

return M
