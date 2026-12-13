-- Mapas do editor de tilemap da IDE (maps/<id>.tilemap.json).
-- Camadas: "Chão" e "Decoração" abaixo das entidades, "Acima" por cima,
-- "Colisão" (sólido) e "Entidades" (objetos). Os tiles são agrupados em
-- blocos de 8×8 e só os blocos visíveis são desenhados.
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
	-- tiles do terreno "água" são sólidos mesmo sem pintar a camada de colisão
	m.agua = {}
	local regras = m.ts and m.ts.terrainRules
	if regras and regras.water then for _, t in ipairs(regras.water) do m.agua[math.floor(t) + m.ts.firstGid] = true end end
	return m
end

function Mapa:idx(tx, ty) return ty * self.w + tx + 1 end
function Mapa:dentro(tx, ty) return tx >= 0 and ty >= 0 and tx < self.w and ty < self.h end
function Mapa:solido(tx, ty)
	if not self:dentro(tx, ty) then return true end
	local i = self:idx(tx, ty)
	return (self.colisao[i] or 0) ~= 0 or self.agua[self.chao[i] or 0] == true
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

--- constrói os tiles; variante "cor" ou "semcor"
function Mapa:construirVariante(grupos, variante)
	local ts = self.ts
	local cor, semCor = Atlas.tileset(ts.name or "ilha-papel")
	local sh = folha(variante == "semcor" and semCor or cor, ts)
	local blocos = {}
	local nbx, nby = math.ceil(self.w / BLOCO), math.ceil(self.h / BLOCO)
	for li, camada in ipairs(self.camadas) do
		if camada.visible ~= false then
			local destino = (camada.name == "Acima") and grupos.acima or grupos.chao
			for by = 0, nby - 1 do
				for bx = 0, nbx - 1 do
					local g = nil
					for ty = by * BLOCO, math.min(self.h, (by + 1) * BLOCO) - 1 do
						for tx = bx * BLOCO, math.min(self.w, (bx + 1) * BLOCO) - 1 do
							local gid = camada.data[ty * self.w + tx + 1]
							if gid and gid > 0 then
								g = g or display.newGroup()
								local t = display.newImage(g, sh, gid - ts.firstGid + 1)
								t.anchorX, t.anchorY = 0, 0
								t.x, t.y = tx * self.tw, ty * self.th
							end
						end
					end
					if g then
						destino:insert(g)
						blocos[#blocos + 1] = { g = g, x = bx * BLOCO * self.tw, y = by * BLOCO * self.th, cx = (bx + 0.5) * BLOCO * self.tw, cy = (by + 0.5) * BLOCO * self.th }
					end
				end
			end
		end
	end
	return blocos
end

--- mesmo hash de tools/assar-mapas.mjs
function Mapa:hash()
	local h = 7
	for _, l in ipairs(self.camadas) do
		for i, g in ipairs(l.data) do h = (h * 31 + math.floor(g) + ((i - 1) % 977)) % 2147483647 end
	end
	return h
end

--- imagens assadas (1 draw por camada); nil se faltarem ou estiverem velhas
function Mapa:construirAssado(grupos, variante)
	local info = self.assado
	if info == nil then
		info = Atlas.lerJson("maps/assado/" .. self.id .. ".json") or false
		local tsAtual = (Atlas.tileset(self.ts.name or "ilha-papel"))
		if info and info.tileset and info.tileset ~= tsAtual then
			print("[mapa] " .. self.id .. ": tileset trocado (" .. tsAtual .. "); desenhando tile a tile. Rode tools/assar-mapas.mjs.")
			info = false
		elseif info and math.floor(info.hash) ~= self:hash() then
			print("[mapa] " .. self.id .. ": tilemap editado depois de assado; desenhando tile a tile. Rode tools/assar-mapas.mjs.")
			info = false
		end
		self.assado = info
	end
	if not info then return nil end
	local cam = info.camadas[variante]
	local blocos = {}
	for k, arq in pairs(cam) do
		local img = display.newImageRect(k == "acima" and grupos.acima or grupos.chao, arq, self.pw, self.ph)
		img.anchorX, img.anchorY = 0, 0
		blocos[#blocos + 1] = { g = img, x = 0, y = 0, cx = self.pw / 2, cy = self.ph / 2, inteiro = true, camada = k }
	end
	-- o chão fica sempre por baixo
	for _, b in ipairs(blocos) do if b.camada == "baixo" then b.g:toBack() end end
	return blocos
end

function Mapa:construir(grupos, comCor)
	self.grupos = grupos
	self.variante = comCor and "cor" or "semcor"
	self.blocos = self:construirAssado(grupos, self.variante) or self:construirVariante(grupos, self.variante)
end

function Mapa:cullar(cx, cy, W, H)
	local tam = BLOCO * self.tw
	local function cull(lista)
		if not lista then return end
		for i = 1, #lista do
			local b = lista[i]
			if not b.inteiro then b.g.isVisible = (b.x + tam > cx - 4) and (b.x < cx + W + 4) and (b.y + tam > cy - 4) and (b.y < cy + H + 4) end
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
		-- troca os tiles da onda pelas imagens assadas coloridas, se houver
		local assado = self:construirAssado(self.grupos, "cor")
		if assado then
			for _, b in ipairs(novos) do display.remove(b.g) end
			novos = assado
		end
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
