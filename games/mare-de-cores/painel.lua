local O = require("oceano")
local I = {tinta="0d2042", fundo="112f52", mar="165775", agua="72e3cf",
           sol="ffdc65", luz="fff8d8", verde="72f4b7", sombra="0b2847"}

function I.grupo(pai,x,y)
    local a=display.newGroup()
    pai:insert(a)
    a.x,a.y=x or 0,y or 0
    return a
end
function I.caixa(g,x,y,w,h,cor,r)
    local a
    if r then a=display.newRoundedRect(g,x,y,w,h,r) else a=display.newRect(g,x,y,w,h) end
    a:setFillColor(O.cor(cor))
    return a
end
function I.circulo(g,x,y,r,cor)
    local a=display.newCircle(g,x,y,r)
    a:setFillColor(O.cor(cor))
    return a
end
function I.texto(g,txt,x,y,size,cor,w)
    local a=display.newText({parent=g,text=txt,x=x,y=y,font=native.systemFontBold,fontSize=size,align="center"})
    a:setFillColor(O.cor(cor or I.luz))
    if w and a.width>w then a.xScale,a.yScale=w/a.width,w/a.width end
    return a
end

local hit={}
local ativo
function I.limpar()
    hit,ativo={},nil
end
function I.alvo(g,x,y,w,h,acao)
    local a={g=g,x=x,y=y,w=w,h=h,acao=acao}
    hit[#hit+1]=a
end
local function dentro(a,x,y)
    return math.abs(a.x-x)<a.w/2 and math.abs(a.y-y)<a.h/2
end
function I.pressionar(x,y)
    for i=#hit,1,-1 do
        local a=hit[i]
        if dentro(a,x,y) then
            ativo=a
            a.g.y=a.y+4
            a.g.xScale,a.g.yScale=.95,.95
            return true
        end
    end
    return false
end
function I.soltar(x,y,cancelou)
    if not ativo then return end
    local a=ativo
    ativo=nil
    a.g.y=a.y
    a.g.xScale,a.g.yScale=1,1
    if not cancelou and dentro(a,x,y) then
        O.som("bolha")
        a.acao()
    end
end
function I.painel(g,x,y,w,h)
    I.caixa(g,x,y+6,w+6,h+6,I.tinta,25)
    I.caixa(g,x,y,w+3,h+3,I.agua,22)
    I.caixa(g,x,y,w-4,h-4,I.fundo,19)
end
function I.botao(g,x,y,w,label,acao,principal,icone)
    local a=I.grupo(g,x,y)
    local h=principal and 68 or 58
    I.caixa(a,0,4,w+5,h+6,I.tinta,21)
    I.caixa(a,0,1,w,h+3,principal and "cf7441" or "128986",19)
    I.caixa(a,0,-3,w,h-3,principal and I.sol or I.mar,18)
    I.caixa(a,0,-h*.5,w-32,3,principal and "fff6ad" or I.agua,1)
    local cor=principal and I.tinta or I.luz
    local tx=I.texto(a,label,icone and 19 or 0,-3,principal and 28 or 22,cor,w-(icone and 66 or 22))
    if icone then O.icone(a,icone,-tx.contentWidth/2-7,-3,1.9) end
    I.alvo(a,x,y,w+5,h+6,acao)
    return a
end
function I.redondo(g,x,y,icon,acao)
    local b=I.grupo(g,x,y)
    I.circulo(b,0,3,29,I.tinta)
    I.circulo(b,0,0,27,I.agua)
    I.circulo(b,0,1,25,I.fundo)
    O.icone(b,icon,0,0,2)
    I.alvo(b,x,y,61,61,acao)
    return b
end
function I.perola(g,x,y,esc,acesa)
    local b=I.grupo(g,x,y)
    I.circulo(b,0,1,13,I.tinta)
    I.circulo(b,0,0,11,acesa and "ebac68" or "286882")
    I.circulo(b,0,-1,9,acesa and "ffe5c3" or "134d6e")
    I.circulo(b,-3,-4,4,acesa and "fffefe" or "408aa1")
    b.xScale,b.yScale=esc,esc
    return b
end
return I
