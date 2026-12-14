-- Efeitos (feitos no gerador de efeitos da IDE: assets/sons/*.sfx.json -> .wav) e música em loop.
local A = require 'src.core.assets'

local Audio = { volMusica = 0.6, volEfeitos = 0.8 }
local fontes = {}

function Audio.tocar(nome, vol, tom)
  local base = A.som(nome)
  if not base or Audio.volEfeitos <= 0 then return end
  -- pequena reserva de cópias para sons repetidos
  local lista = fontes[nome]
  if not lista then lista = { base } fontes[nome] = lista end
  local src
  for _, s in ipairs(lista) do if not s:isPlaying() then src = s break end end
  if not src then
    if #lista >= 4 then src = lista[1] src:stop() else src = base:clone() lista[#lista + 1] = src end
  end
  src:setVolume((vol or 1) * Audio.volEfeitos)
  src:setPitch(tom or 1)
  src:play()
end

function Audio.musica(path)
  if Audio.atual == path then return end
  if Audio.fonte then Audio.fonte:stop() end
  Audio.atual = path
  if not path or not love.filesystem.getInfo(path) then Audio.fonte = nil return end
  local ok, src = pcall(love.audio.newSource, path, 'stream')
  if not ok then Audio.fonte = nil return end
  Audio.fonte = src
  src:setLooping(true)
  src:setVolume(Audio.volMusica * 0.7)
  src:play()
end

function Audio.ajustar(musica, efeitos)
  Audio.volMusica, Audio.volEfeitos = musica, efeitos
  if Audio.fonte then Audio.fonte:setVolume(musica * 0.7) end
end

function Audio.pausar(p)
  if not Audio.fonte then return end
  if p then Audio.fonte:pause() else Audio.fonte:play() end
end

return Audio
