-- Efeitos sonoros e música por nome (assets/sons/<nome>.wav, ou assets/tmp/sons/).
local M = {}
local cache = {}
M.volumeSfx, M.volumeMusica = 0.7, 0.45
local musicaAtual = nil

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

--- música por área com crossfade entre dois canais reservados
local canais, atual = { 1, 2 }, 1
audio.reserveChannels(2)
function M.musica(nome)
	if musicaAtual == nome then return end
	musicaAtual = nome
	local velho = canais[atual]
	if audio.isChannelPlaying(velho) then audio.fadeOut({ channel = velho, time = 500 }) end
	if not nome then return end
	local h = carregar("musica_" .. nome, true)
	if not h then return end
	atual = atual % 2 + 1
	local ch = canais[atual]
	audio.stop(ch)
	audio.setVolume(M.volumeMusica, { channel = ch })
	audio.play(h, { channel = ch, loops = -1, fadein = 600 })
end

function M.volumes(musica, efeitos)
	M.volumeMusica, M.volumeSfx = musica, efeitos
	for _, ch in ipairs(canais) do audio.setVolume(musica, { channel = ch }) end
end

return M
