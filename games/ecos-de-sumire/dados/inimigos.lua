-- 12 inimigos: 6 bases e variações por parâmetro.
-- ia: "vagar" (anda à toa), "patrulha" (entre pontos), "distancia" (mantém distância)
-- ataque: "pulo", "mergulho", "tiro", "estocada", "corte", "rajada"
-- aviso = tempo de telegrafia (s); visao = raio para perseguir; cor = tinta do sprite
local E = {}

E.amassado = { nome = "Amassado", sprite = "amassado", hp = 2, vel = 28, visao = 70, ia = "vagar", ataque = "pulo", alcance = 34, aviso = 0.55, dano = 1, recarga = 1.4, moedas = { 1, 3 } }
E.grou = { nome = "Grou de papel", sprite = "grou", hp = 2, vel = 42, visao = 90, ia = "patrulha", ataque = "mergulho", alcance = 80, aviso = 0.6, dano = 1, recarga = 1.8, voa = true, moedas = { 2, 4 }, drop = "pena_grou", chanceDrop = 0.25 }
E.tinteiro = { nome = "Tinteiro", sprite = "tinteiro", hp = 3, vel = 18, visao = 110, ia = "distancia", ataque = "tiro", alcance = 110, aviso = 0.7, dano = 1, recarga = 2.0, moedas = { 2, 5 } }
E.lanceiro = { nome = "Lanceiro dobrado", sprite = "lanceiro", hp = 4, vel = 34, visao = 90, ia = "patrulha", ataque = "estocada", alcance = 26, aviso = 0.45, dano = 2, recarga = 1.2, moedas = { 3, 6 } }
E.tesoura = { nome = "Tesourinha", sprite = "tesoura", hp = 2, vel = 54, visao = 85, ia = "vagar", ataque = "corte", alcance = 30, aviso = 0.35, dano = 1, recarga = 1.0, moedas = { 2, 4 } }
E.lanterna = { nome = "Lanterna errante", sprite = "lanterna", hp = 3, vel = 20, visao = 100, ia = "vagar", ataque = "rajada", alcance = 90, aviso = 0.8, dano = 1, recarga = 2.4, voa = true, moedas = { 3, 5 } }

-- variações (parâmetros sobre a base)
local function var(base, t)
	local v = {}
	for k, x in pairs(E[base]) do v[k] = x end
	for k, x in pairs(t) do v[k] = x end
	v.base = base
	return v
end
E.amassado_grande = var("amassado", { nome = "Amassado grande", hp = 7, vel = 22, escala = 1.5, dano = 2, aviso = 0.7, moedas = { 8, 12 }, alcance = 44 })
E.lanceiro_capitao = var("lanceiro", { nome = "Capitão dobrado", hp = 10, vel = 40, escala = 1.3, aviso = 0.35, recarga = 0.9, cor = { 1, 0.85, 0.6 }, moedas = { 10, 15 } })
-- Ilha do Bambu (próxima rodada): verde esquecido
E.amassado_musgo = var("amassado", { nome = "Amassado de musgo", hp = 4, cor = { 0.7, 1, 0.7 }, dano = 2 })
E.grou_bambu = var("grou", { nome = "Grou de bambu", hp = 3, vel = 56, cor = { 0.75, 1, 0.75 }, aviso = 0.45 })
E.tinteiro_seiva = var("tinteiro", { nome = "Tinteiro de seiva", hp = 5, cor = { 0.6, 0.9, 0.5 }, recarga = 1.5 })
E.tesoura_jade = var("tesoura", { nome = "Tesoura de jade", hp = 3, vel = 64, cor = { 0.6, 1, 0.8 }, dano = 2 })

return E
