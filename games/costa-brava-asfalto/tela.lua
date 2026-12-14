local bairro = require "bairro"
local C = require "ajuste"
local g=love.graphics
local M={}
local im,atlas,letras={},{},{}
local escuro={.091,.068,.17}
local preto={.055,.035,.10}
local cinza={.28,.25,.36}
local areia={1,.95,.8}
local amarelo={1,.78,.32}
local salmao={1,.32,.33}
local menta={.22,.93,.80}
local azul={.25,.62,1}
local branco={1,1,1}
local floor,abs,max,min,sin,cos=math.floor,math.abs,math.max,math.min,math.sin,math.cos
local function cor(c,alpha) g.setColor(c[1],c[2],c[3],alpha or 1) end
local function caixa(x,y,w,h,c,alpha)
  cor(c,alpha);g.rectangle("fill",floor(x),floor(y),floor(w),floor(h))
end
local function bisel(x,y,w,h,c,alpha)
  caixa(x+3,y,w-6,h,c,alpha)
  caixa(x,y+3,3,h-6,c,alpha)
  caixa(x+w-3,y+3,3,h-6,c,alpha)
end
local function disk(x,y,r,c,alpha)
  cor(c,alpha);g.circle("fill",x,y,r)
end
local function traco(x,y,u,v,c,w,alpha)
  cor(c,alpha);g.setLineWidth(w or 1);g.line(x,y,u,v)
end
local function split(s)
  return string.gmatch(s,"[%z\1-\127\194-\244][\128-\191]*")
end
local function word(s,x,y,c,size,align,limit)
  local n=0;for ch in split(s) do n=n+1 end
  local z=size or 1
  if limit then z=min(z,limit/(6*n-1)) end
  local w=(6*n-1)*z
  if align=="c" then x=x-w*.5 elseif align=="r" then x=x-w end
  cor(c or areia)
  for ch in split(s) do
    if ch~=" " then g.draw(im.letras,letras[ch] or letras["?"],floor(x+.5),floor(y-2*z+.5),0,z,z) end
    x=x+6*z
  end
end
local function sprite(k,x,y,w,h)
  cor(branco);g.draw(im[k],floor(x),floor(y),0,w/im[k]:getWidth(),h/im[k]:getHeight())
end
function M.carregar()
  g.setDefaultFilter("nearest","nearest")
  for _,k in ipairs({"porto","radar","iara","davi","letras","miragem","marca","cartaz","dupla","rua","frota","lancha"}) do
    im[k]=g.newImage("assets/"..k..".png")
  end
  for k,d in pairs({dupla={20,28},rua={20,28},frota={32,52}}) do
    atlas[k]={}
    local w,h=im[k]:getDimensions()
    for y=0,h-1,d[2] do for x=0,w-1,d[1] do
      table.insert(atlas[k],g.newQuad(x,y,d[1],d[2],w,h))
    end end
  end
  local chars=love.filesystem.read("assets/letras.json"):match('"glifos":%s*"(.-)"')
  local n=0
  for ch in split(chars) do
    letras[ch]=g.newQuad((n%16)*6,floor(n/16)*10,6,10,im.letras:getDimensions())
    n=n+1
  end
end
local function pessoa(k,index,sentido,frame,x,y)
  x=floor(x);y=floor(y)
  cor(preto,.35);g.ellipse("fill",x+2,y,9,4)
  cor(branco);g.draw(im[k],atlas[k][index*16+sentido*4+frame+1],x-10,y-25)
end
local function carro(v,t,player)
  local x,y,ang=floor(v.x),floor(v.y),v.ang
  local q=atlas.frota[v.tipo]
  cor(preto,.53);g.draw(im.frota,q,x+4,y+5,ang,1,1,16,26)
  cor(branco);g.draw(im.frota,q,x,y,ang,1,1,16,26)
  if v.tipo==6 then
    local cor1,cor2=salmao,azul
    if t%.25>.125 then cor1,cor2=azul,salmao end
    local xx,yy=x+7*sin(ang),y-7*cos(ang)
    for k=-1,1,2 do
      local a=xx+4*k*cos(ang);local b=yy+4*k*sin(ang)
      disk(a,b,9,k==1 and cor1 or cor2,.28);disk(a,b,3,k==1 and cor1 or cor2)
    end
  end
  if player then
    local X,Y=x+10*sin(ang),y-10*cos(ang)
    if player.poder>0 then disk(X,Y,4,player.ator==1 and amarelo or menta) end
    if v.tipo==1 or v.tipo==3 or v.tipo==7 then
      local X,Y=x-2*sin(ang),y+2*cos(ang)
      disk(X,Y,3,player.ator==1 and salmao or menta)
    end
  end
end
local function flecha(x,y,a,c,z)
  g.push();g.translate(floor(x),floor(y));g.rotate(a);g.scale(z,z)
  cor(preto);g.polygon("fill",-9,7,0,-11,9,7,0,4)
  cor(c);g.polygon("fill",-7,5,0,-8,7,5,0,2)
  g.pop()
end
local function alvo(x,y,t)
  local d=sin(t*4)
  disk(x,y,18+d*3,amarelo,.23);disk(x,y,11+d*2,amarelo,.32)
  cor(amarelo);g.setLineWidth(2);g.circle("line",x,y,18+d*3)
  flecha(x,y-32+d*2,math.pi,amarelo,1)
end
local function mapaRua(j)
  local X,Y=floor(j.cx-135),floor(j.cy-240)
  local function dentro(v) return v.x>X-40 and v.x<X+310 and v.y>Y-30 and v.y<Y+510 end
  g.push();g.translate(-X,-Y)
  cor(branco);g.draw(im.porto,0,0)
  for i=0,3 do
    local x=(i*342+j.t*(35+i*5))%1380-45
    local y=475+i*35
    if x%280>61 and x%280<225 then
      for k=1,7 do caixa(x-35-k*3,y+(k*17)%13-6,7,2,areia,.62) end
      sprite("lancha",x-28,y-12,57,24)
    end
  end
  if X>800 then
    for i=1,60 do
      caixa(1162+i%5+sin(j.t*2+i*.38)*4,Y+i*8,2,5,areia,.7)
    end
  end
  for _,m in ipairs(j.marcas)do
    local dx,dy=cos(m.ang)*8,sin(m.ang)*8
    for k=-1,1,2 do
      local x,y=m.x+k*dx,m.y+k*dy
      traco(x,y,x+sin(m.ang)*6,y-cos(m.ang)*6,preto,2,m.t*.24)
    end
  end
  for _,v in ipairs(j.vagas) do if dentro(v) then carro(v,j.t) end end
  for _,v in ipairs(j.trafego) do if dentro(v) then carro(v,j.t) end end
  for _,v in ipairs(j.pessoas) do if dentro(v) then pessoa("rua",v.tipo,v.dir,floor(v.d*.18)%4,v.x,v.y) end end
  for _,v in ipairs(j.suves) do if dentro(v) then carro(v,j.t) end end
  for _,c in ipairs(j.cartoes) do
    if not c.pego and dentro(c) then
      local x,y=c.x,c.y-8+sin(j.t*3)*3
      disk(x,y,14,menta,.24);bisel(x-10,y-7,20,14,preto)
      caixa(x-8,y-5,16,10,areia);caixa(x-7,y-4,9,8,menta)
      caixa(x+4,y-4,3,4,salmao);caixa(x-7,y+1,9,3,azul);disk(x-3,y-1,2,amarelo)
    end
  end
  if j.alvo and dentro(j.alvo) then alvo(j.alvo.x,j.alvo.y,j.t) end
  if j.isca then
    cor(menta,.72);g.setLineWidth(1.5)
    for i=1,3 do g.circle("line",j.isca.x,j.isca.y,9+(j.t*31+i*11)%36) end
  end
  if j.carro then
    carro({x=j.x,y=j.y,ang=j.ang,tipo=j.carro.tipo},j.t,j)
  else
    pessoa("dupla",j.ator-1,j.dir,j.vel>4 and floor(j.ritmo*.19)%4 or 0,j.x,j.y)
    flecha(j.x,j.y-32,math.pi,j.ator==1 and salmao or menta,.61)
  end
  if j.pan>0 then cor(j.ator==1 and salmao or menta,j.pan/.42);g.setLineWidth(3);g.circle("line",j.x,j.y,64-110*j.pan) end
  for _,v in ipairs(j.fx) do
    local c=v.estilo=="fogo" and (v.t>.27 and amarelo or salmao) or v.estilo=="estrela" and menta or amarelo
    caixa(v.x,v.y,2+v.t*4,2+v.t*4,c,min(1,v.t*3))
  end
  g.pop()
  if j.alvo then
    local x,y=j.alvo.x-X,j.alvo.y-Y
    local dx,dy=x-135,y-240
    local dist=math.sqrt(dx*dx+dy*dy)
    if x<14 or x>256 or y<121 or y>366 then
      local k=min(113/max(.1,abs(dx)),112/max(.1,abs(dy)))
      local u,v=135+dx*k,240+dy*k
      disk(u,v,13,preto,.86)
      flecha(u,v,bairro.atan2(dx,-dy),amarelo,1)
    end
  end
end
local function hudRadar(j,x,y,w,h)
  bisel(x-3,y-3,w+6,h+6,preto)
  sprite("radar",x,y,w,h)
  local function pin(v,c,r)
    local u=x+w*v.x/1260;local b=y+h*v.y/1590
    disk(u,b,r+1,preto);disk(u,b,r,c)
  end
  if w>90 then
    for _,v in ipairs(j.cartoes)do if not v.pego then pin(v,menta,3) end end
  end
  if j.alvo then pin(j.alvo,amarelo,w>90 and 5 or 2) end
  for _,v in ipairs(j.suves) do pin(v,salmao,2) end
  pin(j,branco,w>90 and 4 or 2)
end
local function painel(j,b)
  local c=j.ator==1 and salmao or menta
  local n=j.ator==1 and "IARA" or "DAVI"
  local retrato=j.ator==1 and "iara" or "davi"
  bisel(8,10,133,40,preto,.94)
  caixa(11,13,32,34,c);sprite(retrato,11,10,32,37)
  word(n,50,17,areia,2)
  word("TROCAR",134,20,c,1,"r")
  word(bairro.area(j),50,36,menta,1)
  bisel(149,10,37,40,preto,.91)
  caixa(161,22,4,16,areia);caixa(170,22,4,16,areia)
  hudRadar(j,198,13,60,72)
  bisel(8,55,178,32,preto,.93)
  caixa(8,59,3,24,j.etapa==2 and salmao or amarelo)
  word(bairro.objetivo(j),17,61,j.etapa==2 and salmao or amarelo,1.5,nil,160)
  local sub="POSTAIS "..j.coletados.."/5"
  if j.carro then sub=math.floor(j.vel*.58).." KM/H" end
  word(sub,17,76,areia)
  if j.alvo then
    local d=math.sqrt((j.x-j.alvo.x)^2+(j.y-j.alvo.y)^2)
    word(floor(d*.3).." M",177,76,amarelo,1,"r")
  elseif j.etapa==2 then
    caixa(99,77,75,4,cinza)
    caixa(99,77,75*min(1,j.escapou/C.TEMPO_FUGA),4,menta)
  end
  if j.aviso and j.t<j.aviso.ate then
    local a=j.aviso
    bisel(25,97,220,24,preto,.92)
    if a.autor then
      local corNome=a.autor==1 and salmao or menta
      word(a.autor==1 and "IARA" or "DAVI",33,106,corNome)
      caixa(62,103,1,12,corNome)
      word(a.txt,69,106,areia,1,nil,169)
    else word(a.txt,135,105,menta,1,"c") end
  end
  local x,y=51,418
  disk(x,y,40,preto,.67);cor(areia,.76);g.setLineWidth(1);g.circle("line",x,y,38)
  for m=0,3 do
    local a=m*math.pi*.5
    flecha(x+27*sin(a),y-27*cos(a),a,areia,.53)
  end
  disk(x+b.mx*19,y+b.my*19,15,preto,.95)
  disk(x+b.mx*19,y+b.my*19,12,areia,.87)
  local texto=j.carro and (j.ator==1 and "TURBO" or "ISCA") or "CORRER"
  local val=j.carro and j.recarga[j.ator] or 0
  local forte=j.carro and j.poder>0
  local col=forte and amarelo or val>0 and cinza or c
  bisel(114,401,66,50,preto,.92)
  bisel(117,404,60,43,col)
  local tinta=val>0 and areia or preto
  word(texto,147,428,tinta,1.5,"c",54)
  if val>0 and not forte then word(math.ceil(val).." S",147,412,areia,1,"c")
  else
    for k=0,1 do
      local u=140+9*k
      traco(u,410,u+5,415,tinta,2)
      traco(u+5,415,u,420,tinta,2)
    end
  end
  bisel(186,387,76,64,preto)
  bisel(189,390,70,58,b.agir and areia or amarelo)
  local verbo=bairro.verbo(j)
  word(verbo,224,423,preto,1.55,"c",62)
  word(verbo=="ENTRAR" and "CARRO" or verbo=="SAIR" and "A PÉ" or "AÇÃO",224,404,preto,1,"c")
end
local function btn(b,i)
  local ativo=i==b.sel
  local back=ativo and amarelo or cinza
  bisel(b.x,b.y+3,b.w,b.h,preto)
  bisel(b.x,b.y,b.w,b.h,back)
  word(b.nome,b.x+b.w/2,b.y+(b.h-12)/2,ativo and escuro or areia,1.7,"c",b.w-16)
end
local function botoes(b)
  for i,d in ipairs(b.botoes) do d.sel=b.sel;btn(d,i) end
end
local function cartaz(t,b)
  sprite("cartaz",0,0,270,480)
  word("PORTO CORAL  /  BRASIL",135,10,preto,1,"c")
  sprite("marca",9,24+sin(t*1.8)*2,251,119)
  sprite("iara",8,138+sin(t*2)*1.3,139,177)
  sprite("davi",125,138+cos(t*2)*1.5,139,177)
  sprite("miragem",10,264+sin(t*3),250,91)
  for i=1,3 do
    local x=15+(i*57+t*13)%230;local y=102+sin(t*2+i)*9
    caixa(x-3,y,7,1,areia);caixa(x,y-3,1,7,areia)
  end
  botoes(b)
end
local function ajuda(b)
  caixa(0,0,270,480,escuro)
  sprite("iara",15,20,63,80);sprite("davi",70,20,63,80)
  word("PORTO",145,39,menta,2);word("CORAL",145,59,areia,2)
  word("A ÚLTIMA SESSÃO",135,119,amarelo,2,"c")
  local linhas={"A VÉRTICE QUER DERRUBAR O CINE.","O FILME COM A PROVA DA FRAUDE","ESTÁ NO ARQUIVO DA MARINA.","","DIRIJA ATÉ O MARCADOR AMARELO.","SAIA DO CARRO E USE DAVI NO COFRE.","DESPISTE OS CARROS DA VÉRTICE.","LEVE O FILME DE VOLTA AO CINE."}
  for i,t in ipairs(linhas)do word(t,19,137+i*15,areia,1,nil,233) end
  local teclas={{"WASD","MOVER OU ARRASTAR"},{"E","AÇÃO / ENTRAR / SAIR"},{"Q","TROCAR NO RETRATO"},{"ESPAÇO","TURBO / ISCA / CORRER"},{"M","ABRIR RADAR"},{"P","PAUSAR"}}
  for i,v in ipairs(teclas) do
    local y=270+i*21
    word(v[1],19,y,menta,1);word(v[2],76,y,areia,1,nil,170)
  end
  botoes(b)
end
function M.desenhar(j,b)
  local w,h=g.getDimensions()
  local escala=min(w/270,h/480)
  g.clear(.09,.07,.15)
  g.push()
  g.translate(floor((w-270*escala)/2),floor((h-480*escala)/2))
  g.scale(escala,escala)
  if b.modo=="inicio" then cartaz(b.tempo,b)
  elseif b.modo=="ajuda" then ajuda(b)
  elseif b.modo=="mapa" then
    word("PORTO CORAL",135,22,areia,2,"c")
    hudRadar(j,30,55,210,264)
    word("VOCÊ",33,334,areia);word("POSTAL",99,334,menta);word("OBJETIVO",173,334,amarelo)
    word(bairro.objetivo(j),135,364,amarelo,1.5,"c",236)
    word(j.coletados.."/5 POSTAIS",135,386,menta,1,"c")
    botoes(b)
  elseif b.modo=="fim" then
    sprite("cartaz",0,0,270,480)
    sprite("iara",12,72,138,176);sprite("davi",122,72,138,176)
    word("CINE CORAL",135,28,escuro,3,"c")
    bisel(13,218,244,136,escuro)
    word("CASA CHEIA!",135,237,amarelo,2.5,"c")
    word("A FRAUDE FOI REVELADA.",135,270,areia,1.4,"c")
    word("O CINEMA FICA!",135,290,areia,1.4,"c")
    word(j.coletados.."/5 POSTAIS RECOLHIDOS",135,324,menta,1,"c")
    for i=1,28 do
      local y=(b.tempo*(21+i)+i*48)%353
      local x=(i*71+sin(i+b.tempo*2)*8)%267
      if y<206 or x<13 or x>257 then caixa(x,y,3,6,i%2==0 and menta or amarelo) end
    end
    botoes(b)
  else
    mapaRua(j)
    if b.modo=="jogo" then painel(j,b)
    else
      caixa(0,0,270,480,preto,.64)
      bisel(19,87,232,307,escuro)
      word("PAUSA",135,109,areia,3,"c")
      word(bairro.objetivo(j),135,153,menta,1.45,"c",205)
      botoes(b)
    end
  end
  g.pop();cor(branco)
end
return M