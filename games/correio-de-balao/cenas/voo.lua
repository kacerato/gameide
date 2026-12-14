-- Voo: campanha (rota de rotas/*.scene.json) ou infinito (ent/gerador.lua).
-- Segurar o dedo (ou espaço/↑) aquece o balão; SOLTAR (ou ↓/X) larga um pacote com física sobre a caixa.
local composer = require("composer")
local physics = require("physics")
local Tela = require("lib.tela")
local Fonte = require("lib.fonte")
local UI = require("lib.ui")
local Som = require("lib.som")
local Vibra = require("lib.vibra")
local Perfil = require("lib.perfil")
local Teclado = require("lib.teclado")
local Atlas = require("lib.atlas")
local Parallax = require("lib.parallax")
local Conquistas = require("lib.conquistas")
local Cena = require("lib.gameide_scene")
local Objetos = require("ent.objetos")
local Balao = require("ent.balao")
local Gerador = require("ent.gerador")
local Regioes = require("dados.regioes")

local cena = composer.newScene()
local C = UI.cores
local DEV = system.getInfo("environment") == "simulator"

local V -- estado do voo atual

local function regiaoIndice(id) for i, r in ipairs(Regioes) do if r.id == id then return i, r end end return 1, Regioes[1] end

-- ------------------------------------------------------------------ efeitos visuais
local function textoFlutuante(x, y, s, cor, escala)
	local t = Fonte.texto(V.camadas.efeitos, s, x, y, { alinhar = "centro", ancoraY = 0.5, cor = cor or C.creme, escala = escala or 1 })
	transition.to(t, { y = y - 26, time = 900, transition = easing.outQuad })
	transition.to(t, { alpha = 0, delay = 600, time = 300, onComplete = function() display.remove(t) end })
end

local function explosao(nome, x, y)
	local e = Atlas.emissor(V.camadas.efeitos, nome)
	e.x, e.y = x, y
	timer.performWithDelay(1400, function() display.remove(e) end)
end

local function tremer(forca)
	V.tremor = math.max(V.tremor, forca or 3)
end

local function clarao(alfa)
	V.clarao.alpha = alfa or 0.5
	transition.cancel(V.clarao)
	transition.to(V.clarao, { alpha = 0, time = 260 })
end

-- ------------------------------------------------------------------ HUD
local function hudRemendos()
	local H = V.hud
	for i = H.remendos.numChildren, 1, -1 do H.remendos[i]:removeSelf() end
	local B = V.balao
	for i = 1, B.remendosMax do
		UI.icone(H.remendos, i <= B.remendos and "remendo" or "remendo_vazio", (i - 1) * 15, 0)
	end
end

local function criarHUD(grupo)
	local L, T, R, B = Tela.area()
	local H = {}
	V.hud = H
	-- placa da esquerda: remendos + combustível
	UI.painel(grupo, L + 52, T + 17, 104, 34, "noite")
	H.remendos = display.newGroup(); grupo:insert(H.remendos)
	H.remendos.x, H.remendos.y = L + 11, T + 10
	UI.icone(grupo, "chama", L + 11, T + 25)
	H.comb = UI.barra(grupo, L + 21, T + 23, 74, 5, C.ouro)
	hudRemendos()
	-- centro: progresso da rota (campanha) ou distância (infinito)
	local cx = (L + R) / 2
	if V.modo == "campanha" then
		H.prog = UI.barra(grupo, cx - 70, T + 8, 140, 4, C.celeste, UI.hex("2b3350"))
		H.marcas = {}
		for _, o in ipairs(V.lista) do
			if o.tipo == "caixa" then
				local m = display.newRect(grupo, cx - 70 + 140 * math.min(1, o.x / V.L), T + 10, 3, 6)
				m:setFillColor(C.coral[1], C.coral[2], C.coral[3])
				m.caixa = o
				H.marcas[#H.marcas + 1] = m
			end
		end
		H.marcador = UI.icone(grupo, "balao", cx - 70, T + 9, 1)
		H.entregas = Fonte.texto(grupo, "", cx, T + 24, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	else
		H.distancia = Fonte.texto(grupo, "0 m", cx, T + 13, { alinhar = "centro", ancoraY = 0.5, cor = C.creme, escala = 2 })
		H.recorde = Fonte.texto(grupo, "Recorde " .. Fonte.numero(Perfil.dados.recorde) .. " m", cx, T + 34, { alinhar = "centro", ancoraY = 0.5, cor = C.ouro })
	end
	-- direita: selos e pontos (ao lado da pausa)
	UI.painel(grupo, R - 84, T + 17, 82, 34, "noite")
	UI.icone(grupo, "selo", R - 116, T + 10)
	H.selos = Fonte.texto(grupo, "0", R - 48, T + 10, { alinhar = "direita", ancoraY = 0.5, cor = C.creme })
	H.pontos = Fonte.texto(grupo, "0", R - 48, T + 25, { alinhar = "direita", ancoraY = 0.5, cor = C.ouro })
	UI.icone(grupo, "estrela", R - 116, T + 25)
	H.pausa = UI.botao(grupo, { x = R - 20, y = T + 19, w = 38, h = 38, icone = "pausa", estilo = "creme", navegavel = false, aoTocar = function() cena:pausar() end })
	H.pausa.rotulo = nil
	return H
end

local function atualizarHUD()
	local H, B = V.hud, V.balao
	H.comb:valor(B.comb / B.combMax)
	local baixo = B.comb / B.combMax < 0.22
	if baixo then
		local pisca = math.floor(V.t * 4) % 2 == 0
		H.comb:cor(pisca and C.coral or C.ouro)
		if not V.avisouComb then V.avisouComb = true; Som.tocar("alerta"); textoFlutuante(B.x, B.y - 40, "Pouco combustível!", C.coral) end
	else
		H.comb:cor(C.ouro)
		V.avisouComb = false
	end
	H.selos:definir(Fonte.numero(V.selos))
	H.pontos:definir(Fonte.numero(V.pontos))
	if V.modo == "campanha" then
		local k = math.min(1, math.max(0, B.x / V.L))
		H.prog:valor(k)
		local L, _, R = Tela.area()
		H.marcador.x = (L + R) / 2 - 70 + 140 * k
		H.entregas:definir(("Entregas %d/%d"):format(V.entregas, V.objetivo))
		for _, m in ipairs(H.marcas) do if m.caixa.entregue then m:setFillColor(C.verde[1], C.verde[2], C.verde[3]) end end
	else
		local metros = math.floor((B.x - 150) / 10)
		V.metros = math.max(V.metros or 0, metros)
		H.distancia:definir(Fonte.numero(V.metros) .. " m")
	end
	-- botão soltar: contagem de cartas
	V.soltar.cont:definir(("%d/%d"):format(B.bolsa, B.bolsaMax))
	V.soltar.alpha = B.bolsa > 0 and 1 or 0.55
end

-- faixa de dica no rodapé (rotas de tutorial)
local function mostrarDica(texto)
	if V.faixaDica then display.remove(V.faixaDica) end
	local _, _, _, B = Tela.area()
	local g = display.newGroup(); V.hudGrupo:insert(g)
	local t = Fonte.texto(nil, texto, 0, 0, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false, largura = 250 })
	UI.painel(g, 0, 0, t.largura + 18, t.altura + 12, "creme")
	g:insert(t)
	g.x, g.y = 240, B - (t.altura + 12) / 2 - 4
	g.alpha = 0
	transition.to(g, { alpha = 1, time = 200 })
	transition.to(g, { alpha = 0, delay = 4200, time = 400, onComplete = function() if V and V.faixaDica == g then V.faixaDica = nil end display.remove(g) end })
	V.faixaDica = g
	Som.tocar("menu", 0.6)
end

-- ------------------------------------------------------------------ pacotes (física)
local function soltarPacote()
	local B = V.balao
	if V.fim or V.pausado or B.caiu then return end
	if B.bolsa <= 0 then
		if V.t - (V.avisoVazio or -9) > 1.2 then V.avisoVazio = V.t; textoFlutuante(B.x, B.y + 34, "Bolsa vazia", C.creme); Som.tocar("erro") end
		return
	end
	if V.t - (V.ultimoSoltar or -9) < 0.3 then return end
	V.ultimoSoltar = V.t
	B.bolsa = B.bolsa - 1
	local p = Atlas.imagem(V.camadas.pacotes, "objetos", "pacote")
	p.x, p.y = B.x, B.y + 26
	physics.addBody(p, "dynamic", { density = 1.2, friction = 0.6, bounce = 0.25 })
	p.linearDamping = 0.15
	p:setLinearVelocity(B.vx * 0.85, math.max(30, B.vy * 0.5 + 40))
	p.angularVelocity = (math.random() - 0.5) * 120
	p.nasceu = V.t
	p:addEventListener("collision", function(e)
		if e.phase ~= "began" or p.resolvido then return end
		local o = e.other
		if o.tipo == "fenda" and not o.dono.entregue then p.naFenda = o.dono
		elseif o.tipo == "ilha" then p.ilha = o.dono; p.pousou = p.pousou or V.t end
	end)
	V.pacotes[#V.pacotes + 1] = p
	Som.tocar("soltar")
	Vibra.curta(false)
end

local function entrega(caixa, p, direto)
	if not Objetos.entregar(caixa) then return end
	local B = V.balao
	V.entregas = V.entregas + 1
	if direto then V.combo = V.combo + 1 end
	local mult = math.max(1, V.combo)
	local pts = direto and 150 * mult or 80
	V.pontos = V.pontos + pts
	V.selos = V.selos + 3
	B.comb = math.min(B.combMax, B.comb + 25)
	V.maxCombo = math.max(V.maxCombo, V.combo)
	explosao("confete", caixa.x, caixa.y - 20)
	Som.tocar(direto and "entrega" or "quase")
	Vibra.curta(true)
	local msg = direto and (mult > 1 and ("Na caixa! x" .. mult) or "Na caixa!") or "Na porta!"
	textoFlutuante(caixa.x, caixa.y - 46, msg, direto and C.ouro or C.creme, direto and 2 or 1)
	textoFlutuante(caixa.x, caixa.y - 26, "+" .. pts, C.creme)
	Perfil.dados.stats.entregas = Perfil.dados.stats.entregas + 1
	Perfil.dados.stats.combo = math.max(Perfil.dados.stats.combo, V.combo)
end

local function atualizarPacotes()
	for i = #V.pacotes, 1, -1 do
		local p = V.pacotes[i]
		local remover = false
		if p.naFenda and not p.resolvido then
			p.resolvido = true
			entrega(p.naFenda, p, true)
			remover = true
		elseif p.ilha and not p.resolvido and V.t - p.pousou > 0.45 then
			p.resolvido = true
			if not p.ilha.entregue and math.abs(p.x - p.ilha.x) < 48 then entrega(p.ilha, p, false); remover = true
			else
				textoFlutuante(p.x, p.y - 14, "Já entregue", C.creme)
				transition.to(p, { alpha = 0, delay = 400, time = 300 })
				p.apagar = V.t + 0.8
			end
		elseif p.y > 300 or (p.apagar and V.t > p.apagar) or V.t - p.nasceu > 9 then
			if not p.resolvido then
				V.combo = 0
				Som.tocar("perdeu")
				textoFlutuante(math.max(V.camX + 30, p.x), 236, "Carta perdida", C.coral)
			end
			remover = true
		end
		if remover then
			physics.removeBody(p)
			if p.resolvido and p.naFenda then
				transition.to(p, { alpha = 0, xScale = 0.4, yScale = 0.4, time = 140, onComplete = function() display.remove(p) end })
			else
				display.remove(p)
			end
			table.remove(V.pacotes, i)
		end
	end
end

-- ------------------------------------------------------------------ eventos dos objetos
local function eventos(nome, o)
	local B = V.balao
	if nome == "carta" then
		Som.tocar("carta")
		V.pontos = V.pontos + 10
		textoFlutuante(o.x, o.y - 14, "+1 carta", C.creme)
	elseif nome == "bolsaCheia" then
		if V.t - (V.avisoCheia or -9) > 1.5 then V.avisoCheia = V.t; textoFlutuante(o.x, o.y - 14, "Bolsa cheia!", C.coral) end
	elseif nome == "selo" then
		V.selos = V.selos + 1
		V.pontos = V.pontos + 5
		Som.tocar("selo", 0.8, 30)
		if V.t - (V.ultimaFaisca or -9) > 0.08 then V.ultimaFaisca = V.t; explosao("faiscas", o.x, o.y) end
	elseif nome == "combustivel" then
		B.comb = math.min(B.combMax, B.comb + 35)
		Som.tocar("combustivel")
		textoFlutuante(o.x, o.y - 14, "+35", C.ouro)
	elseif nome == "passaroPerto" then
		Som.tocar("passaro", 0.6, 300)
	elseif nome == "bicada" then
		local morreu, feriu = B:ferir(70)
		if feriu then
			explosao("penas", o.x, o.y)
			Som.tocar("dano"); Som.tocar("passaro")
			Vibra.curta(true); tremer(4)
			hudRemendos()
			textoFlutuante(B.x, B.y - 34, "Bicada!", C.coral)
		end
		if morreu then cena:queda() end
	elseif nome == "raioAviso" then
		Som.tocar("raio_aviso", 0.7, 200)
	elseif nome == "raio" then
		Som.tocar("trovao", 0.8, 200)
		clarao(0.35); tremer(2)
	elseif nome == "choque" then
		local morreu, feriu = B:ferir(90)
		if feriu then
			explosao("faiscas", B.x, B.y - 6)
			Som.tocar("dano")
			Vibra.curta(true); tremer(6); clarao(0.6)
			hudRemendos()
			textoFlutuante(B.x, B.y - 34, "Choque!", C.ouro)
		end
		if morreu then cena:queda() end
	end
end

-- ------------------------------------------------------------------ montagem
local function carregarRota(id)
	local sc = Cena.load("rotas/" .. id .. ".scene.json")
	local meta = sc:withProp("tipo", "rota")[1]
	V.L = sc.width
	V.nome = meta and meta.props.nome or id
	V.regiao = meta and meta.props.regiao or "amanhecer"
	V.objetivo = meta and meta.props.objetivo or 2
	V.lista = Objetos.preparar(sc.entities)
	V.caixas = 0
	for _, o in ipairs(V.lista) do
		if o.tipo == "caixa" then V.caixas = V.caixas + 1 end
		if o.tipo == "vila" and o.props.papel == "chegada" then V.chegadaX = o.x end
	end
	V.chegadaX = V.chegadaX or (V.L - 90)
end

local function estenderInfinito()
	while V.geradoAte < V.camX + V.viewW + 900 do
		local novos = Objetos.preparar(V.gerador:trecho(V.geradoAte))
		for _, o in ipairs(novos) do V.lista[#V.lista + 1] = o end
		V.geradoAte = V.geradoAte + Gerador.TRECHO
		-- reordena só o que ainda não entrou em cena
		local resto = {}
		for i = V.prox, #V.lista do resto[#resto + 1] = V.lista[i] end
		table.sort(resto, function(a, b) return a.inicio < b.inicio end)
		for i, o in ipairs(resto) do V.lista[V.prox + i - 1] = o end
	end
end

function cena:create(e)
	local params = e.params or {}
	local view = self.view
	local L, T, R, B = Tela.tudo()
	V = {
		modo = params.modo or "campanha", rota = params.rota or "r1-1",
		t = 0, camX = 0, viewW = R - L, tremor = 0, pontos = 0, selos = 0, entregas = 0, combo = 0, maxCombo = 0,
		toques = {}, teclaSegura = false, pacotes = {}, ativos = {}, prox = 1, evento = eventos, mostrarDica = mostrarDica,
	}
	if V.modo == "campanha" then
		carregarRota(V.rota)
	else
		V.L = 1e9
		V.objetivo = 0
		V.regiao = "amanhecer"
		V.gerador = Gerador.novo(params.semente)
		V.lista, V.geradoAte = {}, 0
		V.chegadaX = nil
	end
	local ri, R0 = regiaoIndice(V.regiao)
	V.R = R0
	V.chuvaGlobal = R0.chuva

	physics.start()
	physics.setGravity(0, 9.8)
	physics.setDrawMode("normal")

	-- camadas
	local fundo = display.newGroup(); view:insert(fundo)
	local mundo = display.newGroup(); view:insert(mundo)
	local frente = display.newGroup(); view:insert(frente)
	local clima = display.newGroup(); view:insert(clima)
	local hud = display.newGroup(); view:insert(hud)
	V.mundo = mundo
	V.hudGrupo = hud
	V.camadas = {}
	for _, nome in ipairs({ "ventos", "cenario", "itens", "pacotes", "balao", "ameacas", "dicas", "efeitos" }) do
		local g = display.newGroup(); mundo:insert(g); V.camadas[nome] = g
	end
	V.ceu = Parallax.novo(fundo, frente, V.regiao)
	if V.chuvaGlobal then
		V.chuva = Atlas.emissor(clima, "chuva")
		V.chuva.x, V.chuva.y = (L + R) / 2 + 40, T - 10
		V.chuva.sourcePositionVariancex = (R - L) / 2 + 60
	end
	V.clarao = display.newRect(clima, (L + R) / 2, (T + B) / 2, R - L + 4, B - T + 4)
	V.clarao:setFillColor(1, 0.97, 0.9); V.clarao.alpha = 0

	V.balao = Balao.novo(V.camadas.balao, 150, 130)

	-- controles: área inteira de "segurar" + botão SOLTAR + pausa
	local toque = display.newRect(hud, (L + R) / 2, (T + B) / 2, R - L + 4, B - T + 4)
	toque.isVisible = false; toque.isHitTestable = true
	toque:addEventListener("touch", function(ev)
		if ev.phase == "began" then
			V.toques[ev.id] = true
			display.getCurrentStage():setFocus(toque, ev.id)
			if V.intro then cena:comecar() end
		elseif ev.phase == "ended" or ev.phase == "cancelled" then
			V.toques[ev.id] = nil
			display.getCurrentStage():setFocus(nil, ev.id)
		end
		return true
	end)
	V.areaToque = toque
	criarHUD(hud)
	local SL, ST, SR, SB = Tela.area()
	local canhoto = Perfil.dados.opcoes.canhoto
	local sx = canhoto and (SL + 34) or (SR - 34)
	local s = display.newGroup(); hud:insert(s)
	s.x, s.y = sx, SB - 32
	UI.painel(s, 0, 0, 60, 58, "coral")
	UI.icone(s, "carta", 0, -12, 2)
	Fonte.texto(s, "SOLTAR", 0, 8, { alinhar = "centro", ancoraY = 0.5, cor = C.branco })
	s.cont = Fonte.texto(s, "0/3", 0, 20, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	local alvo = display.newRect(s, 0, 0, 64, 62); alvo.isVisible = false; alvo.isHitTestable = true
	alvo:addEventListener("touch", function(ev)
		if ev.phase == "began" then
			s.y = SB - 31
			soltarPacote()
			display.getCurrentStage():setFocus(alvo, ev.id)
		elseif ev.phase == "ended" or ev.phase == "cancelled" then
			s.y = SB - 32
			display.getCurrentStage():setFocus(nil, ev.id)
		end
		return true
	end)
	V.soltar = s
	V.soltar.alvo = alvo

	-- teclado
	V.tratador = Teclado.empilhar(function(ev)
		local k = ev.tecla
		if V.fim then return ev.nome == "voltar" end
		if k == "space" or k == "up" or k == "w" or k == "buttonA" then
			V.teclaSegura = ev.fase == "down"
			if V.intro and ev.fase == "down" then cena:comecar() end
			return true
		elseif (k == "down" or k == "s" or k == "x" or ev.nome == "ok" or k == "buttonB") and ev.fase == "down" then
			soltarPacote() return true
		elseif (ev.nome == "voltar" or k == "p") and ev.fase == "down" then
			cena:pausar() return true
		elseif DEV and ev.fase == "down" then
			if k == "f2" then V.debugFisica = not V.debugFisica; physics.setDrawMode(V.debugFisica and "hybrid" or "normal") return true end
			if k == "f3" then V.balao.inv = 9999 return true end
			if k == "f4" and V.chegadaX then V.balao.x = V.chegadaX - 500 return true end
			if k == "f5" then V.balao.bolsa = V.balao.bolsaMax; V.balao.comb = V.balao.combMax return true end
		end
		return false
	end)

	-- faixa de abertura: nome da rota e objetivo; o voo começa ao tocar/segurar
	local intro = display.newGroup(); hud:insert(intro)
	local titulo = V.modo == "campanha" and (("Rota %d-%d"):format(ri, tonumber(V.rota:match("%-(%d)")) or 1)) or "Modo infinito"
	local sub = V.modo == "campanha" and V.nome or "Voo sem fim"
	UI.painel(intro, 316, 104, 250, 74, "papel")
	Fonte.texto(intro, titulo, 316, 84, { alinhar = "centro", ancoraY = 0.5, cor = C.vermelho, contorno = false })
	Fonte.texto(intro, sub, 316, 100, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, escala = 2, contorno = false })
	local meta = V.modo == "campanha" and ("Objetivo: entregar %d de %d cartas"):format(V.objetivo, V.caixas) or "Entregas dão combustível"
	Fonte.texto(intro, meta, 316, 122, { alinhar = "centro", ancoraY = 0.5, cor = C.tinta, contorno = false })
	local dica = Fonte.texto(intro, "Segure para decolar", 150, 176, { alinhar = "centro", ancoraY = 0.5, cor = C.creme })
	transition.blink(dica, { time = 1400 })
	V.intro = intro
	V.dicaIntro = dica

	Som.musica(R0.musica)
	self:posicionarCamera(0)
end

function cena:comecar()
	if not V.intro then return end
	transition.cancel(V.dicaIntro)
	local intro = V.intro
	V.intro = nil
	transition.to(intro, { alpha = 0, y = -20, time = 300, onComplete = function() display.remove(intro) end })
	Perfil.dados.stats.voos = Perfil.dados.stats.voos + 1
end

function cena:posicionarCamera(dt)
	local B = V.balao
	local alvo = B.x - V.viewW * 0.32
	if V.modo == "campanha" then alvo = math.min(alvo, V.L - V.viewW) end
	V.camX = math.max(0, alvo)
	local l = Tela.tudo()
	local ox, oy = 0, 0
	if V.tremor > 0 then
		ox, oy = (math.random() - 0.5) * V.tremor, (math.random() - 0.5) * V.tremor
		V.tremor = math.max(0, V.tremor - dt * 18)
	end
	V.mundo.x = math.floor(l - V.camX + ox)
	V.mundo.y = math.floor(oy)
	V.ceu:atualizar(V.camX)
end

local function atualizarObjetos(dt)
	if V.modo == "infinito" then estenderInfinito() end
	local lista = V.lista
	while V.prox <= #lista and lista[V.prox].inicio < V.camX + V.viewW + 120 do
		local o = lista[V.prox]
		V.prox = V.prox + 1
		Objetos.criar(o, V)
		V.ativos[#V.ativos + 1] = o
	end
	for i = #V.ativos, 1, -1 do
		local o = V.ativos[i]
		if not o.morto then Objetos.atualizar(o, V, dt) end
		if o.morto or o.fim < V.camX - 200 or (o.tipo == "passaro" and o.x < V.camX - 60) then
			if o.vivo then Objetos.destruir(o) end
			table.remove(V.ativos, i)
		end
	end
end

local function ventoNoBalao()
	local B = V.balao
	local vx, vy = 0, 0
	for _, o in ipairs(V.ativos) do
		if o.tipo == "vento" then
			local k = Objetos.pesoVento(o, B.x, B.y)
			if k > 0 then vx = vx + (o.vx or 0) * k; vy = vy + (o.vy or 0) * k end
		elseif o.tipo == "tempestade" then
			vy = vy + Objetos.ventoTempestade(o, B.x, B.y)
		end
	end
	return { vx = vx, vy = vy }
end

local function velocidadeBase()
	if V.modo == "campanha" then return 62 end
	return 62 + math.min(34, (V.metros or 0) / 60)
end

function cena:quadro(dt)
	if V.pausado or not V.balao then return end
	V.t = V.t + dt
	local B = V.balao
	local segurando = (next(V.toques) ~= nil or V.teclaSegura) and not V.fim and not V.intro
	if V.fim and not B.caiu then segurando = B.y > 140 end -- depois da chegada, o balão paira sozinho
	if V.intro then
		-- antes de decolar: balão parado na vila de partida, respirando
		B.t = B.t + dt
		B.g.y = B.y + math.sin(B.t * 2) * 1.5
		self:posicionarCamera(dt)
		atualizarObjetos(0)
		atualizarHUD()
		return
	end
	local vento = ventoNoBalao()
	local base = V.fim and 20 or velocidadeBase()
	B:atualizar(dt, segurando, vento, base)
	-- mar de nuvens: o cesto molha e rasga um remendo; o balão quica para cima
	if B.y >= Balao.CHAO and not B.caiu and not V.fim then
		B.y = Balao.CHAO
		local morreu = false
		if B.inv <= 0 then
			morreu = B:ferir(-120)
			Som.tocar("bate"); Som.tocar("dano"); Vibra.curta(true); tremer(3)
			explosao("fumaca", B.x, B.y + 20)
			hudRemendos()
			textoFlutuante(B.x, B.y - 34, "Cesto molhado!", C.celeste)
		else
			B.vy = -110
		end
		if morreu then self:queda() end
	end
	-- região muda no infinito
	if V.modo == "infinito" then
		local reg = Gerador.regiao(B.x)
		if reg ~= V.regiao then
			V.regiao = reg
			local _, R = regiaoIndice(reg)
			V.ceu:trocar(reg, 1800)
			Som.musica(R.musica)
			if R.chuva and not V.chuva then
				local L, T, Rr = Tela.tudo()
				V.chuva = Atlas.emissor(V.clarao.parent, "chuva")
				V.chuva.x, V.chuva.y = (L + Rr) / 2 + 40, T - 10
				V.chuva.sourcePositionVariancex = (Rr - L) / 2 + 60
				V.chuvaGlobal = true
			elseif not R.chuva and V.chuva then
				V.chuva:stop()
				local c = V.chuva
				timer.performWithDelay(1500, function() display.remove(c) end)
				V.chuva = nil
				V.chuvaGlobal = false
			end
			UI.aviso(R.nome, "balao", "estrela")
		end
	end
	self:posicionarCamera(dt)
	atualizarObjetos(dt)
	atualizarPacotes()
	atualizarHUD()
	-- chegada (campanha)
	if V.chegadaX and not V.fim and B.x >= V.chegadaX - 70 then
		self:terminar(V.entregas >= V.objetivo, V.entregas >= V.objetivo and "Chegou à agência!" or ("Faltaram %d entregas"):format(V.objetivo - V.entregas))
	end
	-- sem combustível e sem remendos: a queda termina o voo
	if B.caiu and not V.fim and B.y > 250 then
		self:terminar(false, "O balão rasgou")
	end
end

function cena:queda()
	Som.tocar("derrota")
	Vibra.curta(true)
end

-- ------------------------------------------------------------------ fim
function cena:terminar(sucesso, motivo)
	if V.fim then return end
	V.fim = true
	local P = Perfil.dados
	local B = V.balao
	local r = { sucesso = sucesso, motivo = motivo, modo = V.modo, rota = V.rota, nome = V.nome, pontos = V.pontos, selos = V.selos,
		entregas = V.entregas, caixas = V.caixas, objetivo = V.objetivo, combo = V.maxCombo }
	local bonus = 0
	if V.modo == "campanha" then
		local estrelas = 0
		if sucesso then
			estrelas = 1
			if V.entregas >= V.caixas then estrelas = estrelas + 1 end
			if not B.perdeuRemendo then estrelas = estrelas + 1; P.stats.intacto = true end
		end
		local antes = P.estrelas[V.rota] or 0
		r.estrelas, r.novas = estrelas, math.max(0, estrelas - antes)
		bonus = r.novas * 10
		P.estrelas[V.rota] = math.max(antes, estrelas)
		r.recordePontos = V.pontos > (P.pontos[V.rota] or 0) and sucesso
		if sucesso then P.pontos[V.rota] = math.max(P.pontos[V.rota] or 0, V.pontos) end
	else
		r.metros = V.metros or 0
		r.recorde = r.metros > P.recorde
		P.recorde = math.max(P.recorde, r.metros)
		bonus = math.floor(r.metros / 100)
	end
	r.bonus = bonus
	P.selos = P.selos + V.selos + bonus
	P.stats.selosTotal = P.stats.selosTotal + V.selos + bonus
	Perfil.salvar()
	r.conquistas = Conquistas.verificar(true)
	Som.tocar(sucesso and "vitoria" or "derrota")
	if sucesso then Som.musica(nil) end
	B.fumaca:stop()
	timer.performWithDelay(sucesso and 900 or 700, function()
		if not V or V.saindo then return end
		composer.showOverlay("cenas.resultado", { isModal = true, effect = "fade", time = 250, params = r })
	end)
end

-- ------------------------------------------------------------------ pausa
function cena:pausar()
	if V.pausado or V.fim then return end
	V.pausado = true
	V.toques = {}
	V.teclaSegura = false
	physics.pause()
	Som.abafar(true)
	composer.showOverlay("cenas.pausa", { isModal = true, effect = "fade", time = 150, params = { modo = V.modo, rota = V.rota } })
end

function cena:retomar()
	if not V or not V.pausado or V.saindo then return end
	V.pausado = false
	physics.start()
	Som.abafar(false)
	V.ultimo = system.getTimer()
end

function cena:sair(destino, params)
	if V then V.saindo = true end
	composer.gotoScene(destino, { effect = "fade", time = 300, params = params })
end

-- ------------------------------------------------------------------ ciclo
local function aoQuadro()
	if not V then return end
	local agora = system.getTimer()
	local dt = math.min(0.05, (agora - (V.ultimo or agora)) / 1000)
	V.ultimo = agora
	cena:quadro(dt)
end

local function aoSistema(e)
	if e.type == "applicationSuspend" and V and not V.fim then cena:pausar() end
end

function cena:show(e)
	if e.phase == "did" then
		V.ultimo = system.getTimer()
		Runtime:addEventListener("enterFrame", aoQuadro)
		Runtime:addEventListener("system", aoSistema)
	end
end

function cena:hide(e)
	if e.phase == "will" then
		Runtime:removeEventListener("enterFrame", aoQuadro)
		Runtime:removeEventListener("system", aoSistema)
	end
end

function cena:destroy()
	Runtime:removeEventListener("enterFrame", aoQuadro)
	Runtime:removeEventListener("system", aoSistema)
	if V then
		Teclado.remover(V.tratador)
		for _, o in ipairs(V.ativos) do if o.vivo then Objetos.destruir(o) end end
		for _, p in ipairs(V.pacotes) do physics.removeBody(p) end
	end
	physics.stop()
	V = nil
end

cena:addEventListener("create", cena)
cena:addEventListener("show", cena)
cena:addEventListener("hide", cena)
cena:addEventListener("destroy", cena)
-- acesso para testes e para o depurador da IDE
function cena.estado() return V end
function cena.soltar() soltarPacote() end
return cena
