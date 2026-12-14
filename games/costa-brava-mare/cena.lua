local A=require("arte")
local cfg=require("ajustes")
local figuras=A.elenco("dupla")
local nadadora=A.elenco("mergulho")
local abs,sin,cos,rad=math.abs,math.sin,math.cos,math.rad
local atan2=math.atan2 or math.atan
local function clamp(x,a,b)return math.min(b,math.max(a,x)) end
local function inteiro(x)return math.floor(x+.5)end
local face={"sul","leste","norte","oeste"}
local menta,dourado,coral,tinta,luz="6ff1cd","ffd261","fb555a","192041","fff8d6"
local function porto(g,j)
    local mundo=A.grupo(g)
    mundo.xScale,mundo.yScale=2,2
    A.png(mundo,"porto",460,648,920,1296)
    local brilhos,carros,passantes={}, {}, {}
    for i=1,16 do brilhos[i]=A.caixa(mundo,-50,-50,4+i%7,1,"c7ffef") end
    local turismo=A.png(mundo,"turismo",0,0,25,40);turismo.rotation=90
    local perolas={}
    for i,p in ipairs(j.perolas) do perolas[i]=A.png(mundo,"perola",p[1],p[2],20,20) end
    local espuma={}
    for i=1,32 do espuma[i]=A.caixa(mundo,-100,-100,2+i%3,2,luz) end
    local barco=A.png(mundo,"lancha",0,0,40,64)
    local sombra=A.circulo(mundo,0,0,9,tinta)
    sombra.alpha=.5;sombra.yScale=.44
    local personagem=figuras(mundo)
    local seq
    for k,y in ipairs({425,891}) do
        A.png(mundo,"ponte",332,y+21,208,43)
        local auto=A.png(mundo,k==1 and "carro" or "taxi",12,y+11,15,27)
        auto.rotation=90
        carros[k]=auto
    end
    for i=1,3 do
        local a=A.png(mundo,i==2 and "taxi" or "carro",i==2 and 112 or 131,0,18,32)
        if i~=2 then a.rotation=180 end
        carros[i+2]=a
    end
    for i=1,8 do
        local o=figuras(mundo)
        local down=i%2==0
        o:setSequence((i%3==1 and "davi" or "iara")..(down and "_sul" or "_norte"))
        o:play()
        o.x=down and 236 or 93;o.xScale,o.yScale=.73,.76
        passantes[i]=o
    end
    local pulso=A.anel(mundo,0,0,cfg.alcanceSonar,menta,1.5)
    local boia=A.grupo(mundo,j.naufragio[1],j.naufragio[2])
    A.circulo(boia,0,0,12,tinta);A.circulo(boia,0,0,10,luz);A.circulo(boia,0,0,6,coral)
    A.anel(boia,0,0,17,dourado,1)
    local function movers(t)
        carros[1].x=(t*61+153)%735-17
        carros[2].x=(t*55+400)%741-17
        carros[3].y=(t*71+837)%1070+91
        carros[4].y=(-t*54+961)%1070+91
        carros[5].y=(t*59+317)%1070+91
        turismo.x=(t*32+400)%963-20
        turismo.y=630+6*sin(t)
        for i,o in ipairs(passantes) do
            o.y=(i*127+(i%2==0 and 1 or -1)*t*16)%1020+114
        end
    end
    return function()
        local t=j.tempo
        local x,y=j.x,j.y
        local c,d=clamp(x,135,785),clamp(y-24,240,1056)
        mundo.x,mundo.y=270-inteiro(c)*2,480-inteiro(d)*2
        movers(t)
        for i,o in ipairs(brilhos) do
            local q=(t*.86+i*.752)%1
            o.x=math.floor(c/21)*21+i*7%112-56+q*5
            o.y=math.floor(d/66)*66+i*49%457-193
            o.alpha=math.sin(q*math.pi)*.8
            o.isVisible=o.x>282 and o.x<397
        end
        for i,o in ipairs(perolas) do o.isVisible=not j.coletadas[i];o.y=j.perolas[i][2]+2*sin(t*3+i) end
        local pe=j.modo=="pe"
        personagem.isVisible=pe;sombra.isVisible=pe
        local vel=math.sqrt(j.vx*j.vx+j.vy*j.vy)
        if pe then
            local key=j.ator.."_"..face[j.face]..(vel>3 and "m" or "p")
            if key~=seq then
                seq=key;personagem:setSequence(j.ator.."_"..face[j.face])
                if vel>3 then personagem:play() else personagem:pause();personagem:setFrame(1) end
            end
            personagem.x,personagem.y=inteiro(x),inteiro(y)-10
            sombra.x,sombra.y=inteiro(x),inteiro(y)+1
        end
        barco.x=inteiro(pe and j.barcoX or x)
        barco.y=inteiro((pe and j.barcoY or y)+sin(t*4))
        barco.rotation=pe and 0 or j.angulo
        local r=rad(j.angulo)
        for i,o in ipairs(espuma) do
            local k=(t*1.7+i*.171)%1
            local ext=(i%2==0 and 1 or -1)*(10+k*21+2*sin(i))
            local len=13+k*vel*.54+i%9
            o.x=x+ext*cos(r)-len*sin(r)
            o.y=y+len*cos(r)+ext*sin(r)
            o.rotation=j.angulo
            o.alpha=(1-k)*math.min(1,vel/40)
            o.isVisible=not pe and vel>3
        end
        boia.isVisible=j.achou and not j.prova
        boia.y=j.naufragio[2]+math.sin(t*3)
        pulso.isVisible=j.sinal>0
        if pulso.isVisible then
            pulso.x,pulso.y=j.bx,j.by
            pulso.xScale=math.max(.08,1-j.sinal/1.55);pulso.yScale=pulso.xScale
            pulso.alpha=math.min(1,2*j.sinal)
        end
        return mundo.x,mundo.y
    end
end
local function oceano(g,j)
    local mundo=A.grupo(g)
    mundo.xScale,mundo.yScale=2,2
    A.png(mundo,"recife",270,320,540,640)
    local peixes,bolhas,medusas={},{},{}
    for i=1,15 do
        local w=14+i%4*4
        peixes[i]=A.png(mundo,"peixe"..i%4,0,0,w,math.floor(w*.666))
    end
    for k=1,#j.vivas do medusas[k]=A.png(mundo,"viva",0,0,28,33)end
    local filme=A.png(mundo,"filme",j.filme[1],j.filme[2],32,32)
    local hero=nadadora(mundo);hero:play()
    for i=1,10 do bolhas[i]=A.anel(mundo,0,0,i%3+1,menta,1) end
    return function()
        local t,x,y=j.imersao,j.x,j.y
        mundo.x=270-2*inteiro(clamp(x,135,405))
        mundo.y=480-2*inteiro(clamp(y,240,400))
        for i,o in ipairs(peixes) do
            local dir=i%3==0 and -1 or 1
            o.x=(i*53+t*(20+i%8)*dir)%560-10;o.xScale=dir
            o.y=123+i*78%400+math.sin(i+t*1.65)*7
        end
        for k,o in ipairs(medusas) do o.x,o.y=j:medusa(k);o.yScale=1+sin(t*5+k)*.09 end
        hero.x,hero.y=inteiro(x),inteiro(y)
        hero.xScale=j.direita and 1 or -1
        hero.rotation=clamp(j.vy*.3,-31,31)*hero.xScale
        hero.alpha=j.protege>0 and .63+.32*sin(t*22) or 1
        filme.isVisible=not j.emMaos
        filme.y=j.filme[2]+sin(t*3)*3
        for i,o in ipairs(bolhas) do
            local k=(i*.36+t*.55)%1
            o.x=hero.x+hero.xScale*19+sin(k*6+i)*k*19
            o.y=hero.y-k*63;o.alpha=1-k*.9
        end
        return mundo.x,mundo.y
    end
end
local function interface(g,j)
    local marca=A.grupo(g)
    local seta=A.texto(marca,"▲",0,0,27,dourado)
    local borda=A.anel(marca,0,0,26,tinta,4)
    local aro=A.anel(marca,0,0,26,dourado,2)
    A.caixa(g,232,73,426,96,tinta,15)
    local pic=A.grupo(g,64,70)
    A.circulo(pic,0,0,37,coral)
    local iara=A.png(pic,"iara",1,0,64,75)
    local davi=A.png(pic,"davi",1,0,65,75)
    local nome=A.texto(g,"DAVI    /    PILOTO",260,51,18,menta)
    local task=A.texto(g,"",266,83,24,luz,301)
    A.caixa(g,492,72,64,92,tinta,13)
    for _,x in ipairs({486,498}) do A.caixa(g,x,72,6,24,luz)end
    local hud=A.grupo(g)
    A.caixa(hud,447,228,142,195,tinta,10)
    A.png(hud,"radar",447,228,128,181)
    local mini=A.circulo(hud,0,0,9,tinta)
    local pos=A.circulo(hud,0,0,6,menta)
    local pt=A.circulo(hud,0,0,7,dourado)
    local track=A.anel(hud,0,0,9,tinta,2)
    local breath=A.grupo(g)
    A.caixa(breath,270,155,462,44,tinta,10)
    A.texto(breath,"AR",70,155,18,luz)
    local ox=A.caixa(breath,98,155,302,13,menta,5);ox.anchorX=0
    local ar=A.texto(breath,"",449,155,21,luz)
    local caixaPerola=A.caixa(g,91,153,140,48,tinta,9)
    local per=A.png(g,"perola",48,153,34,34)
    local pts=A.texto(g,"",108,153,21,luz)
    local metros=A.grupo(g)
    A.caixa(metros,89,212,136,45,tinta,9)
    local target=A.texto(metros,"",89,212,19,dourado)
    local aviso=A.grupo(g,270,696)
    A.caixa(aviso,0,0,443,52,tinta,12)
    local msg=A.texto(aviso,"",0,0,22,luz)
    local controle=A.grupo(g,112,835)
    A.circulo(controle,0,0,76,tinta).alpha=.76
    A.anel(controle,0,0,70,luz,2).alpha=.8
    local stick=A.circulo(controle,0,0,34,luz);stick.alpha=.86
    local secund=A.grupo(g,304,851)
    A.caixa(secund,0,0,136,81,tinta,18)
    local attr=A.texto(secund,"",0,-13,19,luz)
    local ac=A.texto(secund,"",0,12,20,menta)
    local ativ=A.grupo(g,451,835)
    A.circulo(ativ,0,0,66,tinta)
    local fundo=A.circulo(ativ,0,0,60,dourado)
    local principal=A.texto(ativ,"",0,0,23,tinta)
    local function move(o,x,y)o.x,o.y=x,y end
    return function(x0,y0,ux,uy,hold)
        local sub=j.modo=="mergulho"
        iara.isVisible=j.ator=="iara";davi.isVisible=not iara.isVisible
        local nomeat=iara.isVisible and "IARA   /   MERGULHADORA" or "DAVI   /   PILOTO"
        A.mudar(nome,nomeat,287)
        A.mudar(task,j:objetivo(),303)
        A.mudar(pts,j.bonus.." / "..#j.perolas)
        local p=j:alvo()
        hud.isVisible=not sub;breath.isVisible=sub
        pts.isVisible=not sub;per.isVisible=not sub;caixaPerola.isVisible=not sub
        if sub then
            ox.xScale=math.max(.002,j.ar/cfg.arDeIara)
            ox:setFillColor(A.cor(j.ar>6 and menta or coral))
            A.mudar(ar,math.ceil(j.ar).." s")
        else
            move(mini,383+j.x*128/920,138+j.y*181/1296)
            move(pos,mini.x,mini.y)
            pt.isVisible=not not p;track.isVisible=pt.isVisible
            if p then move(pt,383+p[1]*128/920,138+p[2]*181/1296);move(track,pt.x,pt.y) end
        end
        metros.isVisible=not not p
        marca.isVisible=not not p
        if p then
            local dist=j:distancia()
            local x,y=x0+p[1]*2,y0+p[2]*2
            local vx,vy=(p[1]-j.x)*2,(p[2]-j.y)*2
            seta.isVisible=x<36 or x>504 or y<175 or y>740
            borda.isVisible=not seta.isVisible
            aro.isVisible=not seta.isVisible
            if seta.isVisible then
                local q=math.max(.01,math.sqrt(vx*vx+vy*vy))
                x,y=x0+j.x*2+vx/q*105,y0+j.y*2+vy/q*105
                seta.rotation=math.deg(atan2(vx,-vy))
            end
            local w=1+.075*sin(j.tempo*5)
            marca.xScale,marca.yScale=w,w
            move(marca,clamp(x,33,507),clamp(y,175,735))
            A.mudar(target,math.floor(dist+.5).." m")
        end
        aviso.isVisible=j.avisoT>0
        A.mudar(msg,j.aviso,410)
        A.mudar(attr,sub and "Voltar" or "Trocar")
        A.mudar(ac,sub and "à tona" or j.ator=="iara" and "Davi" or "Iara")
        A.mudar(principal,j:acao(),106)
        move(stick,ux*35,uy*35)
        fundo:setFillColor(A.cor(hold and coral or dourado))
    end
end
return function(g,j)
    local nav,sub=A.grupo(g),A.grupo(g)
    local city=porto(nav,j)
    local reef=oceano(sub,j)
    local hud=interface(g,j)
    return function(ux,uy,hold)
        sub.isVisible=j.modo=="mergulho";nav.isVisible=not sub.isVisible
        local x,y
        if sub.isVisible then x,y=reef() else x,y=city() end
        hud(x,y,ux,uy,hold)
    end
end
