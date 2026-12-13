-- Receitas de fabricação. estacao: 'bancada' (casa) ou 'fogao' (cozinha).
-- desbloqueio: inicial = true | dia = n | flag = 'nome' | amizade = { npc, coracoes }
return {
  { id = 'cerca',         estacao = 'bancada', gera = { 'cerca', 2 },          usa = { madeira = 2 },                      desbloqueio = { inicial = true } },
  { id = 'caminho_pedra', estacao = 'bancada', gera = { 'caminho_pedra', 1 },  usa = { pedra = 1 },                        desbloqueio = { inicial = true } },
  { id = 'adubo',         estacao = 'bancada', gera = { 'adubo', 1 },          usa = { fibra = 3 },                        desbloqueio = { inicial = true } },
  { id = 'carvao',        estacao = 'bancada', gera = { 'carvao', 1 },         usa = { madeira = 10 },                     desbloqueio = { inicial = true } },
  { id = 'tocha',         estacao = 'bancada', gera = { 'tocha', 1 },          usa = { madeira = 1, seiva = 1 },           desbloqueio = { inicial = true } },
  { id = 'espantalho',    estacao = 'bancada', gera = { 'espantalho', 1 },     usa = { madeira = 5, fibra = 10, carvao = 1 }, desbloqueio = { dia = 3 } },
  { id = 'bau',           estacao = 'bancada', gera = { 'bau', 1 },            usa = { madeira = 25 },                     desbloqueio = { dia = 2 } },
  { id = 'adubo_bom',     estacao = 'bancada', gera = { 'adubo_bom', 1 },      usa = { adubo = 2, seiva = 1 },             desbloqueio = { dia = 5 } },
  { id = 'barra_cobre',   estacao = 'bancada', gera = { 'barra_cobre', 1 },    usa = { minerio_cobre = 5, carvao = 1 },    desbloqueio = { amizade = { 'tome', 1 } } },
  { id = 'barra_ferro',   estacao = 'bancada', gera = { 'barra_ferro', 1 },    usa = { minerio_ferro = 5, carvao = 1 },    desbloqueio = { amizade = { 'tome', 2 } } },
  { id = 'aspersor',      estacao = 'bancada', gera = { 'aspersor', 1 },       usa = { barra_cobre = 1, barra_ferro = 1 }, desbloqueio = { flag = 'receita_aspersor' } },
  { id = 'cha_ervas',     estacao = 'fogao',   gera = { 'cha_ervas', 1 },      usa = { flor_silvestre = 2 },               desbloqueio = { inicial = true } },
  { id = 'torta_maca',    estacao = 'fogao',   gera = { 'torta_maca', 1 },     usa = { maca = 3, madeira = 1 },            desbloqueio = { inicial = true } },
  { id = 'geleia_morango',estacao = 'fogao',   gera = { 'geleia_morango', 1 }, usa = { morango = 3 },                      desbloqueio = { inicial = true } },
  { id = 'bolo_cenoura',  estacao = 'fogao',   gera = { 'bolo_cenoura', 1 },   usa = { cenoura = 3, maca = 1 },            desbloqueio = { amizade = { 'nilo', 2 } } },
  { id = 'pao_milho',     estacao = 'fogao',   gera = { 'pao_milho', 1 },      usa = { milho = 2 },                        desbloqueio = { inicial = true } },
  { id = 'sopa_abobora',  estacao = 'fogao',   gera = { 'sopa_abobora', 1 },   usa = { abobora = 1, batata = 1 },          desbloqueio = { inicial = true } },
}
