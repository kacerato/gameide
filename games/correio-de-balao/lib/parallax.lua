-- Céu em camadas: céu (fixo), astro, serra distante (0,08), nuvens médias (0,3),
-- mar de nuvens (1,0, na frente do mundo) e fiapos (1,5, translúcidos). Cada região tem sua paleta
-- (assets/fundo/<regiao>_<camada>.png); trocar de região faz um cruzamento suave entre os conjuntos.
local Atlas = require("lib.atlas")
local Tela = require("lib.tela")
local Regioes = require("dados.regioes")

local M = {}
local TILE = 480
local CAMADAS_FUNDO = { { "ceu", 0, 0, 270 }, { "longe", 0.08, 0, 270 }, { "meio", 0.3, 0, 270 } }
local CAMADAS_FRENTE = { { "perto", 1.0, 206, 64 }, { "frente", 1.5, 222, 48 } }

local function regiaoPorId(id) for _, r in ipairs(Regioes) do if r.id == id then return r end end end

local function conjunto(fundo, frente, R)
	local c = { fundo = display.newGroup(), frente = display.newGroup(), faixas = {} }
	fundo:insert(c.fundo); frente:insert(c.frente)
	local l, t, r, b = Tela.tudo()
	-- extensões para telas mais altas que 270 (4:3): cor do céu em cima e das nuvens embaixo
	if t < 0 then
		local topo = display.newRect(c.fundo, 240, t / 2 - 1, 2000, -t + 4)
		topo:setFillColor(R.ceuTopo[1], R.ceuTopo[2], R.ceuTopo[3])
	end
	local function faixa(grupo, nome, fator, y, h, alfa)
		local f = { g = display.newGroup(), fator = fator }
		grupo:insert(f.g)
		local n = math.ceil((r - l) / TILE) + 1
		for i = 0, n do
			local img = display.newImageRect(f.g, "assets/fundo/" .. R.id .. "_" .. nome .. ".png", TILE, h)
			img.anchorX, img.anchorY = 0, 0
			img.x, img.y = i * TILE, y
		end
		f.g.alpha = alfa or 1
		c.faixas[#c.faixas + 1] = f
		return f
	end
	faixa(c.fundo, "ceu", 0, 0, 270)
	-- astro (sol, sol poente, lua) quase parado
	local astro = Atlas.imagem(c.fundo, "objetos", R.astro)
	astro.x, astro.y = l + (r - l) * R.astroX, R.astroY
	c.astro = astro
	if R.id == "tempestade" or R.id == "crepusculo" then
		-- estrelas que piscam
		for i = 1, (R.id == "tempestade" and 14 or 6) do
			local s = Atlas.sprite(c.fundo, "objetos", "estrela")
			s.x, s.y = l + ((i * 97) % math.floor(r - l)), 12 + (i * 53) % 90
			s:setFrame(1 + i % 2); s.timeScale = 0.5 + (i % 3) * 0.3
		end
	end
	faixa(c.fundo, "longe", 0.08, 0, 270)
	faixa(c.fundo, "meio", 0.3, 0, 270)
	if b > 270 then
		local base = display.newRect(c.frente, 240, 270 + (b - 270) / 2 + 2, 2000, b - 270 + 6)
		base:setFillColor(R.nuvemBase[1], R.nuvemBase[2], R.nuvemBase[3])
	end
	faixa(c.frente, "perto", 1.0, 206, 64)
	faixa(c.frente, "frente", 1.5, 222, 48, 0.55)
	return c
end

--- cria o céu de uma região; fundo e frente são grupos (atrás e na frente do mundo)
function M.novo(fundo, frente, regiao)
	local p = { fundo = fundo, frente = frente, sets = {}, camX = 0 }
	p.R = regiaoPorId(regiao) or Regioes[1]
	p.sets[1] = conjunto(fundo, frente, p.R)
	function p:atualizar(camX)
		self.camX = camX
		local l = Tela.tudo()
		for _, c in ipairs(self.sets) do
			for _, f in ipairs(c.faixas) do
				local off = (camX * f.fator) % TILE
				f.g.x = math.floor(l - off)
			end
		end
	end
	--- cruzamento para outra região (modo infinito)
	function p:trocar(regiao, tempo)
		local R = regiaoPorId(regiao)
		if not R or R == self.R then return end
		self.R = R
		local novo = conjunto(self.fundo, self.frente, R)
		novo.fundo.alpha, novo.frente.alpha = 0, 0
		local velhos = {}
		for _, c in ipairs(self.sets) do velhos[#velhos + 1] = c end
		self.sets[#self.sets + 1] = novo
		transition.to(novo.fundo, { alpha = 1, time = tempo or 1500 })
		transition.to(novo.frente, { alpha = 1, time = tempo or 1500, onComplete = function()
			for _, c in ipairs(velhos) do
				for i = #self.sets, 1, -1 do if self.sets[i] == c then table.remove(self.sets, i) end end
				display.remove(c.fundo); display.remove(c.frente)
			end
		end })
		self:atualizar(self.camX)
	end
	p:atualizar(0)
	return p
end

M.regiao = regiaoPorId
return M
