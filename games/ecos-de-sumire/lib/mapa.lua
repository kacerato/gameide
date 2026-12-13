-- Mapas do editor de tilemap da IDE (maps/<id>.tilemap.json).
-- Camadas: "Chão" e "Decoração" abaixo das entidades, "Acima" por cima,
-- "Colisão" (sólido) e "Entidades" (objetos). Camadas com above=true (ou nome
-- "Acima") ficam por cima das entidades. Os tiles de cada bloco de 8×8 são
-- desenhados uma vez num display.newSnapshot (textura em cache) e só os blocos
-- visíveis entram no quadro. Sólidos: camada de colisão + propriedades
-- "solid"/"water" do tileset (por tile, por terreno ou do tileset inteiro).
local Atlas = require("lib.atlas")

local M = {}
local BLOCO = 8

local Mapa = {}
Mapa.__index = Mapa

function M.carregar(id)
	local dados = Atlas.lerJson("maps/" .. id .. ".tilemap.json")
	assert(dados, "mapa '" .. id .. "' não encontrado em maps/")
	local m = setmetatable({ id = id, dados = dados, w = dados.width, h = dados.height, tw = dados.tileWidth, th = dados.tileHeight, props = dados.properties or {} }, Mapa)
	m.pw, m.ph = m.w * m.tw, m.h * m.th
	m.camadas, m.objetos = {}, {}
	for _, l in ipairs(dados.layers) do
		if l.type == "tile" then
			if l.collision then m.colisao = l.data else m.camadas[#m.camadas + 1] = l end
		elseif l.type == "object" then
			for _, o in ipairs(l.objects) do m.objetos[#m.objetos + 1] = o end
		end
	end
	m.colisao = m.colisao or {}
	m.chao = m.camadas[1] and m.camadas[1].data or {}
	m.fendas = {}
	for g in tostring(m.props.fendas or ""):gmatch("%d+") do m.fendas[tonumber(g)] = true end
	m.ts = dados.tilesets[1]
	-- propriedades por tile do tileset: solid / water bloqueiam a passagem
	m.solidos = {}
	local ts = m.ts
	if ts then
		local fg = math.floor(ts.firstGid)
		local function bloqueia(pr) return pr and (pr.solid == true or pr.water == true) end
		if bloqueia(ts.properties) then for i = 0, ts.tileCount - 1 do m.solidos[fg + i] = true end end
		for idx, pr in pairs(ts.tileProperties or {}) do if bloqueia(pr) then m.solidos[fg + math.floor(tonumber(idx))] = true end end
		for chave, pr in pairs(ts.terrainProperties or {}) do
			if bloqueia(pr) then
				for _, t in ipairs((ts.terrainRules or {})[chave] or {}) do m.solidos[fg + math.floor(t)] = true end
				if ts.blob and ts.blob.type == chave then
					for _, t in pairs(ts.blob.indices or {}) do m.solidos[fg + math.floor(t)] = true end
					for _, t in ipairs(ts.blob.fills or {}) do m.solidos[fg + math.floor(t)] = true end
				end
			end
		end
	end
	return m
end

function Mapa:idx(tx, ty) return ty * self.w + tx + 1 end
function Mapa:dentro(tx, ty) return tx >= 0 and ty >= 0 and tx < self.w and ty < self.h end
function Mapa:solido(tx, ty)
	if not self:dentro(tx, ty) then return true end
	local i = self:idx(tx, ty)
	if (self.colisao[i] or 0) ~= 0 then return true end
	for _, l in ipairs(self.camadas) do if self.solidos[l.data[i] or 0] then return true end end
	return false
end
function Mapa:fenda(tx, ty)
	if not self:dentro(tx, ty) then return false end
	return self.fendas[self.chao[self:idx(tx, ty)] or 0] == true
end
--- caixa (centro x,y; meia largura/altura) colide com tiles sólidos?
function Mapa:caixaSolida(x, y, hw, hh, ignorarFenda)
	local tw, th = self.tw, self.th
	local x0, x1 = math.floor((x - hw) / tw), math.floor((x + hw - 0.01) / tw)
	local y0, y1 = math.floor((y - hh) / th), math.floor((y + hh - 0.01) / th)
	for ty = y0, y1 do
		for tx = x0, x1 do
			if self:solido(tx, ty) then return true end
			if not ignorarFenda and self:fenda(tx, ty) then return true end
		end
	end
	return false
end

local function folha(img, ts)
	return graphics.newImageSheet(img, { width = ts.tileWidth, height = ts.tileHeight, numFrames = ts.tileCount })
end

local function acima(camada) return camada.above == true or (camada.name or ""):lower():match("^acima") ~= nil end

--- constrói os blocos de tiles (variante "cor" ou "semcor"), cada um num snapshot
function Mapa:construirVariante(grupos, variante)
	local ts = self.ts
	local cor, semCor = Atlas.tileset(ts.name or "ilha-papel")
	local sh = folha(variante == "semcor" and semCor or cor, ts)
	local blocos = {}
	local nbx, nby = math.ceil(self.w / BLOCO), math.ceil(self.h / BLOCO)
	local tam = BLOCO * self.tw
	for _, cima in ipairs({ false, true }) do
		local destino = cima and grupos.acima or grupos.chao
		for by = 0, nby - 1 do
			for bx = 0, nbx - 1 do
				local snap = nil
				for _, camada in ipairs(self.camadas) do
					if camada.visible ~= false and acima(camada) == cima then
						for ty = by * BLOCO, math.min(self.h, (by + 1) * BLOCO) - 1 do
							for tx = bx * BLOCO, math.min(self.w, (bx + 1) * BLOCO) - 1 do
								local gid = camada.data[ty * self.w + tx + 1]
								if gid and gid > 0 then
									if not snap then
										snap = display.newSnapshot(destino, tam, tam)
										snap.anchorX, snap.anchorY = 0, 0
										snap.x, snap.y = bx * tam, by * tam
									end
									local t = display.newImage(snap.group, sh, gid - ts.firstGid + 1)
									t.anchorX, t.anchorY = 0, 0
									t.x, t.y = (tx - bx * BLOCO) * self.tw - tam / 2, (ty - by * BLOCO) * self.th - tam / 2
								end
							end
						end
					end
				end
				if snap then
					snap:invalidate()
					blocos[#blocos + 1] = { g = snap, x = bx * tam, y = by * tam, cx = (bx + 0.5) * tam, cy = (by + 0.5) * tam }
				end
			end
		end
	end
	return blocos
end

function Mapa:construir(grupos, comCor)
	self.grupos = grupos
	self.variante = comCor and "cor" or "semcor"
	self.blocos = self:construirVariante(grupos, self.variante)
end

function Mapa:cullar(cx, cy, W, H)
	local tam = BLOCO * self.tw
	local function cull(lista)
		if not lista then return end
		for i = 1, #lista do
			local b = lista[i]
			b.g.isVisible = (b.x + tam > cx - 4) and (b.x < cx + W + 4) and (b.y + tam > cy - 4) and (b.y < cy + H + 4)
		end
	end
	cull(self.blocos)
	cull(self.blocosCor)
end

--- onda de cor a partir de (ox, oy): a variante colorida aparece por cima, bloco a bloco
function Mapa:restaurarCor(ox, oy, aoTerminar)
	if self.variante == "cor" then if aoTerminar then aoTerminar() end return end
	local novos = self:construirVariante(self.grupos, "cor")
	self.blocosCor = novos
	local maxAtraso = 0
	for _, b in ipairs(novos) do
		local d = math.sqrt((b.cx - ox) ^ 2 + (b.cy - oy) ^ 2)
		local atraso = d * 4
		if atraso > maxAtraso then maxAtraso = atraso end
		b.g.alpha = 0
		transition.to(b.g, { alpha = 1, time = 420, delay = atraso, transition = easing.outQuad })
	end
	timer.performWithDelay(maxAtraso + 460, function()
		for _, b in ipairs(self.blocos) do display.remove(b.g) end
		self.blocos = novos
		self.blocosCor = nil
		self.variante = "cor"
		if aoTerminar then aoTerminar() end
	end)
end

function Mapa:objetosDoTipo(tipo)
	local out = {}
	for _, o in ipairs(self.objetos) do if o.type == tipo then out[#out + 1] = o end end
	return out
end

function Mapa:spawn(id)
	for _, o in ipairs(self.objetos) do
		if o.type == "spawn" and o.properties and o.properties.id == id then
			return o.x + o.width / 2, o.y + o.height - 4, o.properties.dir
		end
	end
	return self.pw / 2, self.ph / 2, "sul"
end

return M
