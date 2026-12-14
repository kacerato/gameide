-- Maré de Cores · quebra-cabeça de rotas no recife
display.setStatusBar(display.HiddenStatusBar)
display.setDefault("magTextureFilter","nearest")
display.setDefault("minTextureFilter","nearest")
if system.getInfo("platform")=="android" then
    native.setProperty("androidSystemUiVisibility","immersiveSticky")
end
local O = require("oceano")
local I = require("painel")
local Fases = require("fases")
local Correntes = require("correntes")
local json = require("json")

local arquivo=system.pathForFile("mare-v1.json",system.DocumentsDirectory)
local progresso={completos=0,perolas={}}
do
    local f=io.open(arquivo,"r")
    if f then
        local ok,s=pcall(json.decode,f:read("*a"))
        f:close()
        if ok and type(s)=="table" and type(s.perolas)=="table" and type(s.completos)=="number" then
            progresso=s
        end
    end
    O.mudo=progresso.mudo
end
local function salvar()
    progresso.mudo=O.mudo
    local f=io.open(arquivo,"w")
    if f then f:write(json.encode(progresso)) f:close() end
end

local mar=display.newGroup()
local animarMar=O.criarFundo(mar)
local camada=display.newGroup()
local cena=I.grupo(camada)
local particulas=display.newGroup()
local quadro,modo,agora=0,"",0
local titulo,mapa,joia,manual,pausa,fim,abrir,partida,aposAjuda
local nivel,jogo,fase
local pulso={}
local toqueJogo,placar
local especieCor={"ff703e","ffdb55","45edac","ff71ab","56c6ff","bc97ff"}
local function criar(id)
    modo=id
    quadro=agora
    display.remove(cena)
    cena=I.grupo(camada)
    pulso={}
    toqueJogo,placar=nil,nil
    I.limpar()
end
local function boiar(a,dx,dy,freq)
    pulso[#pulso+1]={a=a,x=a.x,y=a.y,dx=dx,dy=dy,f=freq or 1.7}
    return a
end
local function som()
    I.redondo(cena,908,48,O.mudo and 8 or 7,function()
        O.alternar()
        salvar()
        if modo=="titulo" then titulo() else pausa() end
    end)
end
local function medidor(g,x,y)
    local n=0
    for i=1,#Fases do
        if progresso.perolas[tostring(i)] then n=n+1 end
    end
    I.perola(g,x-44,y,1.1,true)
    I.texto(g,n.." / "..#Fases,x+8,y,22,I.luz)
end
local function proxima()
    abrir(math.min(progresso.completos+1,#Fases))
end

titulo=function()
    criar("titulo")
    boiar(O.lia(cena,"mergulho",120,259,2.6),7,11,1.35)
    local logo=display.newImageRect(cena,"assets/titulo.png",540,248)
    logo.x,logo.y=478,168
    boiar(logo,0,4,1.45)
    local grupo={{1,812,198,2.6},{2,857,262,2},{3,757,300,1.8},{4,163,109,1.9},{5,222,388,1.6}}
    for k,f in ipairs(grupo) do
        boiar(O.peixe(cena,f[1],f[2],f[3],f[4],k<4 and -1 or 1),8,8,1.4+k*.09)
    end
    local completo=progresso.completos==#Fases
    local label=progresso.completos==0 and "Jogar" or completo and "Rejogar" or "Continuar"
    I.botao(cena,480,366,258,label,completo and function() abrir(1) end or proxima,true,2)
    I.botao(cena,480,448,218,"Recifes",mapa)
    I.redondo(cena,52,48,5,manual)
    som()
end

mapa=function()
    criar("mapa")
    I.redondo(cena,52,48,6,titulo)
    I.painel(cena,480,266,590,458)
    I.texto(cena,"Mapa dos recifes",445,87,32,I.luz)
    medidor(cena,695,88)
    for i,f in ipairs(Fases) do
        local n=i
        local x=291+(i-1)%3*189
        local y=170+math.floor((i-1)/3)*112
        local b=I.grupo(cena,x,y)
        local livre=i<=progresso.completos+1
        local completo=i<=progresso.completos
        I.caixa(b,0,2,171,98,I.tinta,14)
        I.caixa(b,0,-1,169,95,livre and (completo and "147477" or I.mar) or "152944",14)
        if livre then
            O.peixe(b,(i-1)%6+1,0,-15,1.45)
            I.alvo(b,x,y,171,100,function() abrir(n) end)
        else
            I.circulo(b,0,-16,14,"356382")
            I.circulo(b,0,-16,9,"152944")
            I.caixa(b,0,-7,33,23,"356382",5)
            I.circulo(b,0,-7,4,I.tinta)
        end
        I.texto(b,("%02d"):format(i),-61,-26,16,livre and I.sol or "6aa2b6")
        I.texto(b,f.nome,0,27,16,livre and I.luz or "87afc9",154)
        if completo then I.perola(b,59,-26,.86,progresso.perolas[tostring(i)]) end
    end
    I.texto(cena,"Preencha todo o recife para ganhar uma pérola.",480,463,18,I.agua,538)
end

manual=function()
    aposAjuda=modo=="pausa" and pausa or modo=="jogo" and partida or titulo
    criar("manual")
    I.painel(cena,480,266,624,462)
    I.texto(cena,"Reúna os pares",480,86,36,I.luz)
    local ps={{358,150},{421,150},{484,150},{484,199},{547,199},{610,199}}
    for i,v in ipairs(ps) do
        local x,y=v[1],v[2]
        I.circulo(cena,x,y,10,especieCor[1])
        if i>1 then
            local q=ps[i-1]
            I.caixa(cena,(x+q[1])/2,(y+q[2])/2,math.max(18,x-q[1]),math.max(18,y-q[2]),especieCor[1])
        end
    end
    O.peixe(cena,1,358,150,2.5)
    O.peixe(cena,1,610,199,2.5,-1)
    I.texto(cena,"Arraste de um peixe até seu par, sem cruzar trilhas.",480,260,21,I.luz,572)
    I.texto(cena,"Mova na horizontal ou vertical. Desvie dos corais.",480,296,20,I.luz,568)
    I.texto(cena,"Toque em um peixe conectado para apagar a trilha.",480,332,19,I.agua,564)
    I.texto(cena,"Bônus de pérola ao usar todas as casas livres.",480,370,19,I.sol,560)
    I.botao(cena,480,436,222,"Entendi",aposAjuda,true)
end

pausa=function()
    criar("pausa")
    I.painel(cena,480,267,422,460)
    I.texto(cena,"Pausa",480,94,36,I.luz)
    I.botao(cena,480,179,300,"Continuar",partida,true,2)
    I.botao(cena,480,264,300,"Como jogar",manual)
    I.botao(cena,480,340,300,"Reiniciar",function() abrir(nivel) end)
    I.botao(cena,480,416,300,"Menu inicial",titulo)
    som()
end

local function concluir()
    local _,total=jogo:contar()
    joia=total==jogo.casas
    if joia then progresso.perolas[tostring(nivel)]=true end
    progresso.completos=math.max(nivel,progresso.completos)
    salvar()
    modo="festa"
    quadro=agora
    toqueJogo=nil
    I.limpar()
    O.som("festa")
    for _,r in pairs(jogo.rotas) do
        local n=r[1]
        O.espuma(particulas,454+(math.floor(n/10)-.5)*400/jogo.lado,70+(n%10-.5)*400/jogo.lado)
    end
end

fim=function()
    criar("fim")
    local final=nivel==#Fases
    local pos={{114,150},{177,221},{816,113},{850,220},{136,352},{792,335}}
    for j,v in ipairs(pos) do
        boiar(O.peixe(cena,j,v[1],v[2],2,j%3==0 and -1 or 1),12,9,1.35)
    end
    I.painel(cena,480,267,492,450)
    I.texto(cena,final and "Maré de Cores" or "Recife "..nivel.." de "..#Fases,480,90,21,I.agua)
    I.texto(cena,final and "O recife voltou à vida!" or "Cardume reunido!",480,136,36,I.luz,452)
    boiar(O.lia(cena,"mergulho",464,224,2.0),6,5,1.6)
    I.perola(cena,579,219,2.1,joia)
    local frase=joia and "Você ganhou uma pérola!" or "Use todas as casas para ganhar uma pérola."
    I.texto(cena,frase,480,292,21,I.sol,440)
    I.botao(cena,480,361,330,final and "Ver recifes" or "Próximo recife",function()
        if final then mapa() else abrir(nivel+1) end
    end,true)
    I.botao(cena,369,441,194,"Repetir",function() abrir(nivel) end)
    I.botao(cena,591,441,194,"Início",titulo)
    O.espuma(particulas,586,205)
end

local function pos(n)
    local t=400/jogo.lado
    return 454+(math.floor(n/10)-.5)*t,70+(n%10-.5)*t
end

local function casa(x,y)
    local c=math.floor((x-454)/400*jogo.lado)+1
    local l=math.floor((y-70)/400*jogo.lado)+1
    if c>0 and c<=jogo.lado and l>0 and l<=jogo.lado then return 10*c+l end
end

local function coral(n)
    local x,y=pos(n)
    I.circulo(placar,x,y+11,13,"77629e")
    I.circulo(placar,x-10,y+13,10,"514b89")
    I.circulo(placar,x+12,y+16,7,"a174ae")
    for _,v in ipairs({{-12,-4,8,20},{0,-7,8,33},{12,-6,7,12},{-6,2,15,7},{5,-2,17,6}}) do
        I.caixa(placar,x+v[1],y+v[2],v[3],v[4],"fd6877",3)
    end
    I.circulo(placar,x,y-19,3,"ffb97d")
end

partida=function()
    criar("jogo")
    placar=I.grupo(cena)
    local t=400/jogo.lado
    local guia,indicar,mensagem
    I.painel(placar,212,175,334,260)
    I.texto(placar,"RECIFE  "..("%02d"):format(nivel).." / "..("%02d"):format(#Fases),212,80,17,I.agua)
    I.texto(placar,fase.nome,212,117,32,I.luz,310)
    boiar(O.lia(placar,"mergulho",161,199,1.85),5,4,1.65)
    local pares=I.texto(placar,"0 / 4",283,185,34,I.sol)
    I.texto(placar,"pares",283,215,18,I.agua)
    local dicas={
        "Ligue os peixes iguais.",
        "As trilhas não se cruzam.",
        "Desvie do coral.",
        "Contorne os corais."
    }
    local dica=dicas[nivel] or "Use as casas livres."
    mensagem=I.texto(placar,dica,212,269,20,I.luz,312)
    I.botao(placar,212,362,260,"Ver dica",function()
        local cruzou
        guia,cruzou=jogo:dica()
        mensagem.text=cruzou and "Ajuste a trilha que cruza." or "Siga as bolhas."
        indicar()
    end,false,9)
    I.redondo(placar,111,448,3,function() abrir(nivel) end)
    I.redondo(placar,212,448,5,manual)
    local desfazer=I.redondo(placar,313,448,10,function()
        if jogo:desfazer() then partida() end
    end)
    I.redondo(placar,908,48,1,pausa)
    I.caixa(placar,654,274,430,433,I.tinta,24)
    I.caixa(placar,654,269,425,425,I.agua,21)
    I.caixa(placar,654,270,419,419,I.tinta,18)
    for x=1,jogo.lado do
        for y=1,jogo.lado do
            local n=x*10+y
            local a,b=pos(n)
            I.caixa(placar,a,b,t-3,t-3,(x+y)%2==1 and "153e61" or "194466",10)
            if not jogo.livre[n] then coral(n)
            elseif not jogo.peixe[n] then I.circulo(placar,a,b,3,"32728b") end
        end
    end
    local pistas=I.grupo(placar)
    local trilhas=I.grupo(placar)
    local marcas=I.grupo(placar)
    local cardume=I.grupo(cena)
    for n,i in pairs(jogo.peixe) do
        local x,y=pos(n)
        local r=jogo.guias[i]
        local outro=r[1]==n and r[#r] or r[1]
        local dir=(math.floor(outro/10)==math.floor(n/10) and x>654 or math.floor(outro/10)<math.floor(n/10)) and -1 or 1
        boiar(O.peixe(cardume,jogo.especie[i],x,y,t/42,dir),0,1.6,1.32+i*.2)
        pulso[#pulso].nado=x<654 and -1 or 1
    end
    local function apagar(g)
        for i=g.numChildren,1,-1 do display.remove(g[i]) end
    end
    indicar=function()
        apagar(pistas)
        if not guia then return end
        local rota=jogo.guias[guia]
        local c=especieCor[jogo.especie[guia]]
        for j=2,#rota do
            local x,y=pos(rota[j-1])
            local a,b=pos(rota[j])
            for step=1,4 do
                local u,v=x+(a-x)*step/4,y+(b-y)*step/4
                I.circulo(pistas,u,v,6,c)
                I.circulo(pistas,u,v,3,I.fundo)
            end
        end
    end
    local function desenharRota(r,i)
        local cor=especieCor[jogo.especie[i]]
        local largura=t*.24
        for j=2,#r do
            local x,y=pos(r[j-1])
            local a,b=pos(r[j])
            I.caixa(trilhas,(x+a)/2,(y+b)/2,math.max(largura,math.abs(x-a)),math.max(largura,math.abs(y-b)),cor)
        end
        for _,n in ipairs(r) do
            local x,y=pos(n)
            I.circulo(trilhas,x,y,largura/2,cor)
            if not jogo.peixe[n] then I.circulo(trilhas,x,y,3,I.luz) end
        end
    end
    local function atualizar()
        apagar(trilhas)
        apagar(marcas)
        desfazer.alpha=#jogo.historico>0 and 1 or .45
        pares.text=jogo:contar().." / "..#jogo.guias
        for i,r in pairs(jogo.rotas) do
            if i~=jogo.puxando then desenharRota(r,i) end
        end
        if jogo.atual then desenharRota(jogo.atual,jogo.puxando) end
        for n,i in pairs(jogo.peixe) do
            if jogo.rotas[i] or i==jogo.puxando then
                local x,y=pos(n)
                local cor=especieCor[jogo.especie[i]]
                I.circulo(marcas,x,y,t*.432,cor)
                I.circulo(marcas,x,y,t*.375,I.fundo)
            end
        end
    end
    atualizar()
    local px,py
    toqueJogo=function(e)
        if e.phase=="began" then
            local n=casa(e.x,e.y)
            if n and jogo:iniciar(n) then
                px,py=e.x,e.y
                O.som("gota")
                atualizar()
                return true
            end
            return false
        end
        if not jogo.atual then return end
        if e.phase~="cancelled" then
            -- Amostra também quando o dedo cruza mais de uma casa por quadro.
            local dx,dy=e.x-px,e.y-py
            local passos=math.max(1,math.ceil(math.max(math.abs(dx),math.abs(dy))/(t*.33)))
            for i=1,passos do
                local n=casa(px+dx*i/passos,py+dy*i/passos)
                local a=n and jogo:passo(n)
                if a=="choque" then
                    mensagem.text="Sem cruzar as trilhas."
                elseif a then
                    mensagem.text=dica
                    if a~="ligou" then O.som("gota") end
                    atualizar()
                end
            end
            px,py=e.x,e.y
        end
        if e.phase=="ended" or e.phase=="cancelled" then
            local atual=jogo.atual
            local n=atual[#atual]
            local resultado=jogo:soltar(e.phase=="cancelled")
            if resultado then
                guia=nil
                indicar()
                mensagem.text=dica
                if resultado=="apagou" then O.som("voltar")
                else
                    O.espuma(particulas,pos(n))
                    if resultado=="venceu" then
                        mensagem.text="De volta ao recife!"
                        concluir()
                    else O.som("par") end
                end
            end
            atualizar()
        end
    end
end

abrir=function(n)
    nivel=n
    fase=Fases[n]
    jogo=Correntes.nova(fase)
    partida()
end

local layer=I.caixa(display.getCurrentStage(),480,270,display.actualContentWidth+4,display.actualContentHeight+4,I.tinta)
layer.isVisible=false
layer.isHitTestable=true
local dedo,arrastando
layer:addEventListener("touch",function(e)
    if e.phase=="began" then
        if dedo then return true end
        dedo=e.id or true
        display.getCurrentStage():setFocus(layer,e.id)
        local botao=I.pressionar(e.x,e.y)
        arrastando=not botao and toqueJogo and toqueJogo(e)
    elseif dedo==(e.id or true) then
        if arrastando and toqueJogo then toqueJogo(e) end
        if e.phase=="ended" or e.phase=="cancelled" then
            display.getCurrentStage():setFocus(nil,e.id)
            if not arrastando then I.soltar(e.x,e.y,e.phase=="cancelled") end
            dedo,arrastando=nil,nil
        end
    end
    return true
end)

Runtime:addEventListener("enterFrame",function(e)
    local dt=math.min(.05,e.time/1000-agora)
    agora=e.time/1000
    animarMar(agora)
    O.efeitos(dt)
    for i,b in ipairs(pulso) do
        local v=b.f*agora+i
        b.a.x=math.floor(b.x+math.sin(v*.65)*b.dx+.5)
        b.a.y=math.floor(b.y+math.sin(v)*b.dy+.5)
        if b.nado and modo=="festa" then
            local p=math.max(0,agora-quadro-.16)
            if p>0 then
                local distancia=b.nado==1 and 1060-b.x or b.x+100
                b.a.xScale=math.abs(b.a.xScale)*b.nado
                b.a.x=b.x+b.nado*distancia*p*p
                b.a.y=b.y-58*math.sin(p*3.14)+p*24*math.sin(i*7)
                b.a.rotation=b.nado*(p-.5)*34
            end
        end
    end
    if modo=="festa" then
        placar.alpha=math.min(1,math.max(0,1-(agora-quadro-.21)/.43))
        if agora-quadro>1.16 then fim() end
    end
end)

Runtime:addEventListener("key",function(e)
    local k=e.keyName
    if e.phase~="down" or dedo then return false end
    if k=="escape" or k=="back" or k=="p" then
        if modo=="festa" then return true end
        if modo=="jogo" then pausa()
        elseif modo=="pausa" then partida()
        elseif modo=="manual" then aposAjuda()
        elseif modo~="titulo" then titulo() else return false end
    elseif k=="enter" or k=="space" then
        if modo=="titulo" then
            if progresso.completos==#Fases then abrir(1) else proxima() end
        elseif modo=="pausa" then partida()
        elseif modo=="fim" then if nivel<#Fases then abrir(nivel+1) else mapa() end end
    elseif k=="r" and modo=="jogo" then abrir(nivel)
    elseif k=="z" and modo=="jogo" then
        if jogo:desfazer() then partida() end
    else return false end
    return true
end)
titulo()
