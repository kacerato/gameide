-- Lojas. `estoque` lista item e estações em que aparece (nil = sempre).
-- `multiplicador` por estação ajusta o preço de compra (ex.: semente fora de época mais cara).
return {
  mercearia = {
    nome = 'Mercearia da Vila', atendente = 'iara', abre = 9 * 60, fecha = 17 * 60,
    estoque = {
      { 'semente_nabo', { 'primavera' } }, { 'semente_cenoura', { 'primavera' } }, { 'semente_batata', { 'primavera' } }, { 'semente_morango', { 'primavera' } },
      { 'semente_tomate', { 'verao' } }, { 'semente_milho', { 'verao', 'outono' } }, { 'semente_melancia', { 'verao' } }, { 'semente_girassol', { 'verao', 'outono' } },
      { 'semente_abobora', { 'outono' } }, { 'semente_uva', { 'outono' } },
      { 'adubo', nil, 20 }, { 'cha_ervas', nil, 120 }, { 'pao_milho', nil, 180 }, { 'madeira', nil, 10 }, { 'seiva', nil, 15 },
    },
    -- itens vendidos à loja pagam este fator do preço base
    compraDeVoce = 1.0,
    -- variação de preço de compra por estação (festival, escassez)
    multiplicador = { primavera = 1.0, verao = 1.0, outono = 1.1, inverno = 1.25 },
  },
}
