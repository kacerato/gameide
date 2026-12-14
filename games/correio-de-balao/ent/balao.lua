-- O balão do carteiro: calor (0..1) sobe quando o dedo segura e cai quando solta.
-- A física vertical é própria (resposta previsível ao toque); pacotes e caixas usam o motor de física.
local Atlas = require("lib.atlas")
local Perfil = require("lib.perfil")

local M = {}

M.TETO, M.CHAO = 30, 222       -- limites do centro do balão (o cesto encosta no mar de nuvens em CHAO)

function M.novo(pai, x, y)
	local P = Perfil.dados
	local b = { x = x, y = y, vy = 0, vx = 60, calor = 0, aquecendo = false, inv = 0, t = 0 }
	b.queimador = 1 + 0.12 * Perfil.nivel("queimador")
	b.combMax = 100 + 30 * Perfil.nivel("tanque")
	b.comb = b.combMax
	b.remendosMax = 3 + Perfil.nivel("cesto")
	b.remendos = b.remendosMax
	b.bolsaMax = 3 + Perfil.nivel("bolsa")
	b.bolsa = 0
	b.ima = ({ 0, 46, 80 })[Perfil.nivel("ima") + 1]

	local g = display.newGroup()
	pai:insert(g)
	b.g = g
	-- fumaça do queimador (emissor do editor de partículas), atrás do balão
	b.fumaca = Atlas.emissor(g, "fumaca")
	b.fumaca.x, b.fumaca.y = -4, 14
	b.fumaca:stop()
	b.chama = Atlas.sprite(g, "balao", "chama")
	b.chama.x, b.chama.y = 0, 5
	b.chama.isVisible = false
	b.spr = Atlas.sprite(g, "balao", P.balao or "coral")
	b.spr.x, b.spr.y = 0, 0
	b.chama:toFront()
	-- sombra suave no mar de nuvens
	b.sombra = display.newRect(pai, x, 246, 22, 3)
	b.sombra:setFillColor(0.17, 0.11, 0.2, 0.18)
	b.sombra:toBack()
	g.x, g.y = x, y

	--- dt em segundos; vento = { vx, vy } somado do ambiente
	function b:atualizar(dt, segurando, vento, base)
		self.t = self.t + dt
		local podeAquecer = segurando and self.comb > 0 and not self.caiu
		local alvo = podeAquecer and 1 or 0
		self.calor = self.calor + (alvo - self.calor) * math.min(1, dt * 4.5)
		if podeAquecer then self.comb = math.max(0, self.comb - 9 * dt) end
		if podeAquecer ~= self.aquecendo then
			self.aquecendo = podeAquecer
			self.chama.isVisible = podeAquecer
			if podeAquecer then self.fumaca:start() else self.fumaca:stop() end
		end
		local ay = 135 - 320 * self.calor * self.queimador + (vento.vy or 0) * 0.9
		if self.caiu then ay = 220 end
		self.vy = (self.vy + ay * dt) * (1 - 1.4 * dt)
		self.vy = math.max(-125, math.min(140, self.vy))
		self.y = self.y + self.vy * dt
		if self.y < M.TETO then self.y = M.TETO; if self.vy < 0 then self.vy = 0 end end
		-- velocidade horizontal suave (troca de corrente sem tranco)
		local alvoVx = math.max(14, base + (vento.vx or 0))
		if self.caiu then alvoVx = base * 0.4 end
		self.vx = self.vx + (alvoVx - self.vx) * math.min(1, dt * 1.8)
		self.x = self.x + self.vx * dt
		-- balanço e inclinação pelo movimento
		self.g.x, self.g.y = self.x, self.y + math.sin(self.t * 2.1) * 0.8
		self.g.rotation = math.max(-7, math.min(7, (self.vx - base) * 0.06 + self.vy * 0.02))
		self.sombra.x = self.x
		self.sombra.alpha = math.max(0, 1 - (M.CHAO - self.y) / 160)
		if self.inv > 0 then
			self.inv = self.inv - dt
			self.spr.alpha = (math.floor(self.inv * 12) % 2 == 0) and 0.45 or 1
			if self.inv <= 0 then self.spr.alpha = 1 end
		end
	end

	--- círculos de colisão no mundo: envelope e cesto
	function b:circulos()
		return self.x, self.y - 7, 13, self.x, self.y + 17, 7
	end

	function b:tocaCirculo(x, y, r)
		local ex, ey, er, cx, cy, cr = self:circulos()
		local dx, dy = x - ex, y - ey
		if dx * dx + dy * dy < (r + er) ^ 2 then return true end
		dx, dy = x - cx, y - cy
		return dx * dx + dy * dy < (r + cr) ^ 2
	end

	--- dano: devolve true se o balão perdeu o último remendo
	function b:ferir(empurrao)
		if self.inv > 0 or self.caiu then return false, false end
		self.remendos = self.remendos - 1
		self.inv = 1.6
		self.vy = empurrao or 60
		self.perdeuRemendo = true
		if self.remendos <= 0 then
			self.caiu = true
			self.chama.isVisible = false
			self.fumaca:stop()
			transition.to(self.spr, { rotation = 18, time = 900 })
			return true, true
		end
		return false, true
	end

	function b:trocarSkin(id) self.spr:setSequence(id); self.spr:play() end

	b.spr:setSequence(P.balao or "coral"); b.spr:play()
	return b
end

return M
