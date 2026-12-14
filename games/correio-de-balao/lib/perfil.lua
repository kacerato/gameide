-- Perfil salvo (JSON em system.DocumentsDirectory): selos, estrelas, melhorias, balões, conquistas, opções.
local json = require("json")

local M = {}
local ARQUIVO = "correio-de-balao.json"
local VERSAO = 1

function M.novo()
	return {
		versao = VERSAO,
		selos = 0,
		estrelas = {},        -- ["r1-1"] = 0..3 (melhor)
		pontos = {},          -- ["r1-1"] = melhor pontuação
		melhorias = { queimador = 0, tanque = 0, cesto = 0, bolsa = 0, ima = 0 },
		baloes = { coral = true },
		balao = "coral",
		conquistas = {},
		recorde = 0,          -- metros no modo infinito
		stats = { entregas = 0, selosTotal = 0, combo = 0, voos = 0 },
		opcoes = { musica = 0.6, efeitos = 0.8, vibracao = true, canhoto = false },
		viuTutorial = false,
	}
end

M.dados = M.novo()
M.desligado = false -- o teste de layout liga isto para nunca gravar

local function caminho() return system.pathForFile(ARQUIVO, system.DocumentsDirectory) end

function M.salvar()
	if M.desligado then return false end
	local f = io.open(caminho(), "w")
	if not f then return false end
	f:write(json.encode(M.dados))
	f:close()
	return true
end

--- mescla tabelas do save sobre os padrões (campos novos de versões futuras ganham padrão)
local function mesclar(base, salvo)
	for k, v in pairs(base) do
		if type(v) == "table" and type(salvo[k]) == "table" and next(v) ~= nil and #v == 0 then
			mesclar(v, salvo[k])
		elseif salvo[k] == nil then
			salvo[k] = v
		end
	end
	return salvo
end

function M.carregar()
	local f = io.open(caminho(), "r")
	if not f then M.dados = M.novo() return false end
	local ok, dados = pcall(json.decode, f:read("*a"))
	f:close()
	if not ok or type(dados) ~= "table" then M.dados = M.novo() return false end
	M.dados = mesclar(M.novo(), dados)
	return true
end

function M.apagar()
	os.remove(caminho())
	M.dados = M.novo()
end

-- ------------------------------------------------------------- consultas
function M.estrelasTotais()
	local n = 0
	for _, v in pairs(M.dados.estrelas) do n = n + v end
	return n
end

function M.concluida(id) return (M.dados.estrelas[id] or 0) > 0 end

--- rota liberada: primeira de todas, ou a anterior concluída
function M.liberada(r, n)
	if r == 1 and n == 1 then return true end
	if n > 1 then return M.concluida(("r%d-%d"):format(r, n - 1)) end
	return M.concluida(("r%d-5"):format(r - 1))
end

function M.regiaoConcluida(r)
	for n = 1, 5 do if not M.concluida(("r%d-%d"):format(r, n)) then return false end end
	return true
end

function M.nivel(id) return M.dados.melhorias[id] or 0 end

return M
