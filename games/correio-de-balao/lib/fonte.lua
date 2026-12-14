-- Texto em fonte bitmap ("Carimbo 7", assets/fonte*.png, gerada por tools/fonte.mjs).
-- Fonte.texto(pai, "Olá", x, y, { escala = 2, cor = {1,1,1}, contorno = true, alinhar = "centro",
--   ancoraY = 0.5, largura = 200 })  -> grupo com :definir(novoTexto), .largura, .altura
local Metricas = require("assets.fonte")

local M = {}
local folhas = {}

local function folha(tipo)
	if folhas[tipo] then return folhas[tipo] end
	local m = Metricas[tipo]
	local frames, indice, n = {}, {}, 0
	for ch, g in pairs(m.glifos) do
		n = n + 1
		frames[n] = { x = g[1], y = g[2], width = g[3], height = m.altura }
		indice[ch] = n
	end
	local f = { sheet = graphics.newImageSheet(m.imagem, { frames = frames }), indice = indice, m = m }
	folhas[tipo] = f
	return f
end

--- percorre caracteres UTF-8 (sem padrões de 5.1/5.4 que mudam entre versões)
local function caracteres(s)
	local out, i, n = {}, 1, #s
	while i <= n do
		local c = s:byte(i)
		local len = c < 0x80 and 1 or c < 0xE0 and 2 or c < 0xF0 and 3 or 4
		out[#out + 1] = s:sub(i, i + len - 1)
		i = i + len
	end
	return out
end
M.caracteres = caracteres

local function avanco(f, ch, contorno)
	local g = f.m.glifos[ch] or f.m.glifos["?"]
	return contorno and (g[3] - 1) or (g[3] + 1), g
end

--- largura de uma linha (em pixels da fonte, sem escala)
function M.medir(s, contorno)
	local f = folha(contorno == false and "simples" or "contorno")
	local w = 0
	for _, ch in ipairs(caracteres(s)) do w = w + avanco(f, ch, contorno ~= false) end
	return math.max(0, w - (contorno == false and 1 or -1))
end

--- quebra em linhas que caibam em "largura" (pixels da fonte, sem escala); respeita "\n"
function M.quebrar(s, largura, contorno)
	local linhas = {}
	for par in (s .. "\n"):gmatch("(.-)\n") do
		local atual = ""
		for palavra in par:gmatch("%S+") do
			local tentativa = atual == "" and palavra or (atual .. " " .. palavra)
			if largura and M.medir(tentativa, contorno) > largura and atual ~= "" then
				linhas[#linhas + 1] = atual
				atual = palavra
			else
				atual = tentativa
			end
		end
		linhas[#linhas + 1] = atual
	end
	return linhas
end

local function montar(g)
	local o = g._op
	for i = g.numChildren, 1, -1 do g[i]:removeSelf() end
	local contorno = o.contorno ~= false
	local f = folha(contorno and "contorno" or "simples")
	local h = f.m.altura
	local entre = o.entrelinha or (h + (contorno and 0 or 2))
	local larguraMax = o.largura and math.floor(o.largura / (o.escala or 1)) or nil
	local linhas = M.quebrar(g.texto, larguraMax, contorno)
	local maior = 0
	local medidas = {}
	for i, l in ipairs(linhas) do medidas[i] = M.medir(l, contorno); maior = math.max(maior, medidas[i]) end
	local cor = o.cor or { 1, 1, 1 }
	for i, l in ipairs(linhas) do
		local x = 0
		if o.alinhar == "centro" then x = math.floor((maior - medidas[i]) / 2)
		elseif o.alinhar == "direita" then x = maior - medidas[i] end
		for _, ch in ipairs(caracteres(l)) do
			local adv, gl = avanco(f, ch, contorno)
			if ch ~= " " then
				local idx = f.indice[ch] or f.indice["?"]
				local img = display.newImage(g, f.sheet, idx)
				img.anchorX, img.anchorY = 0, 0
				img.x, img.y = x, (i - 1) * entre
				img:setFillColor(cor[1], cor[2], cor[3])
			end
			x = x + adv
		end
	end
	local esc = o.escala or 1
	g.largura = maior * esc
	g.altura = ((#linhas - 1) * entre + h) * esc
	g.linhas = #linhas
	g.xScale, g.yScale = esc, esc
	-- âncora: desloca o conteúdo dentro do grupo
	local ax = (o.alinhar == "centro") and 0.5 or (o.alinhar == "direita") and 1 or 0
	local ay = o.ancoraY or 0
	for i = 1, g.numChildren do
		local c = g[i]
		c.x = c.x - math.floor(maior * ax)
		c.y = c.y - math.floor(((#linhas - 1) * entre + h) * ay)
	end
end

function M.texto(pai, s, x, y, op)
	local g = display.newGroup()
	if pai then pai:insert(g) end
	g._op = op or {}
	g.texto = tostring(s or "")
	g.x, g.y = math.floor(x or 0), math.floor(y or 0)
	montar(g)
	function g:definir(novo)
		novo = tostring(novo or "")
		if novo == self.texto then return end
		self.texto = novo
		montar(self)
	end
	function g:colorir(r, gg, b)
		self._op.cor = { r, gg, b }
		for i = 1, self.numChildren do self[i]:setFillColor(r, gg, b) end
	end
	return g
end

--- número com separador de milhar ("12.480")
function M.numero(v)
	local s = string.format("%d", math.floor((v or 0) + 0.5))
	local neg = s:sub(1, 1) == "-"
	if neg then s = s:sub(2) end
	local out = s:reverse():gsub("(%d%d%d)", "%1."):reverse()
	if out:sub(1, 1) == "." then out = out:sub(2) end
	return (neg and "-" or "") .. out
end

return M
