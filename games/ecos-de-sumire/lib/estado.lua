-- Estado da partida e save (JSON em system.DocumentsDirectory).
local json = require("json")
local Itens = require("dados.itens")

local M = {}
local ARQUIVO = "ecos-de-sumire.save.json"
local VERSAO = 1

function M.novo()
	return {
		versao = VERSAO,
		hp = 6, hpMax = 6,           -- em meios corações
		moedas = 15,
		inventario = { cha_petala = 1, carta_selada = 1 },
		rapido = "cha_petala",        -- item no botão de item
		flags = {},
		habilidades = {},
		baus = {},
		mortos = {},                  -- inimigos únicos derrotados (por id)
		compras = {},
		missoes = { carta = "ativa" },
		cores = {},                   -- ilhas com a cor restaurada
		mapa = "vila", spawn = "cais",
		dano = 1,
		tempo = 0,
	}
end

M.G = M.novo()

function M.salvar()
	local G = M.G
	local caminho = system.pathForFile(ARQUIVO, system.DocumentsDirectory)
	local f = io.open(caminho, "w")
	if not f then return false end
	f:write(json.encode(G))
	f:close()
	return true
end

function M.existe()
	local caminho = system.pathForFile(ARQUIVO, system.DocumentsDirectory)
	local f = io.open(caminho, "r")
	if f then f:close() return true end
	return false
end

function M.carregar()
	local caminho = system.pathForFile(ARQUIVO, system.DocumentsDirectory)
	local f = io.open(caminho, "r")
	if not f then return false end
	local ok, dados = pcall(json.decode, f:read("*a"))
	f:close()
	if not ok or type(dados) ~= "table" then return false end
	local base = M.novo()
	for k, v in pairs(base) do if dados[k] == nil then dados[k] = v end end
	M.G = dados
	return true
end

function M.apagar()
	os.remove(system.pathForFile(ARQUIVO, system.DocumentsDirectory))
end

function M.reiniciar() M.G = M.novo() end

-- ------------------------------------------------------------- inventário
function M.qtd(id) return M.G.inventario[id] or 0 end
function M.dar(id, n)
	n = n or 1
	local G = M.G
	if id == "moedas" then G.moedas = G.moedas + n return end
	local it = Itens[id]
	if it and it.efeito == "hpMax" then
		G.hpMax = G.hpMax + 2; G.hp = G.hpMax
		return
	end
	if it and it.efeito == "dano" then G.dano = math.max(G.dano, it.valor or 2) end
	G.inventario[id] = (G.inventario[id] or 0) + n
	if it and it.usavel and (not G.rapido or M.qtd(G.rapido) <= 0) then G.rapido = id end
end
function M.tirar(id, n)
	n = n or 1
	local G = M.G
	G.inventario[id] = math.max(0, (G.inventario[id] or 0) - n)
	if G.inventario[id] == 0 then G.inventario[id] = nil end
	if G.rapido == id and M.qtd(id) <= 0 then M.proximoRapido() end
end
--- lista de itens usáveis no inventário, em ordem estável
function M.usaveis()
	local out = {}
	for _, id in ipairs(Itens._ordem) do
		if Itens[id].usavel and M.qtd(id) > 0 then out[#out + 1] = id end
	end
	return out
end
function M.proximoRapido()
	local lista = M.usaveis()
	local G = M.G
	if #lista == 0 then G.rapido = nil return end
	local atual = 0
	for i, id in ipairs(lista) do if id == G.rapido then atual = i end end
	G.rapido = lista[(atual % #lista) + 1]
end

-- ------------------------------------------------------------- flags e missões
function M.flag(k) return M.G.flags[k] == true end
function M.marcar(k, v) M.G.flags[k] = (v == nil) and true or v end
function M.missao(id) return M.G.missoes[id] end
function M.iniciarMissao(id) if not M.G.missoes[id] then M.G.missoes[id] = "ativa" end end
function M.concluirMissao(id) M.G.missoes[id] = "concluida" end
function M.tem(hab) return M.G.habilidades[hab] == true end

return M
