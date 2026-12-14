-- Executado em uma cópia temporária pelo teste-ui.ps1, sem usar o save.
local unpack = table.unpack or unpack
local M = {}
function M.run(capturar)
	local Tela = require("lib.tela")
	local E, UI, Input = require("lib.estado"), require("lib.ui"), require("lib.input")
	local Opcoes = require("lib.opcoes")
	local Mundo = require("lib.mundo")
	local Som = require("lib.som")
	Som.musica = function() end
	E.salvar = function() error("gravação inesperada durante o teste") end
	local textos, paineis, alvos, falhas, total = {}, {}, {}, {}, 0
	local texto, painel = UI.texto, UI.painel
	function UI.painel(...)
		local p = painel(...)
		paineis[#paineis+1] = p
		return p
	end
	function UI.texto(...)
		local t = texto(...)
		textos[#textos+1] = {obj=t, painel=paineis[#paineis]}
		return t
	end
	local function visivel(o)
		if not o or not o.parent then return false end
		while o do
			if o.isVisible == false then return false end
			o=o.parent
		end
		return true
	end
	local function alvo(o) alvos[#alvos+1] = o end
	-- As cenas descartadas sem transição não devem reter os menus de teste.
	local menus = {}
	local empilhar = Input.empilharMenu
	function Input.empilharMenu(fn)
		menus[#menus+1]=fn
		empilhar(fn)
	end
	local realRect=display.newRect
	function display.newRect(...)
		local r=realRect(...)
		local add=r.addEventListener
		function r:addEventListener(tipo,fn)
			if tipo=="touch" and self.width<440 then alvo(self) end
			return add(self,tipo,fn)
		end
		return r
	end
	local function erro(n,m) falhas[n.." "..m]=true end
	local function tocar(x,y)
		for _,a in ipairs(alvos) do
			if a.parent and visivel(a.parent) and (a.isVisible or a.isHitTestable) then
				local r=a.contentBounds
				if x>=r.xMin and x<r.xMax and y>=r.yMin and y<r.yMax then
					a:dispatchEvent({name="touch",phase="began",x=x,y=y,id=1})
					return
				end
			end
		end
		error("toque sem destino "..x..","..y)
	end
	local function shot(n,view)
		total=total+1
		local l,t,r,b=unpack(Tela.simulada)
		for _,v in ipairs(textos) do
			local o=v.obj
			if visivel(o) and o.text~="" then
				local a=o.contentBounds
				local p=visivel(v.painel) and v.painel.contentBounds or {xMin=l,yMin=t,xMax=r,yMax=b}
				if a.xMin<p.xMin+1 or a.yMin<p.yMin+1 or a.xMax>p.xMax-1 or a.yMax>p.yMax-1 then
					erro(n,("fora da caixa %s [%.1f,%.1f..%.1f,%.1f]"):format(o.text,a.xMin,a.yMin,a.xMax,a.yMax))
				end
			end
		end
		local usados={}
		for _,v in ipairs(alvos) do
			if v.parent and visivel(v.parent) and (v.isVisible or v.isHitTestable) then
				local a=v.contentBounds
				if a.xMin<l or a.yMin<t or a.xMax>r or a.yMax>b or a.xMax-a.xMin<33 or a.yMax-a.yMin<33 then
					erro(n,("alvo %.1f,%.1f %.1fx%.1f"):format(a.xMin,a.yMin,v.width,v.height))
				end
				for _,u in ipairs(usados) do
					if a.xMin<u.xMax and a.xMax>u.xMin and a.yMin<u.yMax and a.yMax>u.yMin then erro(n,"alvos sobrepostos") end
				end
				usados[#usados+1]=a
			end
		end
		if capturar then
			local w,h=Tela.tamanho()
			-- A raiz do mapa inclui tiles fora da câmera.
			local recorte=display.newContainer(w,h)
			recorte.x,recorte.y=240,135
			recorte:insert(view)
			view.x,view.y=-240,-135
			capturar(n,recorte)
			display.getCurrentStage():insert(view)
			view.x,view.y=0,0
			display.remove(recorte)
		end
	end
	local function limpar()
		for _,fn in ipairs(menus) do Input.desempilharMenu(fn) end
		menus={}
		textos,paineis,alvos={},{},{}
	end
	local function cena(id,n,idx)
		limpar()
		local scene=require("cenas."..id)
		scene.view=display.newGroup()
		scene:create({})
		scene:show({phase="will"})
		if idx then
			for i=2,idx do scene.despachar("baixo") end
			limpar()
			scene.despachar("ok")
		end
		if id=="gameover" then
			local corpo=scene.view[4].contentBounds
			assert(corpo.yMax+4<=paineis[1].contentBounds.yMin, "menu cobre a mensageira")
		end
		shot(n,scene.view)
		if idx==2 or idx==3 then
			tocar(214,231)
			shot(n.."-2",scene.view)
			tocar(66,231)
		end
		scene:hide({phase="will"})
		display.remove(scene.view)
	end
	for _,size in ipairs({{1920,1080},{2772,1280},{2520,1080},{1600,1200}}) do
		local k=math.min(size[1]/480,size[2]/270)
		local w,h=math.floor(size[1]/k),math.floor(size[2]/k)
		Tela.largura,Tela.altura=w,h
		local x,y=math.ceil((480-w)/2),math.ceil((270-h)/2)
		Tela.simulada={x+(w>480 and 24 or 6),y+4,480-x-6,270-y-10}
		E.reiniciar()
		E.G.moedas=123456789
		for _,id in ipairs(require("dados.itens")._ordem) do E.G.inventario[id]=999 end
		for _,m in ipairs(require("dados.missoes")) do E.iniciarMissao(m.id) end
		E.G.cores={papel=true,bambu=true}
		E.G.visitados=setmetatable({},{__index=function() return true end})
		E.existe=function() return false end
		cena("titulo","titulo")
		E.existe=function() return true end
		cena("titulo","continuar")
		cena("gameover","derrota")
		cena("pausa","pausa")
		for i,n in pairs({[2]="mochila",[3]="missoes",[4]="mapa",[6]="controles"}) do cena("pausa",n,i) end
		for _,id in ipairs({"opcoes","creditos","kami","brasa","hud","dialogo","longo","sem-retrato"}) do
			limpar()
			local view=display.newGroup()
			if id=="opcoes" then Opcoes.tela(view)
			elseif id=="creditos" then Opcoes.creditos(view)
			elseif id=="hud" then
				Mundo.iniciar(view)
				UI.criarHUD(Mundo.gHud)
				Input.criarToque(Mundo.gHud)
				E.G.cores={}
				Mundo.carregarMapa("vila","cais")
				Mundo.atualizar(1/60)
				UI.atualizarHUD()
				UI.aviso("Uma nova cor voltou ao arquipélago.")
			elseif id=="dialogo" or id=="longo" or id=="sem-retrato" then
				local t=id=="dialogo" and "Olá, mensageira!" or string.rep("As folhas voltaram a brilhar na Ilha do Bambu. ",10)..string.rep("ação",48)
				UI.dialogo(view,{linhas={{q=id~="sem-retrato" and "sumire" or nil,t=t}}})
				UI._dlg("ok")
			else require("lib.loja").abrir(view,id) end
			shot(id,view)
			if id=="opcoes" then
				local antes=Opcoes.v.musica
				tocar(354,51)
				assert(Opcoes.v.musica<antes,"toque para diminuir")
				tocar(390,51)
				assert(math.abs(Opcoes.v.musica-antes)<0.001,"toque para aumentar")
			elseif id=="hud" then
				local pausa=false
				UI.hud.aoPausar=function() pausa=true end
				local pb=UI.hud.pausa
				pb:dispatchEvent({name="touch",phase="began",x=pb.x,y=pb.y,id=1})
				assert(pausa, "pausa não respondeu")
				Mundo.limparMapa()
				UI.mundo=nil
			end
			if id=="dialogo" or id=="longo" or id=="sem-retrato" then
				local acao=UI._dlg
				for i=1,100 do
					acao("ok")
					if view.numChildren==0 then break end
					acao("ok")
					shot(id..i,view)
					assert(i<100,"diálogo sem fim")
				end
			end
			display.remove(view)
		end
	end
	local erros={}
	for msg in pairs(falhas) do erros[#erros+1]=msg end
	table.sort(erros)
	assert(#erros==0,table.concat(erros,"\n"))
	return "UI OK "..total.." cenas, ".._VERSION
end
return M
