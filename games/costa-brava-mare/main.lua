-- Costa Brava · Maré Oculta
display.setStatusBar(display.HiddenStatusBar)
system.activate("multitouch")
display.setDefault("magTextureFilter","nearest")
display.setDefault("minTextureFilter","nearest")
if system.getInfo("platform")=="android" then
    native.setProperty("androidSystemUiVisibility","immersiveSticky")
end
local A=require("arte")
local V=require("viagem")
local construir=require("cena")
local tinta,menta,sol,luz,coral="192041","6ff1cd","ffd261","fff8d6","fb555a"
local mundo=display.newGroup()
local menu=display.newGroup()
local modo,jogo,pintar="titulo"
local setas,alvos={},{}
local ux,uy,joy,botao=0,0,nil,nil
local abriu=false
local som=true
local radio=audio.loadStream("assets/radio.wav")
local sons={}
for _,n in ipairs({"bolha","sonar","motor","troca","perola","vitoria"}) do
    sons[n]=audio.loadSound("assets/"..n..".wav")
end
local canal
local function tocar(nome)
    if som and sons[nome] then audio.play(sons[nome]) end
end
local function musica()
    if not som then
        if canal then audio.stop(canal);canal=nil end
    elseif not canal and radio then
        canal=audio.play(radio,{loops=-1})
        if canal and canal>0 then audio.setVolume(.28,{channel=canal}) end
    end
end
local function soltar()
    ux,uy,joy,botao=0,0,nil,nil
    setas={}
end
local tempo=0
local movimento
local function tela(tipo)
    soltar()
    display.remove(menu)
    menu=display.newGroup()
    alvos={};movimento=nil
    modo=tipo
end
local function escrita(s,x,y,size,c,larg)
    return A.texto(menu,s,x,y,size,c,larg or 448)
end
local function btn(y,s,fn,primario)
    local g=A.grupo(menu,270,y)
    A.caixa(g,0,5,400,72,"101635",11)
    A.caixa(g,0,0,400,72,primario and sol or "2c3962",11)
    A.texto(g,s,0,-1,26,primario and tinta or luz,375)
    alvos[#alvos+1]={y=y,fn=fn,group=g}
end
local titulo,ajuda,novo,continuar,pausar,fim
local function base()
    A.png(menu,"poente",270,480,540,960)
    local sombra=A.caixa(menu,270,565,480,698,tinta,23)
    sombra.alpha=.96
end
local function retratos(y)
    local i=A.png(menu,"iara",171,y,324,376)
    local d=A.png(menu,"davi",361,y-6,332,384)
    d.xScale=-1
    return function()
        i.y=y+math.sin(tempo*2)*2
        d.y=y-6+math.cos(tempo*2)*2
    end
end
titulo=function()
    tela("titulo")
    A.png(menu,"poente",270,480,540,960)
    local mover=retratos(470)
    local nome=A.png(menu,"marca",270,164,470,212)
    A.caixa(menu,270,283,300,50,tinta,8)
    escrita("MARÉ OCULTA",270,283,29,menta)
    A.caixa(menu,270,811,540,320,tinta)
    escrita("PORTO CORAL",270,684,20,sol)
    btn(757,"Jogar",novo,true)
    btn(846,"O plano",function() ajuda(false) end)
    escrita("Duas vidas. Uma última sessão.",270,924,19,"d3d9fc")
    movimento=function()
        mover()
        nome.y=164+math.sin(tempo*1.5)*4
    end
end
ajuda=function(voltando)
    tela("ajuda");base()
    escrita("A última sessão",270,269,38,sol)
    escrita("A Vértice quer demolir o cinema.",270,331,24)
    escrita("A prova da fraude afundou com o navio.",270,363,23)
    escrita("Davi   /   piloto",270,420,26,menta)
    escrita("Leve a lancha até o recife e use o sonar.",270,457,21)
    escrita("Iara   /   mergulhadora",270,514,26,menta)
    escrita("Pegue o filme. Volte à tona antes que o ar",270,548,21)
    escrita("acabe e atraque no Cais do Cine.",270,578,21)
    escrita("Arraste o direcional ou use as setas.",270,644,20)
    escrita("E faz a ação. Q troca a dupla ou sobe.",270,672,20)
    escrita("P pausa. Toque no mapa para ampliar.",270,700,20)
    btn(800,voltando and "Voltar ao jogo" or "Vamos nessa",voltando and continuar or novo,true)
end
novo=function()
    tela("jogo")
    display.remove(mundo)
    mundo=display.newGroup()
    jogo=V.nova()
    jogo.tocar=tocar
    abriu=false
    pintar=construir(mundo,jogo)
    jogo:avisar("A prova afundou com o navio",nil,3.4)
    pintar(0,0,false)
    musica()
end
continuar=function()tela("jogo")end
pausar=function()
    tela("pausa")
    A.caixa(menu,270,480,540,960,tinta).alpha=.74
    A.caixa(menu,270,477,478,700,tinta,22)
    escrita("Porto Coral",270,190,38,sol)
    escrita(jogo:objetivo(),270,252,25,menta)
    btn(342,"Continuar",continuar,true)
    btn(433,"O plano",function()ajuda(true) end)
    btn(524,som and "Som ligado" or "Som desligado",function()som=not som;musica();pausar()end)
    btn(615,"Recomeçar",novo)
    btn(706,"Sair para o título",function()display.remove(mundo);mundo=display.newGroup();jogo=nil;titulo()end)
end
local function mapa()
    tela("mapa");A.caixa(menu,270,480,540,960,tinta)
    escrita("Porto Coral",270,57,37,sol)
    escrita("Seu ponto é verde. O destino é amarelo.",270,103,21)
    A.png(menu,"porto",270,468,460,648)
    for _,q in ipairs(V.cais) do A.circulo(menu,40+q[1]/2,144+q[2]/2,6,luz) end
    local objetivo=jogo:alvo()
    if objetivo then A.anel(menu,40+objetivo[1]/2,144+objetivo[2]/2,12,sol,5)end
    for k,q in ipairs(jogo.perolas) do
        if not jogo.coletadas[k] then A.png(menu,"perola",40+q[1]/2,144+q[2]/2,23,23)end
    end
    local x,y=40+jogo.x/2,144+jogo.y/2
    A.circulo(menu,x,y,11,tinta);A.circulo(menu,x,y,8,menta)
    btn(873,"Voltar",continuar,true)
end
fim=function()
    tela("final")
    A.png(menu,"poente",270,480,540,960)
    movimento=retratos(300)
    A.caixa(menu,270,718,540,484,tinta)
    escrita("CINE PORTO CORAL",270,528,25,menta)
    escrita("Casa cheia!",270,584,52,sol)
    escrita("A cidade viu o filme. A obra foi barrada.",270,649,23)
    escrita("Pérolas   "..jogo.bonus.." / 6",270,691,23,menta)
    btn(778,"Explorar a baía",continuar,true)
    btn(872,"Jogar de novo",novo)
end
local function agir()
    jogo:usar()
    if jogo.fim and not abriu then abriu=true;fim() end
end
local function trocar()
    if jogo.modo=="mergulho" then jogo:subir() else jogo:trocar()end
end
local function apertar(a)
    tocar("troca");a.fn()
end
local function toque(e)
    local id=e.id or "mouse"
    local x,y=e.x,e.y
    if modo~="jogo" then
        if e.phase=="began" then
            for _,a in ipairs(alvos) do
                if math.abs(y-a.y)<39 and math.abs(x-270)<=205 then
                    a.id=id;a.group.y=a.y+4
                end
            end
        elseif e.phase=="ended" or e.phase=="cancelled" then
            for _,a in ipairs(alvos) do
                if a.id==id then
                    a.id=nil;a.group.y=a.y
                    if e.phase=="ended" and math.abs(y-a.y)<45 and math.abs(x-270)<220 then apertar(a);break end
                end
            end
        end
        return true
    end
    if e.phase=="began" then
        if x>454 and y<126 then pausar();return true end
        if jogo.modo~="mergulho" and x>=370 and y>=128 and y<331 then mapa();return true end
        if x<217 and y>699 then joy=id
        elseif x>378 and y>752 and y<916 then botao=id;agir()
        elseif x>224 and x<=378 and y>778 and y<923 then trocar()
        elseif x<=120 and y<120 then trocar()
        end
    end
    if joy==id then
        if e.phase=="began" or e.phase=="moved" then
            local dx,dy=x-112,y-835
            local m=math.sqrt(dx*dx+dy*dy)
            if m<6 then ux,uy=0,0 else ux,uy=dx/math.max(59,m),dy/math.max(59,m) end
        else joy=nil;ux,uy=0,0 end
    end
    if botao==id and (e.phase=="ended" or e.phase=="cancelled") then botao=nil end
    return true
end
local function key(e)
    local k=e.keyName
    if e.phase=="up" then setas[k]=nil;return true end
    if setas[k] then return true end
    setas[k]=true
    local enter=k=="enter" or k=="space" or k=="return"
    if modo=="jogo" then
        if k=="back" or k=="escape" or k=="p" then pausar()
        elseif k=="e" or enter then agir()
        elseif k=="q" or k=="tab" then trocar()
        elseif k=="m" and jogo.modo~="mergulho" then mapa() end
    elseif modo=="titulo" and (k=="h" or k=="q") then ajuda(false)
    elseif enter then apertar(alvos[1])
    elseif k=="back" or k=="escape" or k=="p" or k=="m" then
        if modo~="titulo" then apertar(alvos[1]) end
    end
    return true
end
local ultimo
local function frame(e)
    local dt=math.min(.065,math.max(0,(e.time-(ultimo or e.time))/1000))
    ultimo=e.time;tempo=tempo+dt
    if modo=="jogo" then
        local dx,dy=ux,uy
        if not joy then
            dx=((setas.right or setas.d) and 1 or 0)-((setas.left or setas.a) and 1 or 0)
            dy=((setas.down or setas.s) and 1 or 0)-((setas.up or setas.w) and 1 or 0)
            local len=math.max(1,math.sqrt(dx*dx+dy*dy));dx,dy=dx/len,dy/len
        end
        for _=1,2 do jogo:passar(dt/2,dx,dy) end
        pintar(dx,dy,botao or setas.e or setas.space)
    elseif movimento then movimento()end
end
local function sistema(e)
    if e.type=="applicationSuspend" and modo=="jogo" then pausar() end
    if e.type=="applicationResume" then ultimo=nil end
end
titulo()
Runtime:addEventListener("touch",toque)
Runtime:addEventListener("key",key)
Runtime:addEventListener("enterFrame",frame)
Runtime:addEventListener("system",sistema)

