-- Sumirê, a mensageira: andar, golpe de pincel, esquiva com invencibilidade,
-- itens, interação, dano com knockback e frames de invencibilidade.
local Atlas = require("lib.atlas")
local Input = require("lib.input")
local E = require("lib.estado")
local Itens = require("dados.itens")
local Som = require("lib.som")

local VEL = 82
local DIRS = { sul = { 0, 1 }, norte = { 0, -1 }, leste = { 1, 0 }, oeste = { -1, 0 } }

return function(mundo, x, y, dir)
	local j = { tipo = "jogador", time = "jogador", x = x, y = y, hw = 4, hh = 3, dir = dir or "sul",
		hurt = { w = 9, h = 12, oy = 7 }, estado = "livre", t = 0, invul = 0, recarga = 0, recEsq = 0, seguro = { x, y } }
	j.vis = display.newGroup(); mundo.gEnt:insert(j.vis)
	j.spr = Atlas.sprite(j.vis, "mensageira", "parada_" .. j.dir)
	j.spr.anchorY = 1; j.spr.y = 3
	mundo.sombra(j)

	local function anim(nome, reiniciar) Atlas.tocar(j.spr, nome .. "_" .. j.dir, reiniciar) end

	local function dirDe(dx, dy)
		if math.abs(dx) > math.abs(dy) then return dx > 0 and "leste" or "oeste" end
		return dy > 0 and "sul" or "norte"
	end

	--- algo interativo à frente?
	local function alvoInteracao()
		local d = DIRS[j.dir]
		local px, py = j.x + d[1] * 12, j.y - 4 + d[2] * 12
		local melhor, md = nil, 999
		for _, o in ipairs(mundo.ents) do
			if o.interagir and not o.morto and (not o.podeInteragir or o:podeInteragir()) then
				local dist = math.abs(o.x - px) + math.abs((o.y - 4) - py)
				local alcance = o.alcance or 16
				if dist < alcance + 6 and dist < md then melhor, md = o, dist end
			end
		end
		return melhor
	end

	local function golpear()
		j.estado, j.t = "golpe", 0
		anim("golpe", true)
		Som.tocar("golpe")
		local d = DIRS[j.dir]
		local rot = ({ leste = 0, sul = 90, oeste = 180, norte = 270 })[j.dir]
		local fx = mundo.fx("corte", j.x + d[1] * 10, j.y - 6 + d[2] * 9, { rot = rot })
		j.fxCorte = fx
		timer.performWithDelay(50, function()
			if j.morto or j.estado ~= "golpe" then return end
			local larg = (d[1] ~= 0) and 18 or 22
			local alt = (d[1] ~= 0) and 20 or 16
			mundo.golpe({ x = j.x + d[1] * 12, y = j.y - 6 + d[2] * 11, w = larg, h = alt, dano = E.G.dano, time = "jogador", dono = j, dur = 0.1, kb = 120,
				seguir = function() return j.x + d[1] * 12, j.y - 6 + d[2] * 11 end,
				aoAcertar = function(alvo)
					mundo.congelar(0.045)
					mundo.fx("impacto", (alvo.x + j.x + d[1] * 12) / 2, alvo.y - 8)
				end })
		end)
	end

	local function esquivar(dx, dy)
		if dx == 0 and dy == 0 then local d = DIRS[j.dir]; dx, dy = d[1], d[2] end
		local l = math.sqrt(dx * dx + dy * dy)
		j.edx, j.edy = dx / l, dy / l
		j.estado, j.t = "esquiva", 0
		j.vento = E.tem("vento")
		j.durEsq = (j.vento and 0.34 or 0.28) + (E.qtd("amuleto_vento") > 0 and 0.06 or 0)
		j.velEsq = j.vento and 235 or 195
		anim("esquiva", true)
		Som.tocar("esquiva")
		mundo.fx("poeira", j.x, j.y - 4)
	end

	local function usarItem()
		local id = E.G.rapido
		if not id or E.qtd(id) <= 0 then mundo.aviso("Nenhum item rápido. Troque com Q ou na pausa."); return end
		local it = Itens[id]
		if it.efeito == "cura" then
			if E.G.hp >= E.G.hpMax then mundo.aviso("Os corações já estão cheios.") return end
			E.G.hp = math.min(E.G.hpMax, E.G.hp + it.valor)
			E.tirar(id)
			mundo.fx("brilho", j.x, j.y - 10)
			mundo.numero("+" .. (it.valor >= 99 and "tudo" or (it.valor / 2)), j.x, j.y - 20, { 0.5, 1, 0.6 })
			Som.tocar("cura")
		elseif it.efeito == "bomba" then
			E.tirar(id)
			local d = DIRS[j.dir]
			require("ent.fabrica").bomba(mundo, j.x + d[1] * 10, j.y + d[2] * 10, d[1], d[2])
		end
		j.estado, j.t = "usar", 0
		anim("usar", true)
	end

	function j:atualizar(dt)
		j.t = j.t + dt
		j.invul = math.max(0, j.invul - dt)
		j.recarga = math.max(0, j.recarga - dt)
		j.recEsq = math.max(0, j.recEsq - dt)
		local ax, ay = Input.eixo()
		local alvo = (j.estado == "livre") and alvoInteracao() or nil
		Input.contexto(alvo ~= nil)
		j.alvo = alvo

		if j.estado == "livre" then
			if Input.pegou("pausa") then mundo.pausar() return end
			if Input.pegou("trocar") then E.proximoRapido(); local r = E.G.rapido; mundo.aviso(r and ("Item rápido: " .. Itens[r].nome) or "Sem itens usáveis") end
			if Input.pegou("golpe") then
				if alvo and system.getTimer() < (mundo.esperaInteracao or 0) then
					-- acabou de fechar um diálogo: ignora o toque
				elseif alvo then
					anim("parada")
					alvo:interagir(j)
					return
				elseif j.recarga <= 0 then
					j.recarga = 0.3
					golpear()
					return
				end
			end
			if Input.pegou("esquiva") and j.recEsq <= 0 then esquivar(ax, ay) return end
			if Input.pegou("item") then usarItem() return end
			if ax ~= 0 or ay ~= 0 then
				j.dir = dirDe(ax, ay)
				mundo.mover(j, ax * VEL * dt, ay * VEL * dt)
				anim("andar")
			else
				anim("parada")
			end
		elseif j.estado == "golpe" then
			if j.t < 0.12 then local d = DIRS[j.dir]; mundo.mover(j, d[1] * 30 * dt, d[2] * 30 * dt) end
			if j.t > 0.24 then j.estado = "livre" end
			-- golpe seguinte enfileirado (combo simples)
			if j.t > 0.16 and Input.pegou("golpe") then j.recarga = 0; j.estado = "livre"; golpear() end
		elseif j.estado == "esquiva" then
			local k = 1 - (j.t / j.durEsq) * 0.5
			local bateu, quem = mundo.mover(j, j.edx * j.velEsq * k * dt, j.edy * j.velEsq * k * dt, { fendaLivre = j.vento })
			if quem and quem.quebrarComVento and j.vento then quem:quebrarComVento() end
			if bateu and quem and quem.aoEsbarrar then quem:aoEsbarrar(j) end
			if j.t > 0.05 and math.floor(j.t * 30) % 3 == 0 then mundo.fx("poeira", j.x, j.y - 2, { escala = 0.6 }) end
			if j.t >= j.durEsq then
				j.estado = "livre"; j.recEsq = 0.28
				local tx, ty = math.floor(j.x / 16), math.floor(j.y / 16)
				if mundo.mapa:fenda(tx, ty) then j:cair() end
			end
		elseif j.estado == "usar" then
			if j.t > 0.3 then j.estado = "livre" end
		elseif j.estado == "dano" then
			mundo.mover(j, j.kbx * dt, j.kby * dt)
			j.kbx, j.kby = j.kbx * 0.85, j.kby * 0.85
			if j.t > 0.28 then j.estado = "livre" end
		elseif j.estado == "caindo" then
			j.spr.xScale = math.max(0.05, 1 - j.t * 2); j.spr.yScale = j.spr.xScale
			if j.t > 0.5 then
				j.spr.xScale, j.spr.yScale = 1, 1
				j.x, j.y = j.seguro[1], j.seguro[2]
				j.estado = "livre"
				j:sofrer(1, j.x, j.y + 1, { semKb = true })
			end
		end
		-- posição segura (para voltar de uma queda)
		if j.estado == "livre" then
			local tx, ty = math.floor(j.x / 16), math.floor(j.y / 16)
			if not mundo.mapa:fenda(tx, ty) then j.seguro = { j.x, j.y } end
		end
		-- piscar durante a invencibilidade
		j.spr.alpha = (j.invul > 0 and math.floor(j.invul * 20) % 2 == 0) and 0.25 or 1
		j.vis.x, j.vis.y = j.x, j.y
	end

	function j:cair()
		j.estado, j.t = "caindo", 0
		Som.tocar("queda")
	end

	function j:sofrer(dano, fx, fy, hb)
		if j.invul > 0 or j.estado == "morto" then return false end
		if require("lib.dev").deus then return false end
		if j.estado == "esquiva" then
			-- esquiva perfeita: atravessa o golpe
			if not j.perfeito then j.perfeito = true; mundo.numero("esquiva!", j.x, j.y - 22, { 0.7, 0.9, 1 }); timer.performWithDelay(400, function() j.perfeito = false end) end
			return false
		end
		E.G.hp = math.max(0, E.G.hp - dano)
		j.invul = 1.0
		Som.tocar("dano")
		mundo.tremer(3)
		mundo.congelar(0.07)
		require("lib.opcoes").vibrar()
		if not (hb and hb.semKb) then
			local dx, dy = j.x - fx, j.y - fy
			local l = math.max(0.01, math.sqrt(dx * dx + dy * dy))
			j.kbx, j.kby = dx / l * 170, dy / l * 170
			j.estado, j.t = "dano", 0
			anim("dano", true)
		end
		if E.G.hp <= 0 then
			j.estado = "morto"
			j.dir = "sul"
			Atlas.tocar(j.spr, "morte_sul", true)
			j.spr.alpha = 1
			Som.tocar("derrota")
			timer.performWithDelay(1200, function() mundo.fimDeJogo() end)
		end
		return true
	end

	function j:remover() display.remove(j.vis); display.remove(j.sombra) end

	return mundo.add(j)
end
