-- Carrega os próprios atlas, clipes e efeitos editados na GameIDE.
local json = require("json")
local M = {}
local unpack = table.unpack or unpack
local function ler(path)
    local f = assert(io.open(system.pathForFile(path,system.ResourceDirectory),"r"))
    local data = f:read("*a")
    f:close()
    return assert(json.decode(data))
end

local function atlas(id)
    local anim = ler("assets/"..id..".anim.json")
    local fonte = ler(anim.atlas)
    local quadros,indices,clips = {},{},{}
    for i,f in ipairs(fonte.frames) do
        quadros[i]={x=f.x,y=f.y,width=f.w,height=f.h}
        indices[f.name]=i
    end
    for _,c in ipairs(anim.clips) do
        local frames={}
        for _,name in ipairs(c.frames) do frames[#frames+1]=assert(indices[name],name) end
        clips[c.name]={name=c.name,frames=frames,time=math.floor(1000*#frames/c.fps),
            loopCount=c.mode=="once" and 1 or 0, loopDirection=c.mode=="pingpong" and "bounce" or nil}
    end
    local sheet=graphics.newImageSheet(fonte.image,{frames=quadros})
    return function(parent,clip,x,y,scale,dir)
        local a=display.newSprite(parent,sheet,clips[clip])
        a.x,a.y=x,y
        a.xScale,a.yScale=scale*(dir or 1),scale
        a:play()
        return a
    end
end

local nomes={"palhaco","baiacu","anjo","beta","cirurgiao","mandarin"}
local sprites=atlas("cardume")
M.lia=atlas("lia")
function M.peixe(parent,tipo,x,y,s,dir)
    return sprites(parent,nomes[tipo],x,y,s,dir)
end

local simbolos=graphics.newImageSheet("assets/simbolos.png",{width=16,height=16,numFrames=10})
function M.icone(parent,n,x,y,escala)
    local a=display.newImage(parent,simbolos,n)
    a.x,a.y,a.xScale,a.yScale=x,y,escala,escala
    return a
end

local paleta={}
function M.cor(hex)
    if not paleta[hex] then
        local c={}
        for v in hex:gmatch("%x%x") do c[#c+1]=tonumber(v,16)/255 end
        paleta[hex]=c
    end
    return unpack(paleta[hex])
end

local fx=ler("assets/espuma.particles.json")
local cores={}
for i,v in ipairs(fx.colors) do cores[i]={M.cor(v)} end
local particulas={}
local function variar(a) return a[1]+math.random()*(a[2]-a[1]) end
function M.espuma(g,x,y)
    local n=math.min(fx.maxParticles,math.ceil(fx.emissionRate*math.max(0.12,fx.emitterLifetime)))
    for i=1,n do
        local ang=math.rad(fx.direction+(math.random()-0.5)*fx.spread)
        local vel=variar(fx.speed)
        local img=display.newImage(g,fx.texture)
        img.x=x+(2*math.random()-1)*fx.area.dx
        img.y=y+(2*math.random()-1)*fx.area.dy
        img.rotation=variar(fx.rotation)
        img.alpha=0
        if fx.blend=="add" then img.blendMode="add" end
        particulas[#particulas+1]={img=img,vx=vel*math.cos(ang),vy=vel*math.sin(ang),t=0,
            dur=variar(fx.lifetime),giro=variar(fx.spin),escala=1-math.random()*fx.sizeVariation}
    end
end

function M.efeitos(dt)
    local amort=1/(1+dt*fx.linearDamping)
    for i=#particulas,1,-1 do
        local p=particulas[i]
        local a=p.img
        p.t=p.t+dt
        if p.t>=p.dur or not a.parent then
            if a.parent then display.remove(a) end
            table.remove(particulas,i)
        else
            local k=p.t/p.dur
            p.vx=(p.vx+fx.gravity.x*dt)*amort
            p.vy=(p.vy+fx.gravity.y*dt)*amort
            a.x,a.y=a.x+p.vx*dt,a.y+p.vy*dt
            a.rotation=a.rotation+dt*p.giro
            local q=k*(#cores-1)
            local c,d,s=cores[math.floor(q)+1],cores[math.ceil(q)+1],q%1
            a:setFillColor(c[1]*(1-s)+d[1]*s,c[2]*(1-s)+d[2]*s,c[3]*(1-s)+d[3]*s)
            a.alpha=(c[4] or 1)*(1-s)+(d[4] or 1)*s
            q=k*(#fx.sizes-1)
            s=q%1
            local tam=p.escala*(fx.sizes[math.floor(q)+1]*(1-s)+fx.sizes[math.ceil(q)+1]*s)
            a.xScale,a.yScale=tam,tam
        end
    end
end

function M.criarFundo(g)
    local w,h=display.actualContentWidth,display.actualContentHeight
    local zoom=math.max(w/960,h/540)
    local bg=display.newImageRect(g,"assets/recife.png",960*zoom,540*zoom)
    bg.x,bg.y=480,270
    local bubbles={}
    for i=1,29 do
        local r=math.random(2,8)
        local b=display.newCircle(g,0,0,r)
        b:setFillColor(M.cor("94fbf620"))
        b.strokeWidth=math.max(1,r*.22)
        b:setStrokeColor(M.cor("b3f9e4b0"))
        local luz=display.newCircle(g,0,0,r*.21)
        luz:setFillColor(M.cor("ffffdd"))
        bubbles[i]={b=b,luz=luz,r=r,x=480+(math.random()-.5)*w,
            y=math.random()*h,v=math.random(12,38)}
    end
    return function(t)
        for i,p in ipairs(bubbles) do
            local x=p.x+math.sin(t*1.4+i)*14
            local y=(p.y-t*p.v)%(h+20)-10+display.screenOriginY
            p.b.x,p.b.y=x,y
            p.luz.x,p.luz.y=x-p.r*.36,y-p.r*.44
        end
    end
end

local sons={}
for _,k in ipairs({"bolha","voltar","gota","par","festa"}) do
    sons[k]=audio.loadSound("assets/sons/"..k..".wav")
end
local musica=audio.loadStream("assets/sons/correnteza.wav")
audio.reserveChannels(1)
local ligada=false
local function tocarMusica()
    if ligada then return end
    if musica and audio.play(musica,{channel=1,loops=-1})~=0 then
        audio.setVolume(.58,{channel=1})
        ligada=true
    end
end
function M.som(id)
    if not M.mudo then
        tocarMusica()
        if id and sons[id] then audio.play(sons[id]) end
    end
end
function M.alternar()
    M.mudo=not M.mudo
    if M.mudo then
        audio.stop()
        ligada=false
    else M.som("bolha") end
end
return M
