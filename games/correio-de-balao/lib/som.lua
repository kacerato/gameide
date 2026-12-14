-- Efeitos (assets/sons/<nome>.wav, feitos no gerador de SFX da IDE) e música em loop com troca suave.
local Perfil = require("lib.perfil")

local M = {}
local cache = {}
local musicaAtual = nil
local canais, atual = { 1, 2 }, 1
audio.reserveChannels(2)

local function carregar(nome, stream)
	if cache[nome] ~= nil then return cache[nome] end
	local arq = "assets/sons/" .. nome .. ".wav"
	local h = false
	if system.pathForFile(arq, system.ResourceDirectory) then
		h = (stream and audio.loadStream(arq) or audio.loadSound(arq)) or false
	end
	cache[nome] = h
	return h
end

local ultimo = {}
--- toca um efeito; "intervalo" (ms) evita metralhar o mesmo som
function M.tocar(nome, volume, intervalo)
	local vol = Perfil.dados.opcoes.efeitos * (volume or 1)
	if vol <= 0.001 then return end
	local h = carregar(nome)
	if not h then return end
	local agora = system.getTimer()
	if ultimo[nome] and agora - ultimo[nome] < (intervalo or 45) then return end
	ultimo[nome] = agora
	local ch = audio.play(h)
	if ch and ch > 0 then audio.setVolume(vol, { channel = ch }) end
end

function M.musica(nome)
	if musicaAtual == nome then return end
	musicaAtual = nome
	local velho = canais[atual]
	if audio.isChannelPlaying(velho) then audio.fadeOut({ channel = velho, time = 600 }) end
	if not nome then return end
	local h = carregar("musica_" .. nome, true)
	if not h then return end
	atual = atual % 2 + 1
	local ch = canais[atual]
	audio.stop(ch)
	audio.setVolume(Perfil.dados.opcoes.musica, { channel = ch })
	audio.play(h, { channel = ch, loops = -1, fadein = 700 })
end

function M.aplicarVolume()
	for _, ch in ipairs(canais) do audio.setVolume(Perfil.dados.opcoes.musica, { channel = ch }) end
end

--- abaixa a música (pausa) e volta
function M.abafar(sim)
	local v = Perfil.dados.opcoes.musica * (sim and 0.35 or 1)
	for _, ch in ipairs(canais) do audio.setVolume(v, { channel = ch }) end
end

return M
