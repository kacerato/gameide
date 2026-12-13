-- Mina: 10 andares gerados por dia. Cada faixa de andares define rochas e inimigos.
-- rochas: tipo de recurso -> peso; inimigos: tipo -> peso; qtdInimigos = { min, max }.
return {
  ANDARES = 10,
  LARGURA = 30, ALTURA = 22,
  faixas = {
    { de = 1, ate = 3,  rochas = { pedra = 10, pedra_cobre = 4 },                                   inimigos = { gosma = 1 },                        qtdInimigos = { 2, 3 } },
    { de = 4, ate = 6,  rochas = { pedra = 8, pedra_cobre = 4, pedra_ferro = 3 },                   inimigos = { gosma = 3, morcego = 2 },           qtdInimigos = { 3, 5 } },
    { de = 7, ate = 9,  rochas = { pedra = 6, pedra_ferro = 5, pedra_cristal = 2 },                 inimigos = { gosma = 2, morcego = 3, pedra_viva = 2 }, qtdInimigos = { 4, 6 } },
    { de = 10, ate = 10, rochas = { pedra = 4, pedra_ferro = 4, pedra_cristal = 4 },                inimigos = { pedra_viva = 3, morcego = 2 },      qtdInimigos = { 5, 6 } },
  },
  -- andares com poça para pescar (enguia-cega)
  pocas = { [3] = true, [6] = true, [9] = true },
  -- inimigos: vida, dano (meio coração = 1), velocidade, alcance de perseguição, drops
  inimigos = {
    gosma      = { nome = 'Gosma', vida = 3, dano = 1, vel = 22, visao = 70, salto = true, drops = { gel = { 0.7, 1, 2 }, seiva = { 0.3, 1, 1 } } },
    morcego    = { nome = 'Morcego', vida = 2, dano = 1, vel = 46, visao = 110, voa = true, drops = { carvao = { 0.4, 1, 1 } } },
    pedra_viva = { nome = 'Pedra-viva', vida = 6, dano = 2, vel = 26, visao = 60, disfarce = true, drops = { minerio_ferro = { 0.7, 1, 2 }, cristal = { 0.15, 1, 1 } } },
  },
  -- recompensa do fundo
  tesouro = { { 'cristal', 3 }, { 'barra_ferro', 2 }, { 'barra_cobre', 3 } },
}
