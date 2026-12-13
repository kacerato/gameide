-- Peixes: onde (local da água), quando (estações, horas) e quão difícil (0..1).
-- local: 'mar' (praia), 'lago' (fazenda), 'mina' (poças da mina). horas = { de, ate } em horas (26 = 2h).
-- peso = chance relativa entre os que podem morder naquele momento.
return {
  { id = 'sardinha',    locais = { 'mar' },          estacoes = { 'primavera', 'verao', 'outono', 'inverno' }, horas = { 6, 20 }, dificuldade = 0.2, peso = 10 },
  { id = 'robalo',      locais = { 'mar' },          estacoes = { 'verao', 'outono' },                          horas = { 6, 26 }, dificuldade = 0.5, peso = 5 },
  { id = 'linguado',    locais = { 'mar' },          estacoes = { 'primavera', 'verao' },                       horas = { 6, 14 }, dificuldade = 0.55, peso = 4 },
  { id = 'peixe_lua',   locais = { 'mar' },          estacoes = { 'verao', 'outono' },                          horas = { 19, 26 }, dificuldade = 0.75, peso = 2, chuva = true },
  { id = 'tilapia',     locais = { 'lago' },         estacoes = { 'primavera', 'verao' },                       horas = { 6, 20 }, dificuldade = 0.25, peso = 10 },
  { id = 'carpa',       locais = { 'lago' },         estacoes = { 'primavera', 'verao', 'outono', 'inverno' }, horas = { 6, 26 }, dificuldade = 0.2, peso = 8 },
  { id = 'bagre',       locais = { 'lago' },         estacoes = { 'primavera', 'outono' },                      horas = { 6, 26 }, dificuldade = 0.6, peso = 3, chuva = true },
  { id = 'enguia_cega', locais = { 'mina' },         estacoes = { 'primavera', 'verao', 'outono', 'inverno' }, horas = { 6, 26 }, dificuldade = 0.8, peso = 4 },
}
