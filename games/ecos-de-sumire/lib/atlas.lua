-- Spritesheets e arquivos por NOME LÓGICO, resolvidos em assets/manifest.lua
-- (formato gameide-atlas/gameide-anim). Trocar a arte = editar só o manifesto.
local json = require("json")
local Manifesto = require("assets.manifest")

local M = {}
M.manifesto = Manifesto
local cache = {}

local function existe(caminho)
	local path = system.pathForFile(caminho, system.ResourceDirectory)
	if not path then return false end
	if not caminho:match("%.json$") then return true end
	local f = io.open(path, "r")
	if not f then return false end
	f:close()
	return true
end
M.existe = existe

local function lerJson(caminho)
	local path = system.pathForFile(caminho, system.ResourceDirectory)
	if not path then return nil end
	local f = io.open(path, "r")
	if not f then return nil end
	local txt = f:read("*a")
	f:close()
	return json.decode(txt)
end
M.lerJson = lerJson

--- primeiro caminho existente de uma lista de candidatos
function M.primeiro(lista)
	for _, c in ipairs(lista or {}) do if existe(c) then return c end end
	return lista and lista[#lista]
end

--- arquivo lógico do manifesto (elenco, titulo...)
function M.arquivo(logico) return M.primeiro(Manifesto.arquivos[logico]) end

--- imagens do tileset de um mapa: cor e sem cor
function M.tileset(nome)
	local t = Manifesto.tilesets[nome]
	assert(t, "tileset '" .. tostring(nome) .. "' não está em assets/manifest.lua")
	return M.primeiro(t.cor), M.primeiro(t.semCor)
end

-- No APK, pathForFile pode devolver um caminho para uma imagem ausente.
-- A folha criada pelo motor é a confirmação de que a variante está disponível.
function M.folhaTileset(nome, semCor, opcoes)
	local t = assert(Manifesto.tilesets[nome], "tileset desconhecido: " .. nome)
	local fontes = semCor and t.semCor or t.cor
	for _, caminho in ipairs(fontes) do
		if existe(caminho) then
			local folha = graphics.newImageSheet(caminho, opcoes)
			if folha then return folha end
		end
	end
	error("Nenhuma imagem válida para " .. nome .. " em " .. table.concat(fontes, ", "))
end

function M.get(logico)
	if cache[logico] then return cache[logico] end
	local entrada = Manifesto.atlas[logico]
	assert(entrada, "atlas lógico '" .. tostring(logico) .. "' não está em assets/manifest.lua")
	local base, atlas
	for _, b in ipairs(entrada.fontes) do
		atlas = lerJson(b .. ".atlas.json")
		if atlas then base = b break end
	end
	assert(atlas, "nenhuma fonte do atlas '" .. logico .. "' existe")
	local frames, indice = {}, {}
	for i, f in ipairs(atlas.frames) do
		frames[i] = { x = f.x, y = f.y, width = f.w, height = f.h }
		indice[f.name] = i
	end
	local sheet = graphics.newImageSheet(atlas.image, { frames = frames })
	local clips = {}
	local anim = lerJson(base .. ".anim.json")
	if anim then
		for _, c in ipairs(anim.clips) do
			local fs = {}
			for _, fn in ipairs(c.frames) do fs[#fs + 1] = indice[fn] end
			clips[c.name] = {
				name = c.name, frames = fs, time = math.floor(#fs * 1000 / (c.fps or 8)),
				loopCount = (c.mode == "once") and 1 or 0,
				loopDirection = (c.mode == "pingpong") and "bounce" or nil,
			}
		end
	end
	local seqs = {}
	for _, c in pairs(clips) do seqs[#seqs + 1] = c end
	table.sort(seqs, function(x, y) return x.name < y.name end)
	local a = { nome = logico, base = base, sheet = sheet, indice = indice, clips = clips, seqs = seqs,
		apelidoClipe = entrada.clipes or {}, apelidoQuadro = entrada.quadros or {} }
	cache[logico] = a
	return a
end

local function clipeReal(a, clip) return a.apelidoClipe[clip] or clip end

--- imagem estática de um quadro (nome lógico)
function M.imagem(pai, logico, quadro)
	local a = M.get(logico)
	local i = a.indice[a.apelidoQuadro[quadro] or quadro]
	if not i then error("quadro '" .. tostring(quadro) .. "' não existe no atlas " .. logico .. " (" .. a.base .. ")", 2) end
	return display.newImage(pai, a.sheet, i)
end

--- sprite animado; clipe inicial opcional (nome lógico)
function M.sprite(pai, logico, clip)
	local a = M.get(logico)
	local seqs = a.seqs
	if #seqs == 0 then seqs = { { name = "todos", start = 1, count = #a.sheet.frames, time = 1000 } } end
	local s = display.newSprite(pai, a.sheet, seqs)
	rawset(s, "_atlas", a)
	if clip then s:setSequence(clipeReal(a, clip)); s:play() end
	return s
end

--- toca um clipe (nome lógico) só se ainda não for o atual
function M.tocar(spr, clip, reiniciar)
	local a = rawget(spr, "_atlas")
	local real = a and clipeReal(a, clip) or clip
	if spr.sequence ~= real or reiniciar then
		spr:setSequence(real)
		spr:play()
	end
end

-- ------------------------------------------------------------- criaturas
function M.inimigo(pai, id)
	local e = Manifesto.inimigos[id]
	assert(e, "inimigo '" .. tostring(id) .. "' não está em assets/manifest.lua")
	local s = M.sprite(pai, e.atlas, e.andar)
	rawset(s, "_criatura", e)
	return s
end

function M.chefe(pai, id)
	local e = Manifesto.chefes[id]
	assert(e, "chefe '" .. tostring(id) .. "' não está em assets/manifest.lua")
	local s = M.sprite(pai, e.atlas, e.voo or e.andar)
	rawset(s, "_criatura", e)
	return s
end

--- toca a animação lógica de uma criatura ("andar", "ataque", "voo", "aviso", "dano", "furia")
function M.acao(spr, acao, reiniciar)
	local e = rawget(spr, "_criatura")
	M.tocar(spr, e and e[acao] or acao, reiniciar)
end

return M
