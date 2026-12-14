-- Atlas da IDE (formato gameide-atlas + gameide-anim) → image sheets e sequências do Solar2D.
-- Os .anim.json são editados no editor de animação da IDE; os nomes de clipes viram sequências.
local json = require("json")
local M = {}
local cache = {}

local function lerJson(caminho)
	local p = system.pathForFile(caminho, system.ResourceDirectory)
	if not p then return nil end
	local f = io.open(p, "r")
	if not f then return nil end
	local t = f:read("*a"); f:close()
	return json.decode(t)
end
M.lerJson = lerJson

function M.get(nome)
	if cache[nome] then return cache[nome] end
	local atlas = assert(lerJson("assets/" .. nome .. ".atlas.json"), "atlas ausente: " .. nome)
	local frames, idx = {}, {}
	for i, f in ipairs(atlas.frames) do
		frames[i] = { x = f.x, y = f.y, width = f.w, height = f.h }
		idx[f.name] = i
	end
	local sheet = graphics.newImageSheet(atlas.image, { frames = frames })
	local seqs, clips = {}, {}
	local anim = lerJson("assets/" .. nome .. ".anim.json")
	if anim then
		for _, c in ipairs(anim.clips) do
			local fs = {}
			for _, fn in ipairs(c.frames) do fs[#fs + 1] = idx[fn] end
			local s = { name = c.name, frames = fs, time = math.max(1, math.floor(#fs * 1000 / (c.fps or 8))),
				loopCount = (c.mode == "once") and 1 or 0, loopDirection = (c.mode == "pingpong") and "bounce" or "forward" }
			seqs[#seqs + 1] = s
			clips[c.name] = s
		end
	end
	local a = { sheet = sheet, idx = idx, seqs = seqs, clips = clips, frames = atlas.frames }
	cache[nome] = a
	return a
end

function M.imagem(pai, nome, quadro)
	local a = M.get(nome)
	local i = a.idx[quadro]
	if not i then error("quadro '" .. tostring(quadro) .. "' não existe em " .. nome, 2) end
	return display.newImage(pai, a.sheet, i)
end

function M.sprite(pai, nome, clipe)
	local a = M.get(nome)
	local s = display.newSprite(pai, a.sheet, a.seqs)
	if clipe then s:setSequence(clipe); s:play() end
	return s
end

--- troca de clipe só quando muda
function M.tocar(s, clipe)
	if s.sequence ~= clipe then s:setSequence(clipe); s:play() end
end

--- parâmetros de um emissor exportado pelo editor de partículas (fx/<nome>_emitter.json)
local emissores = {}
function M.emissor(pai, nome)
	local p = emissores[nome]
	if not p then p = assert(lerJson("fx/" .. nome .. "_emitter.json"), "emissor ausente: " .. nome); emissores[nome] = p end
	local copia = {}
	for k, v in pairs(p) do copia[k] = v end
	local e = display.newEmitter(copia)
	if pai then pai:insert(e) end
	return e
end

return M
