-- Áudio: música por área/estação e efeitos por nome. Arquivos ausentes são ignorados em silêncio,
-- então o jogo roda sem áudio e ganha som assim que os arquivos chegarem em assets/audio/.
-- Música: assets/audio/musica_<area>_<estacao>.ogg ou musica_<area>.ogg
-- Efeitos: assets/audio/<nome>.wav|ogg (ex.: enxada, regar, colher, porta, menu, clique, erro)
local Assets = require 'src.core.assets'

local Audio = { musica = nil, musicaNome = nil, volMusica = 0.7, volEfeitos = 0.8, fade = 0 }

function Audio.setVolumes(m, e) Audio.volMusica, Audio.volEfeitos = m, e if Audio.musica then Audio.musica:setVolume(m) end end

function Audio.play(name, pitchVar, vol)
  local src = Assets.sound(name, 'static')
  if not src then return end
  local s = src:clone()
  s:setVolume(Audio.volEfeitos * (vol or 1))
  if pitchVar then s:setPitch(1 + (love.math.random() - 0.5) * pitchVar) end
  s:play()
end

function Audio.music(area, estacao)
  local name = 'musica_' .. area .. '_' .. (estacao or '')
  local src = Assets.sound(name, 'stream') or Assets.sound('musica_' .. area, 'stream')
  local key = src and tostring(src) or nil
  if key == Audio.musicaNome then return end
  if Audio.musica then Audio.musica:stop() end
  Audio.musica, Audio.musicaNome = src, key
  if src then src:setLooping(true) src:setVolume(Audio.volMusica) src:play() end
end

function Audio.stopMusic() if Audio.musica then Audio.musica:stop() end Audio.musica, Audio.musicaNome = nil, nil end

return Audio
