local C = require "ajuste"
local muros = require "muros"
local M = {}
local pi,sqrt,min,max,abs=math.pi,math.sqrt,math.min,math.max,math.abs
local function clamp(x,a,b) return math.max(a,math.min(x,b)) end
local function dist(a,b)
  return sqrt((a.x-b.x)^2+(a.y-b.y)^2)
end
local function atan2(y,x)
  if x>0 then return math.atan(y/x) end
  if x<0 then return math.atan(y/x)+(y<0 and -pi or pi) end
  return y>=0 and pi/2 or -pi/2
end
M.atan2=atan2
local function dir(dx,dy)
  if abs(dx)>abs(dy) then return dx>=0 and 1 or 3 end
  return dy>0 and 0 or 2
end
local function approach(f,t,maximo)
  if abs(t-f)<maximo then return t end
  return f+(t>f and maximo or -maximo)
end
local function rotacionar(obj,t,dt)
  obj.ang=obj.ang+clamp((t-obj.ang+pi)%(pi*2)-pi,-dt*7,dt*7)
end
local function fisica(x,y,r,auto)
  if x<78+r or x>(auto and 1085 or 1152)-r or y<76+r or y>1498-r then return false end
  if y>449-r and y<614+r and x<1060 then
    if abs((x-4)%280-140)>51-r or x>1037 then return false end
  end
  for _,m in ipairs(muros) do
    if x+r>m[1] and x-r<m[1]+m[3] and y+r>m[2] and y-r<m[2]+m[4] then return false end
  end
  return true
end
local function auto(tipo,x,y,ang)
  return {tipo=tipo,x=x,y=y,ang=ang or 0}
end
local function rota(x,y,w,h,trecho,sp,anti)
  local n=trecho%(2*(w+h))
  if anti then n=2*(w+h)-n end
  local X,Y,A
  if n<w then X,Y,A=x+n,y,pi/2
  elseif n<w+h then X,Y,A=x+w,y+n-w,pi
  elseif n<2*w+h then X,Y,A=x+2*w+h-n,y,pi*1.5
  else X,Y,A=x,y+2*(w+h)-n,0 end
  if anti then A=A+pi end
  return {x=X,y=Y,ang=A}
end
local function aviso(j,txt,t,autor)
  j.aviso={txt=txt,ate=j.t+(t or 2.1),autor=autor}
end
local function criarFx(j,x,y,n,estilo)
  for k=1,n do
    local a=k*2.4+j.t
    local q=23+(k%9)*4
    j.fx[#j.fx+1]={x=x,y=y,vx=math.sin(a)*q,vy=math.cos(a)*q,t=.3+(k%3)*.13,estilo=estilo}
  end
end
function M.novo(som)
  local j={x=564,y=1380,ang=0,dir=0,ator=1,vx=0,vy=0,ritmo=0,vel=0,
    t=0,etapa=0,pan=0,recarga={0,0},poder=0,coletados=0,livre=false,rota=0,
    vagas={},trafego={},pessoas={},cartoes={},fx={},marcas={},suves={},escapou=0,
    alvo={x=591,y=1398},som=som,cx=564,cy=1380}
  j.vagas[1]=auto(1,591,1398,pi/2)
  j.vagas[2]=auto(2,1051,201,pi)
  local pistas={144,424,704,984}
  local ruas={148,404,660,916,1172,1428}
  for i=1,4 do
    for k=1,5 do
      if k~=2 and not (i==4 and k==1) then
        local u=i%2==0 and -1 or 1
        j.vagas[#j.vagas+1]=auto(1+(i*5+k*3)%5,pistas[i]+u*36,ruas[k]+99+(i%2)*62,u==1 and 0 or pi)
      end
    end
  end
  for k=1,6 do
    for i=1,3 do
      if k~=6 or i~=2 then
        j.vagas[#j.vagas+1]=auto(2+(i+k)%4,pistas[i]+90,ruas[k]+(i%2==0 and 34 or -34),i%2==0 and pi/2 or -pi/2)
      end
    end
  end
  for i=1,27 do
    local z=i%2==0 and 18 or -18
    local w=1+(i%3);local h=2+(i%4)
    local x=pistas[(i*7)%(4-w)+1]+z
    local y=ruas[(i*5)%(6-h)+1]+z
    local c=auto(1+(i*7)%8,x,y)
    if c.tipo==6 then c.tipo=7 end
    c.trajeto={x,y,280*w-z*2,256*h-z*2}
    c.anti=z<0;c.dist=i*343;c.sp=43+((i*29)%37)
    j.trafego[i]=c
  end
  for k=1,5 do
    for i=1,3 do
      for z=0,4 do
        local a=pistas[i]+53;local b=ruas[k]+56
        local ped={x=a,y=b,base={a,b,174,144},d=(k*381+z*130+i*202)%630,
           tipo=(k+i+z)%4,sp=12+(z*3+k)%8,anti=(i+k+z)%2==0}
        if k~=2 then j.pessoas[#j.pessoas+1]=ped end
      end
    end
  end
  j.cartoes={{x=984,y=1172},{x=1112,y=611},{x=332,y=243},{x=144,y=1000},{x=566,y=777}}
  aviso(j,"BORA SALVAR O CINE CORAL?",2.5,1)
  return j
end
local function proximos(j)
  j.perto=nil
  if not j.carro then
    local best=math.huge
    for _,v in ipairs(j.vagas) do
      local d=dist(j,v)
      if d<best then best=d;j.perto=v end
    end
    if j.etapa==0 then j.alvo=j.perto end
    if best>43 then j.perto=nil end
  end
end
function M.verbo(j)
  proximos(j)
  if j.carro then return "SAIR" end
  if j.etapa==1 and dist(j,j.alvo)<53 then return j.ator==2 and "ABRIR" or "TROCAR" end
  if j.etapa==3 and dist(j,j.alvo)<45 then return "EXIBIR" end
  if j.perto then return "ENTRAR" end
  return "MAPA"
end
local function saida(j)
  for off=0,7 do
    local a=off*pi/4+j.ang+pi
    local x,y=j.x+math.cos(a)*21,j.y+math.sin(a)*21
    if fisica(x,y,5,false) then return x,y end
  end
  return j.x,j.y
end
function M.acao(j,cmd)
  if cmd=="trocar" then
    j.ator=3-j.ator;j.poder=0;j.pan=.42;j.som("troca")
    aviso(j,j.ator==1 and "DEIXA O VOLANTE COMIGO." or "EU CUIDO DO ARQUIVO.",1.8,j.ator)
  elseif cmd=="poder" then
    if not j.carro then
      if (not j.correr) or j.correr<=j.t then j.correr=j.t+2;j.som("passo") end
    elseif j.recarga[j.ator]<=0 then
      j.poder=j.ator==1 and C.DURACAO_TURBO or 3.2
      j.recarga[j.ator]=j.poder+4
      if j.ator==2 then
        j.isca={x=j.x,y=j.y,t=3.2}
        aviso(j,"DESVIEI ELES. VAI!",1.4,2)
      else aviso(j,"SEGURA ESSA!",1.2,1) end
      j.som(j.ator==1 and "turbo" or "isca")
    end
  elseif cmd=="agir" then
    local verbo=M.verbo(j)
    if verbo=="TROCAR" then M.acao(j,"trocar")
    elseif verbo=="ABRIR" then
      j.etapa=2
      j.alvo=nil
      j.suves={auto(6,983,110,pi),auto(6,1001,266,0)}
      criarFx(j,j.x,j.y-7,21,"estrela")
      aviso(j,"O FILME PROVA A FRAUDE!",2.3,2)
      j.som("alerta")
    elseif verbo=="EXIBIR" then
      j.etapa=4;j.alvo=nil;j.terminou=true;j.som("vitoria")
      criarFx(j,j.x,j.y,34,"estrela")
    elseif verbo=="SAIR" then
      j.carro.x,j.carro.y,j.carro.ang=j.x,j.y,j.ang
      j.vagas[#j.vagas+1]=j.carro
      j.x,j.y=saida(j)
      j.carro=nil;j.vx,j.vy,j.vel,j.poder=0,0,0,0
      j.som("porta")
    elseif verbo=="ENTRAR" then
      for i,v in ipairs(j.vagas) do if v==j.perto then table.remove(j.vagas,i);break end end
      j.carro=j.perto
      j.x,j.y,j.ang=j.carro.x,j.carro.y,j.carro.ang
      j.vx,j.vy,j.vel=0,0,0
      j.som("porta")
      if j.etapa==0 then
        j.etapa=1;j.alvo={x=1067,y=155}
        aviso(j,"O ROLO ESTÁ NA MARINA!",2,2)
      end
    else return "mapa" end
  end
end
local function moverCidade(j,dt)
  for _,a in ipairs(j.trafego) do
    local ob=dist(a,j)<48
    if not ob then a.dist=a.dist+dt*a.sp end
    local t=a.trajeto
    local q=rota(t[1],t[2],t[3],t[4],a.dist,a.sp,a.anti)
    a.x,a.y=q.x,q.y
    rotacionar(a,q.ang,dt)
  end
  for _,a in ipairs(j.pessoas) do
    local t=a.base
    a.d=a.d+a.sp*dt
    local q=rota(t[1],t[2],t[3],t[4],a.d,a.sp,a.anti)
    a.x,a.y=q.x,q.y
    a.dir=dir(math.sin(q.ang),-math.cos(q.ang))
  end
end
local function fuga(j,dt)
  if j.etapa~=2 then return end
  local perto=1000
  local alvo=j.isca or j
  for i,v in ipairs(j.suves) do
    local d=dist(v,j)
    perto=min(perto,d)
    if dist(v,alvo)>45 then
      local dx,dy=alvo.x-v.x,alvo.y-v.y
      local proxX=clamp(144+math.floor((v.x-4)/280)*280,144,984)
      local proxY=clamp(148+math.floor((v.y-20)/256)*256,148,1428)
      if abs(dx)>60 and abs(dy)>60 then
        if abs(v.x-proxX)<12 and abs(v.y-proxY)>10 then dx=proxX-v.x
        elseif abs(v.x-proxX)>10 and abs(v.y-proxY)<12 then dy=proxY-v.y
        elseif abs(dx)<abs(dy) then dx=0 else dy=0 end
      end
      local des=atan2(dx,-dy)
      rotacionar(v,des,dt)
      local sp=dt*(100+i*8)
      local nx,ny=v.x+math.sin(v.ang)*sp,v.y-math.cos(v.ang)*sp
      if fisica(nx,v.y,10,true) then v.x=nx end
      if fisica(v.x,ny,10,true) then v.y=ny end
    end
  end
  if perto>C.DISTANCIA_FUGA then j.escapou=j.escapou+dt else j.escapou=0 end
  if j.escapou>=C.TEMPO_FUGA then
    j.etapa=3;j.suves={};j.alvo={x=564,y=1380}
    aviso(j,"RUA LIVRE! PRO CINEMA!",2.2,1)
    j.som("coleta")
  end
end
local function mover(j,dt,ux,uy)
  local input=sqrt(ux*ux+uy*uy)
  if input>1 then ux=ux/input;uy=uy/input end
  local pot=j.ator==1 and j.poder>0
  local sp= j.carro and C.VELOCIDADE*(pot and C.FATOR_TURBO or 1) or ((j.correr or 0)>j.t and 98 or 62)
  local accel=j.carro and (input>.1 and 396 or 824) or 920
  j.vx=approach(j.vx,ux*sp,dt*accel);j.vy=approach(j.vy,uy*sp,dt*accel)
  if input>.08 then
    rotacionar(j,atan2(ux,-uy),dt)
    j.dir=dir(ux,uy)
  end
  j.vel=sqrt(j.vx*j.vx+j.vy*j.vy)
  local radius=j.carro and 12 or 4
  local hit=false
  local x,y=j.x+j.vx*dt,j.y+j.vy*dt
  if fisica(x,j.y,radius,j.carro) then j.x=x else hit=abs(j.vx)>83;j.vx=0 end
  if fisica(j.x,y,radius,j.carro) then j.y=y else hit=hit or abs(j.vy)>83;j.vy=0 end
  if hit and (j.impacto or 0)<j.t then
    criarFx(j,j.x,j.y,10,"faísca");j.impacto=j.t+.75;j.som("batida")
  end
  if j.carro then
    for _,lista in ipairs({j.trafego,j.vagas}) do
      for _,v in ipairs(lista) do
        local d=dist(j,v)
        if d<25 then
          local k=(25-d)/max(1,d)
          local tx=j.x+(j.x-v.x)*k
          local ty=j.y+(j.y-v.y)*k
          if fisica(tx,ty,radius,true) then j.x,j.y=tx,ty end
          if (j.impacto or 0)<j.t and j.vel>60 then
            criarFx(j,j.x,j.y,7,"faísca");j.impacto=j.t+.44;j.som("batida")
          end
        end
      end
    end
    j.rastro=(j.rastro or 0)+dt
    if j.vel>25 and j.rastro>.04 then
      local nx=j.x-math.sin(j.ang)*19
      local ny=j.y+math.cos(j.ang)*19
      j.marcas[#j.marcas+1]={x=nx,y=ny,ang=j.ang,t=1.1}
      if pot then criarFx(j,nx,ny,3,"fogo") end
      j.rastro=0
    end
  end
  j.ritmo=j.ritmo+j.vel*dt
end
function M.atualizar(j,dt,dx,dy)
  j.t=j.t+dt
  j.pan=max(0,j.pan-dt)
  j.poder=max(0,j.poder-dt)
  if j.isca then j.isca.t=j.isca.t-dt;if j.isca.t<0 then j.isca=nil end end
  for i=1,2 do j.recarga[i]=max(0,j.recarga[i]-dt) end
  moverCidade(j,dt)
  mover(j,dt,dx,dy)
  fuga(j,dt)
  if j.etapa==1 and dist(j,j.alvo)<75 and not j.chegou then
    j.chegou=true;aviso(j,"DEIXA QUE EU ABRO.",2,2)
  end
  for _,c in ipairs(j.cartoes) do
    if not c.pego and dist(j,c)<31 then
      c.pego=true;j.coletados=j.coletados+1
      aviso(j,"POSTAL DE PORTO CORAL "..j.coletados.."/5",1.65)
      criarFx(j,c.x,c.y,14,"estrela");j.som("coleta")
    end
  end
  for _,grupo in ipairs({j.fx,j.marcas}) do
    for i=#grupo,1,-1 do
      local v=grupo[i];v.t=v.t-dt
      if v.vx then v.x=v.x+v.vx*dt;v.y=v.y+v.vy*dt end
      if v.t<=0 then table.remove(grupo,i) end
    end
  end
  local bx,by=clamp(j.x+j.vx*.172,135,1125),clamp(j.y+j.vy*.14-14,240,1350)
  local m=1-math.exp(-7*dt)
  j.cx=j.cx+(bx-j.cx)*m;j.cy=j.cy+(by-j.cy)*m
  proximos(j)
end
function M.objetivo(j)
  if j.etapa==0 then return "ENTRE NUM CARRO" end
  if j.etapa==1 then
    if dist(j,j.alvo)<67 then
      if j.carro then return "SAIA DO CARRO" end
      if j.ator==1 then return "MUDE PARA DAVI" end
      return "ABRA O ARQUIVO"
    end
    return "VÁ AO ARQUIVO"
  elseif j.etapa==2 then
    if not j.carro then return "PEGUE UM CARRO!" end
    return j.escapou>0 and "MANTENHA DISTÂNCIA" or "DESPISTE A VÉRTICE"
  elseif j.etapa==3 then
    if dist(j,j.alvo)<45 then return j.carro and "SAIA DO CARRO" or "EXIBA O FILME" end
    return "VOLTE AO CINEMA"
  end
  if j.coletados<5 then return "EXPLORE A CIDADE" end
  return "TODOS OS POSTAIS!"
end
function M.area(j)
  if j.y<450 then return j.x>699 and "MARINA" or "CAIS ANTIGO" end
  if j.y<615 then return "CANAL AZUL" end
  if j.x>860 then return "ORLA DO SOL" end
  if j.y<910 then return "JARDINS" end
  if j.y<1170 then return "CENTRO" end
  return "BAIRRO DO CINE"
end
return M