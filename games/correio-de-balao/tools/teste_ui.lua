-- Teste automático de layout. Roda numa cópia temporária pelo tools/teste-ui.ps1 (Solar2D de desktop, Lua 5.1),
-- ou no preview da IDE: require("tools.teste_ui").run().
-- Para cada largura (16:9, 19,5:9, 21:9 e 4:3) monta todas as telas e confere:
--   * texto dentro do painel que o contém (ou dentro da tela visível), sem sobrepor outro texto;
--   * botões com pelo menos 36×36, dentro da área segura e sem se sobrepor;
--   * interações básicas (pausa, soltar, abas da loja e do mapa).
local unpack = table.unpack or unpack
local M = {}

function M.run(capturar)
	local Tela = require("lib.tela")
	local Fonte = require("lib.fonte")
	local UI = require("lib.ui")
	local Som = require("lib.som")
	local Perfil = require("lib.perfil")
	Perfil.desligado = true
	Som.musica = function() end
	Som.tocar = function() end

	local textos, paineis, botoes, falhas, total = {}, {}, {}, {}, 0
	local texto0, painel0, botao0 = Fonte.texto, UI.painel, UI.botao
	function Fonte.texto(...) local t = texto0(...) textos[#textos + 1] = t return t end
	function UI.painel(...) local p = painel0(...) paineis[#paineis + 1] = p return p end
	function UI.botao(...) local b = botao0(...) botoes[#botoes + 1] = b return b end

	local function visivel(o)
		if not o or not o.parent then return false end
		while o do
			if o.isVisible == false or (o.alpha or 1) < 0.05 then return false end
			o = o.parent
		end
		return true
	end
	local function dentro(a, p, m) m = m or 0 return a.xMin >= p.xMin + m and a.yMin >= p.yMin + m and a.xMax <= p.xMax - m and a.yMax <= p.yMax - m end
	local function cruza(a, b, m) m = m or 0 return a.xMin < b.xMax - m and a.xMax > b.xMin + m and a.yMin < b.yMax - m and a.yMax > b.yMin + m end
	local function erro(n, msg) falhas[n .. ": " .. msg] = true end
	local function limpar() textos, paineis, botoes = {}, {}, {} end

	local function conferir(n, raiz)
		total = total + 1
		local l, t, r, b = unpack(Tela.simulada)
		local tl, tt, tr, tb = Tela.tudo()
		local tela = { xMin = tl, yMin = tt, xMax = tr, yMax = tb }
		local segura = { xMin = l, yMin = t, xMax = r, yMax = b }
		local vis = {}
		for _, tx in ipairs(textos) do
			if visivel(tx) and tx.texto ~= "" and tx.numChildren > 0 and not tx.semChecagem then
				local a = tx.contentBounds
				local cx, cy = (a.xMin + a.xMax) / 2, (a.yMin + a.yMax) / 2
				local melhor, area = nil, 1e9
				for _, p in ipairs(paineis) do
					if visivel(p) then
						local pb = p.contentBounds
						if cx > pb.xMin and cx < pb.xMax and cy > pb.yMin and cy < pb.yMax then
							local ar = (pb.xMax - pb.xMin) * (pb.yMax - pb.yMin)
							if ar < area then melhor, area = pb, ar end
						end
					end
				end
				if melhor then
					if not dentro(a, melhor, 1) then erro(n, ("texto fora do painel: %q"):format(tx.texto)) end
				elseif not dentro(a, tela, 0) then
					erro(n, ("texto fora da tela: %q"):format(tx.texto))
				end
				for _, o in ipairs(vis) do
					if cruza(a, o.b, 1) then erro(n, ("textos sobrepostos: %q e %q"):format(tx.texto, o.t)) end
				end
				vis[#vis + 1] = { b = a, t = tx.texto }
			end
		end
		local usados = {}
		for _, bt in ipairs(botoes) do
			if visivel(bt) then
				local a = bt.alvo.contentBounds
				local w, h = a.xMax - a.xMin, a.yMax - a.yMin
				local nome = (bt.op.texto or bt.op.icone or "?")
				if w < 35.5 or h < 35.5 then erro(n, ("botão pequeno %s %.0fx%.0f"):format(nome, w, h)) end
				if not dentro(a, segura, -0.5) then erro(n, ("botão fora da área segura: %s"):format(nome)) end
				for _, u in ipairs(usados) do if cruza(a, u.b, 0.5) then erro(n, ("botões sobrepostos: %s e %s"):format(nome, u.n)) end end
				usados[#usados + 1] = { b = a, n = nome }
			end
		end
		if capturar then capturar(n, raiz) end
	end

	local function menuCena(id, params, depois, nome)
		limpar()
		local cena = require("cenas." .. id)
		cena.view = display.newGroup()
		cena:create({ params = params })
		if depois then limpar(); depois(cena) end
		conferir(nome or id, cena.view)
		cena:hide({ phase = "will" })
		cena:destroy({})
		display.remove(cena.view)
		cena.view = nil
	end

	local larguras = { { "16x9", 1920, 1080 }, { "19x9", 2340, 1080 }, { "21x9", 2520, 1080 }, { "4x3", 1600, 1200 } }
	for _, L in ipairs(larguras) do
		local k = math.min(L[2] / 480, L[3] / 270)
		local w, h = L[2] / k, L[3] / k
		local x, y = (480 - w) / 2, (270 - h) / 2
		-- recorte de câmera em telas largas (24 px), margens como em lib/tela.lua
		Tela.simulada = { math.ceil(x + (w > 500 and 24 or 0) + 6), math.ceil(y + 4), math.floor(480 - x - 6), math.floor(270 - y - 8) }
		Tela.simuladaTudo = { x, y, 480 - x, 270 - y }
		local tag = L[1]
		Perfil.dados = Perfil.novo()
		Perfil.dados.selos = 987654
		menuCena("titulo", nil, nil, tag .. "-titulo")
		-- mapa: todas as regiões liberadas e com estrelas
		for r = 1, 4 do for n = 1, 5 do Perfil.dados.estrelas[("r%d-%d"):format(r, n)] = (r + n) % 4 end end
		for r = 1, 4 do menuCena("mapa", { regiao = r }, nil, tag .. "-mapa" .. r) end
		Perfil.dados = Perfil.novo()
		menuCena("mapa", { regiao = 1 }, nil, tag .. "-mapa-novo")
		Perfil.dados.selos = 987654
		menuCena("loja", nil, nil, tag .. "-loja")
		menuCena("loja", nil, function(c) c.montar(2) end, tag .. "-loja-baloes")
		Perfil.dados.melhorias = { queimador = 3, tanque = 1, cesto = 2, bolsa = 0, ima = 1 }
		for _, b in ipairs(require("dados.loja").baloes) do Perfil.dados.baloes[b.id] = true end
		menuCena("loja", nil, function(c) c.montar(1) end, tag .. "-loja-niveis")
		menuCena("loja", nil, function(c) c.montar(2) end, tag .. "-loja-todos")
		menuCena("conquistas", nil, nil, tag .. "-conquistas")
		menuCena("conquistas", nil, function(c) c.montar(2) end, tag .. "-conquistas2")
		for _, p in ipairs({ "opcoes", "apagar", "creditos" }) do menuCena("opcoes", nil, function(c) c.montar(p) end, tag .. "-" .. p) end

		-- voo: HUD, intro, soltar e pausa
		for _, modo in ipairs({ "campanha", "infinito" }) do
			for _, canhoto in ipairs({ false, true }) do
				limpar()
				Perfil.dados = Perfil.novo()
				Perfil.dados.opcoes.canhoto = canhoto
				local voo = require("cenas.voo")
				voo.view = display.newGroup()
				voo:create({ params = { modo = modo, rota = "r1-1" } })
				local nome = tag .. "-voo-" .. modo .. (canhoto and "-canhoto" or "")
				conferir(nome .. "-intro", voo.view)
				voo:comecar()
				local V = voo.estado()
				V.intro = nil
				for i = 1, 30 do voo:quadro(1 / 30) end
				V.balao.bolsa = 2
				voo.soltar()
				assert(V.balao.bolsa == 1, "SOLTAR não largou o pacote")
				-- o botão SOLTAR responde ao toque
				V.ultimoSoltar = -9
				local alvo = V.soltar.alvo
				local ab = alvo.contentBounds
				alvo:dispatchEvent({ name = "touch", phase = "began", x = (ab.xMin + ab.xMax) / 2, y = (ab.yMin + ab.yMax) / 2, id = 7, target = alvo })
				alvo:dispatchEvent({ name = "touch", phase = "ended", x = (ab.xMin + ab.xMax) / 2, y = (ab.yMin + ab.yMax) / 2, id = 7, target = alvo })
				assert(V.balao.bolsa == 0, "toque no SOLTAR não funcionou")
				-- segurar a tela aquece
				local area = V.areaToque
				area:dispatchEvent({ name = "touch", phase = "began", x = 240, y = 135, id = 3, target = area })
				for i = 1, 20 do voo:quadro(1 / 30) end
				assert(V.balao.calor > 0.5, "segurar não aqueceu o balão")
				area:dispatchEvent({ name = "touch", phase = "ended", x = 240, y = 135, id = 3, target = area })
				-- dica no rodapé não pode cobrir o SOLTAR
				V.mostrarDica("Ventos empurram o balão: mude de altura para trocar de corrente.")
				textos[#textos].semChecagem = false
				conferir(nome, voo.view)
				if V.faixaDica then
					local fb, sb = V.faixaDica.contentBounds, V.soltar.contentBounds
					if cruza(fb, sb, 0) then erro(nome, "dica cobre o SOLTAR") end
				end
				-- pausa (overlay) e resultado
				local pai = { sair = function() end, retomar = function() end }
				for _, ov in ipairs({ "pausa", "resultado" }) do
					local sets = ov == "pausa" and { { modo = modo, rota = "r1-1" } } or {
						{ sucesso = true, modo = modo, rota = "r1-1", motivo = "Chegou à agência!", estrelas = 3, entregas = 3, caixas = 3, pontos = 12480, selos = 52, bonus = 10, combo = 3, metros = 12345, recorde = true, conquistas = { { nome = "Primeira entrega" }, { nome = "Colecionador" } } },
						{ sucesso = false, modo = modo, rota = "r4-5", motivo = "Faltaram 2 entregas", estrelas = 0, entregas = 1, caixas = 7, pontos = 340, selos = 3, bonus = 0, combo = 0, metros = 80 },
					}
					for k, params in ipairs(sets) do
						local c = require("cenas." .. ov)
						c.view = display.newGroup()
						voo.view:insert(c.view)
						local antes = #botoes
						c:create({ params = params, parent = pai })
						-- só os botões do overlay contam (o véu cobre o voo)
						local proprios = {}
						for i = antes + 1, #botoes do proprios[#proprios + 1] = botoes[i] end
						local salvo = botoes
						botoes = proprios
						local tsalvo = textos
						local proprioT = {}
						for _, tx in ipairs(textos) do
							local p = tx
							while p do if p == c.view then proprioT[#proprioT + 1] = tx break end p = p.parent end
						end
						textos = proprioT
						local psalvo = paineis
						local proprioP = {}
						for _, pn in ipairs(paineis) do
							local p = pn
							while p do if p == c.view then proprioP[#proprioP + 1] = pn break end p = p.parent end
						end
						paineis = proprioP
						conferir(nome .. "-" .. ov .. k, voo.view)
						botoes, textos, paineis = salvo, tsalvo, psalvo
						c:destroy({})
						display.remove(c.view)
						c.view = nil
					end
				end
				voo:destroy({})
				display.remove(voo.view)
				voo.view = nil
			end
		end
	end
	Tela.simulada, Tela.simuladaTudo = nil, nil
	local erros = {}
	for msg in pairs(falhas) do erros[#erros + 1] = msg end
	table.sort(erros)
	assert(#erros == 0, "\n" .. table.concat(erros, "\n"))
	return "UI OK: " .. total .. " telas em 4 proporções, " .. _VERSION
end

return M
