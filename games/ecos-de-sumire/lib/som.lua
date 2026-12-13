-- Efeitos sonoros e música por nome (assets/sons/<nome>.wav, ou assets/tmp/sons/).
local M = {}
local cache = {}
M.volumeSfx, M.volumeMusica = 0.7, 0.45
local canalMusica = 1
local musicaAtual = nil
audio.reserveChannels(1)

local function carregar(nome, stream)
	if cache[nome] ~= nil then return cache[nome] end
	local h = false
	for _, base in ipairs(require("assets.manifest").sons.pastas) do
		for _, ext in ipairs({ ".ogg", ".wav" }) do
			local arq = base .. nome .. ext
			if system.pathForFile(arq, system.ResourceDirectory) then
				h = stream and audio.loadStream(arq) or audio.loadSound(arq)
				break
			end
		end
		if h then break end
	end
	cache[nome] = h
	return h
end

local ultimo = {}
function M.tocar(nome)
	local h = carregar(nome)
	if not h then return end
	local agora = system.getTimer()
	if ultimo[nome] and agora - ultimo[nome] < 40 then return end
	ultimo[nome] = agora
	local ch = audio.play(h)
	if ch and ch > 0 then audio.setVolume(M.volumeSfx, { channel = ch }) end
end

function M.musica(nome)
	if musicaAtual == nome then return end
	musicaAtual = nome
	audio.stop(canalMusica)
	if not nome then return end
	local h = carregar("musica_" .. nome, true)
	if not h then return end
	audio.play(h, { channel = canalMusica, loops = -1 })
	audio.setVolume(M.volumeMusica, { channel = canalMusica })
end

return M
