-- Modo infinito: gera trechos de 640 px no mesmo formato das entidades das rotas.
-- A dificuldade cresce com a distância e a região muda a cada 2.400 px (amanhecer → ... → tempestade → amanhecer).
local M = {}
M.TRECHO = 640
M.REGIAO = 2400
local REG = { "amanhecer", "tarde", "crepusculo", "tempestade" }

function M.regiao(x) return REG[math.floor(math.max(0, x) / M.REGIAO) % 4 + 1] end

local function ent(tipo, x, y, props, w, h)
	props = props or {}
	props.tipo = tipo
	return { name = tipo, x = x, y = y, w = w or 0, h = h or 0, props = props }
end

function M.novo(semente)
	local g = { n = 0 }
	local s = semente or os.time()
	local function rnd() s = (s * 1103515245 + 12345) % 2147483648 return s / 2147483648 end
	g.rnd = rnd

	--- entidades do trecho que começa em x0
	function g:trecho(x0)
		self.n = self.n + 1
		local out = {}
		local d = math.min(1, x0 / 14000) -- 0..1
		local regiao = M.regiao(x0 + M.TRECHO / 2)
		if self.n == 1 then
			out[#out + 1] = ent("vila", 90, 238, { papel = "partida" })
			out[#out + 1] = ent("dica", 300, 60, { texto = "Segure para subir, solte para descer. Entregue cartas para ganhar combustível." })
			out[#out + 1] = ent("carta", 360, 120)
			out[#out + 1] = ent("carta", 400, 110)
			return out
		end
		-- caixa de correio numa ilha
		local cx = x0 + 360 + rnd() * 200
		local cy = 156 + rnd() * 56
		out[#out + 1] = ent("caixa", cx + 6, cy + 6)
		-- cartas antes da caixa
		local k = 1 + math.floor(rnd() * 2)
		local ly = 60 + rnd() * 90
		for j = 0, k - 1 do out[#out + 1] = ent("carta", cx - 230 + j * 32, ly + j * 6) end
		-- fileira de selos
		local sy, amp = 50 + rnd() * 130, 8 + rnd() * 20
		local sx = x0 + 60 + rnd() * 120
		for j = 0, 4 do out[#out + 1] = ent("selo", sx + j * 20, sy + math.sin(j * 0.8) * amp) end
		-- combustível de vez em quando
		if rnd() < 0.45 - d * 0.15 then out[#out + 1] = ent("combustivel", x0 + 200 + rnd() * 300, 40 + rnd() * 80) end
		-- vento
		if rnd() < 0.55 then
			local w, h = 220 + rnd() * 200, 50 + rnd() * 40
			local vx, vy = 0, 0
			local t = rnd()
			if t < 0.4 then vx = 60 + rnd() * 30 elseif t < 0.6 then vx = -(26 + rnd() * 14) elseif t < 0.8 then vy = -(55 + rnd() * 25) else vy = 50 + rnd() * 20 end
			out[#out + 1] = ent("vento", x0 + 80 + rnd() * 300 + w / 2, 30 + rnd() * (200 - h) + h / 2, { vx = vx, vy = vy }, w, h)
		end
		-- pássaros
		local especie = regiao == "tempestade" and "corvo" or "gaivota"
		local np = math.floor(1 + d * 3 + rnd() * 1.5)
		for i = 1, np do
			out[#out + 1] = ent("passaro", x0 + 200 + rnd() * 440, 40 + rnd() * 170, { especie = especie, vel = 30 + rnd() * (20 + d * 40), amp = rnd() * (10 + d * 20) })
		end
		-- tempestades no crepúsculo e na noite
		local chanceT = regiao == "tempestade" and 0.75 or regiao == "crepusculo" and 0.35 * d or 0
		if rnd() < chanceT then
			out[#out + 1] = ent("tempestade", x0 + 120 + rnd() * 400, 26 + rnd() * 30, { periodo = 2.6 + rnd() * 1.4, atraso = rnd() * 2 })
		end
		return out
	end
	return g
end

return M
