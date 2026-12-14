local A={}
local json=require("json")
local cache={}
function A.cor(c)
    if not cache[c] then
        local rgb={}
        for k in c:gmatch("%x%x") do rgb[#rgb+1]=tonumber(k,16)/255 end
        cache[c]=rgb
    end
    local t=cache[c]
    return t[1],t[2],t[3]
end
function A.grupo(p,x,y)
    local o=display.newGroup()
    p:insert(o);o.x,o.y=x or 0,y or 0
    return o
end
function A.caixa(g,x,y,w,h,c,r)
    local a
    if r then a=display.newRoundedRect(g,x,y,w,h,r) else a=display.newRect(g,x,y,w,h) end
    a:setFillColor(A.cor(c));return a
end
function A.circulo(g,x,y,r,c)
    local a=display.newCircle(g,x,y,r)
    a:setFillColor(A.cor(c))
    return a
end
function A.anel(g,x,y,r,c,w)
    local a=A.circulo(g,x,y,r,c)
    a:setFillColor(0,0,0,0);a:setStrokeColor(A.cor(c));a.strokeWidth=w or 2
    return a
end
function A.png(g,n,x,y,w,h)
    local a=assert(display.newImageRect(g,"assets/"..n..".png",w,h),n)
    a.x,a.y=x,y
    return a
end
function A.texto(g,s,x,y,n,c,w)
    local a=display.newText{parent=g,text=s,x=x,y=y,font=native.systemFontBold,fontSize=n,align="center"}
    a:setFillColor(A.cor(c or "fff9dc"))
    if w and a.width>w then a.xScale,a.yScale=w/a.width,w/a.width end
    return a
end
function A.mudar(a,s,w)
    if a.text==s then return end
    a.text=s
    local k=math.min(1,(w or 500)/math.max(1,a.width))
    a.xScale,a.yScale=k,k
end
local function ler(path)
    local f=assert(io.open(system.pathForFile(path,system.ResourceDirectory),"r"))
    local src=f:read("*a");f:close()
    return assert(json.decode(src))
end
function A.elenco(id)
    local anim=ler("assets/"..id..".anim.json")
    local atlas=ler(anim.atlas)
    local indice,frames,clips={},{},{}
    for i,t in ipairs(atlas.frames) do
        frames[i]={x=t.x,y=t.y,width=t.w,height=t.h}
        indice[t.name]=i
    end
    for _,c in ipairs(anim.clips) do
        local t={name=c.name,frames={},loopCount=0,time=1000*#c.frames/c.fps}
        for i,n in ipairs(c.frames) do t.frames[i]=assert(indice[n]) end
        clips[#clips+1]=t
    end
    local folha=graphics.newImageSheet(atlas.image,{frames=frames})
    return function(g)
        local o=display.newSprite(g,folha,clips)
        return o
    end
end
return A
