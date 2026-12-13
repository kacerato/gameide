-- Plantações. `dias[i]` = dias para ir do estágio i-1 ao i (4 transições, estágio 4 = pronta).
-- `rebrota` = dias para voltar a frutificar depois da colheita (colheita recorrente).
-- Frames no atlas "plantas": <id>_0..4, murcha, morta.
return {
  nabo     = { nome = 'Nabo',     estacoes = { 'primavera' },           dias = { 1, 1, 1, 1 }, colheita = 'nabo',     qtd = { 1, 1 } },
  cenoura  = { nome = 'Cenoura',  estacoes = { 'primavera' },           dias = { 1, 1, 2, 1 }, colheita = 'cenoura',  qtd = { 1, 2 } },
  batata   = { nome = 'Batata',   estacoes = { 'primavera' },           dias = { 1, 2, 2, 1 }, colheita = 'batata',   qtd = { 1, 3 } },
  morango  = { nome = 'Morango',  estacoes = { 'primavera' },           dias = { 1, 2, 2, 3 }, colheita = 'morango',  qtd = { 1, 2 }, rebrota = 3 },
  tomate   = { nome = 'Tomate',   estacoes = { 'verao' },               dias = { 1, 2, 3, 3 }, colheita = 'tomate',   qtd = { 1, 2 }, rebrota = 3 },
  milho    = { nome = 'Milho',    estacoes = { 'verao', 'outono' },     dias = { 2, 3, 3, 4 }, colheita = 'milho',    qtd = { 1, 1 }, rebrota = 4 },
  melancia = { nome = 'Melancia', estacoes = { 'verao' },               dias = { 2, 3, 3, 4 }, colheita = 'melancia', qtd = { 1, 1 } },
  girassol = { nome = 'Girassol', estacoes = { 'verao', 'outono' },     dias = { 1, 2, 3, 2 }, colheita = 'girassol', qtd = { 1, 1 } },
  abobora  = { nome = 'Abóbora',  estacoes = { 'outono' },              dias = { 2, 3, 3, 5 }, colheita = 'abobora',  qtd = { 1, 1 } },
  uva      = { nome = 'Uva',      estacoes = { 'outono' },              dias = { 2, 2, 3, 3 }, colheita = 'uva',      qtd = { 1, 3 }, rebrota = 3 },
}
