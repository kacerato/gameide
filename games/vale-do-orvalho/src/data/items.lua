-- Itens do jogo. O ícone de cada item é decidido pelo manifesto de assets (assets/manifest.lua).
-- tipo: ferramenta, semente, colheita, recurso, coleta, peixe, comida, objeto
-- preco = valor de venda base; compra = preço na loja (quando vendido); energia = ao comer.
local I = {}
local function add(id, t) t.id = id; t.pilha = t.pilha or (t.tipo == 'ferramenta' and 1 or 99); I[id] = t end

-- ferramentas
add('enxada',    { nome = 'Enxada',    tipo = 'ferramenta', desc = 'Prepara a terra para o plantio.' })
add('regador',   { nome = 'Regador',   tipo = 'ferramenta', desc = 'Rega a terra arada. Encha na água.' })
add('machado',   { nome = 'Machado',   tipo = 'ferramenta', desc = 'Corta galhos, tocos e árvores.' })
add('picareta',  { nome = 'Picareta',  tipo = 'ferramenta', desc = 'Quebra pedras e minérios.' })
add('foice',     { nome = 'Foice',     tipo = 'ferramenta', desc = 'Corta o mato e dá fibra.' })
add('espada',    { nome = 'Espada velha', tipo = 'ferramenta', desc = 'Do Tomé. Para se defender na mina.' })
add('vara',      { nome = 'Vara de pesca', tipo = 'ferramenta', desc = 'Para pescar no mar, no rio e na mina.' })

-- sementes e colheitas
local CROPS = {
  { 'nabo', 'Nabo', 20, 35 }, { 'cenoura', 'Cenoura', 30, 55 }, { 'batata', 'Batata', 40, 70 }, { 'morango', 'Morango', 80, 60 },
  { 'tomate', 'Tomate', 50, 45 }, { 'milho', 'Milho', 60, 50 }, { 'melancia', 'Melancia', 90, 250 }, { 'girassol', 'Girassol', 40, 80 },
  { 'abobora', 'Abóbora', 80, 260 }, { 'uva', 'Uva', 60, 40 },
}
for _, c in ipairs(CROPS) do
  local id, nome, compra, venda = c[1], c[2], c[3], c[4]
  add('semente_' .. id, { nome = 'Semente de ' .. nome:lower(), tipo = 'semente', planta = id, compra = compra, preco = math.floor(compra / 2), desc = 'Plante em terra arada.' })
  add(id, { nome = nome, tipo = 'colheita', preco = venda, energia = math.floor(venda / 5) + 5, desc = 'Colhido no Vale do Orvalho.' })
end

-- recursos
add('madeira',       { nome = 'Madeira', tipo = 'recurso', preco = 2, desc = 'Para cercas, baús e reparos.' })
add('pedra',         { nome = 'Pedra', tipo = 'recurso', preco = 2, desc = 'Base de caminhos e fornos.' })
add('fibra',         { nome = 'Fibra', tipo = 'recurso', preco = 1, desc = 'Mato seco, bom para adubo.' })
add('carvao',        { nome = 'Carvão', tipo = 'recurso', preco = 15, desc = 'Combustível da fundição.' })
add('minerio_cobre', { nome = 'Minério de cobre', tipo = 'recurso', preco = 5, desc = 'Funde em barra de cobre.' })
add('minerio_ferro', { nome = 'Minério de ferro', tipo = 'recurso', preco = 10, desc = 'Funde em barra de ferro.' })
add('barra_cobre',   { nome = 'Barra de cobre', tipo = 'recurso', preco = 60, desc = 'Metal para aspersores e ferramentas.' })
add('barra_ferro',   { nome = 'Barra de ferro', tipo = 'recurso', preco = 120, desc = 'Metal resistente.' })
add('cristal',       { nome = 'Cristal de orvalho', tipo = 'recurso', preco = 80, desc = 'Brilha como gota ao amanhecer.' })
add('seiva',         { nome = 'Seiva', tipo = 'recurso', preco = 4, desc = 'Escorre dos troncos. Gruda!' })

-- coleta
add('maca',           { nome = 'Maçã', tipo = 'coleta', preco = 30, energia = 12, desc = 'Das macieiras do pomar.' })
add('amora',          { nome = 'Amora', tipo = 'coleta', preco = 10, energia = 6, desc = 'Silvestre e azedinha.' })
add('cogumelo',       { nome = 'Cogumelo', tipo = 'coleta', preco = 25, energia = 10, desc = 'Cresce à sombra.' })
add('concha',         { nome = 'Concha', tipo = 'coleta', preco = 15, desc = 'Achada na areia da praia.' })
add('coral',          { nome = 'Coral', tipo = 'coleta', preco = 40, desc = 'Trazido pela maré.' })
add('flor_silvestre', { nome = 'Flor silvestre', tipo = 'coleta', preco = 20, desc = 'Amarela como o sol da manhã.' })

-- peixes (pesca no marco M7)
local FISH = { { 'sardinha', 'Sardinha', 30 }, { 'tilapia', 'Tilápia', 40 }, { 'robalo', 'Robalo', 75 }, { 'linguado', 'Linguado', 90 },
  { 'carpa', 'Carpa', 35 }, { 'bagre', 'Bagre', 60 }, { 'peixe_lua', 'Peixe-lua', 150 }, { 'enguia_cega', 'Enguia-cega', 200 } }
for _, f in ipairs(FISH) do add(f[1], { nome = f[2], tipo = 'peixe', preco = f[3], energia = 15, desc = 'Um peixe do vale.' }) end

-- comida e presentes
add('torta_maca',     { nome = 'Torta de maçã', tipo = 'comida', preco = 160, energia = 50, desc = 'Receita da avó de Lia.' })
add('cha_ervas',      { nome = 'Chá de ervas', tipo = 'comida', preco = 60, energia = 30, desc = 'Esquenta a alma.' })
add('pao_milho',      { nome = 'Pão de milho', tipo = 'comida', preco = 90, energia = 40, desc = 'Fofo e dourado.' })
add('geleia_morango', { nome = 'Geleia de morango', tipo = 'comida', preco = 200, energia = 35, desc = 'Um potinho de primavera.' })
add('sopa_abobora',   { nome = 'Sopa de abóbora', tipo = 'comida', preco = 300, energia = 70, desc = 'Para noites de outono.' })
add('bolo_cenoura',   { nome = 'Bolo de cenoura', tipo = 'comida', preco = 180, energia = 55, desc = 'Com cobertura generosa.' })

-- da mina e do festival
add('gel',            { nome = 'Gel de gosma', tipo = 'recurso', preco = 8, desc = 'Pegajoso e brilhante.' })
add('lanterna_papel', { nome = 'Lanterna de papel', tipo = 'objeto', preco = 40, desc = 'Lembrança do Festival das Lanternas.' })

-- fabricáveis / colocáveis
add('cerca',         { nome = 'Cerca', tipo = 'objeto', preco = 1, coloca = 'cerca', desc = 'Coloque na fazenda.' })
add('caminho_pedra', { nome = 'Caminho de pedra', tipo = 'objeto', preco = 1, coloca = 'caminho_pedra', desc = 'Piso para a fazenda.' })
add('espantalho',    { nome = 'Espantalho', tipo = 'objeto', preco = 50, coloca = 'espantalho', desc = 'Protege as plantações dos corvos.' })
add('aspersor',      { nome = 'Aspersor', tipo = 'objeto', preco = 100, coloca = 'aspersor', desc = 'Rega os 4 vizinhos toda manhã.' })
add('bau',           { nome = 'Baú', tipo = 'objeto', preco = 30, coloca = 'bau', desc = 'Guarda 36 itens.' })
add('tocha',         { nome = 'Tocha', tipo = 'objeto', preco = 5, coloca = 'tocha', desc = 'Ilumina a noite.' })
add('adubo',         { nome = 'Adubo', tipo = 'objeto', preco = 4, adubo = 1, desc = 'Use em terra arada: mais chance de qualidade.' })
add('adubo_bom',     { nome = 'Adubo bom', tipo = 'objeto', preco = 10, adubo = 2, desc = 'Muito mais chance de qualidade.' })

-- ícones vêm do manifesto de assets (assets/manifest.lua), resolvidos na primeira consulta
local Manifest = require 'src.core.manifest'
local lazy = { __index = function(t, k)
  if k == 'icone' then local v = Manifest.item(t.id, t.tipo) rawset(t, 'icone', v) return v end
end }
for _, it in pairs(I) do it.icone = nil setmetatable(it, lazy) end

return I
