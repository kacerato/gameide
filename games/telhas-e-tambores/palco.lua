-- Arte, tipografia e composição em 320 × 180. Só a projeção final muda de escala.
local Dados = require "dados"
local utf8 = require "utf8"
local g = love.graphics
local Palco = {}
local imagem, folhas, letras = {}, {}, {}
local piso
local arred = function(n) return math.floor(n+.5) end
local function rgb(n)
  return {math.floor(n/65536)/255, math.floor(n/256)%256/255, n%256/255}
end
local C = {
  tinta=rgb(0x301f3f), ameixa=rgb(0x593154), vinho=rgb(0x92364c),
  rosa=rgb(0xff95a6), coral=rgb(0xff7150), vermelho=rgb(0xdc4551),
  ouro=rgb(0xffd252), laranja=rgb(0xff9c43), creme=rgb(0xfff3d6),
  agua=rgb(0x60ead1), verde=rgb(0x21bab5), mar=rgb(0x1d778d),
}
Palco.cores=C

local function carregar(nome)
  if not imagem[nome] then
    imagem[nome]=g.newImage("assets/"..nome..".png")
  end
  return imagem[nome]
end
local function livro(nome)
  local anim = Dados.ler("assets/"..nome..".anim.json")
  local atlas = Dados.ler(anim.atlas)
  local img = g.newImage(atlas.image)
  local quadros = {}
  for _,f in ipairs(atlas.frames) do
    quadros[f.name] = g.newQuad(f.x,f.y,f.w,f.h,img:getDimensions())
  end
  for _,clip in ipairs(anim.clips) do
    local faixa = {img=img, fps=clip.fps, repete=clip.mode~="once"}
    for _,k in ipairs(clip.frames) do faixa[#faixa+1]=assert(quadros[k],k) end
    folhas[clip.name]=faixa
  end
end
function Palco.iniciar()
  g.setDefaultFilter("nearest","nearest")
  local base=carregar("letreiro")
  for i,ch in ipairs(Dados.ler("assets/letreiro.json")) do
    letras[ch]=g.newQuad(((i-1)%16)*6,math.floor((i-1)/16)*11,6,11,base:getDimensions())
  end
  livro("batuque")
  livro("festa")
  for _,nome in ipairs({"bandeiras","capa","marca","folhas"}) do carregar(nome) end
end

local function pintar(c,a)
  g.setColor(c[1],c[2],c[3],a or 1)
end
local function branco() g.setColor(1,1,1,1) end
local function caixa(x,y,w,h,c,a)
  pintar(c,a)
  g.rectangle("fill",arred(x),arred(y),w,h)
end
local function placa(x,y,w,h,c)
  caixa(x+2,y,w-4,h,C.tinta)
  caixa(x,y+2,w,h-4,C.tinta)
  caixa(x+2,y+1,w-4,h-2,c)
  caixa(x+1,y+2,w-2,h-4,c)
end
local function texto(s,x,y,c,meio,k)
  k=k or 1
  if meio then x=arred(x-(utf8.len(s)*6-1)*k/2) end
  pintar(c)
  for _,u in utf8.codes(s) do
    local ch=utf8.char(u)
    if ch~=" " then g.draw(imagem.letreiro,letras[ch] or letras["?"],x,y-2*k,0,k,k) end
    x=x+6*k
  end
end
local function sprite(nome,x,y,t,dir,fixo)
  local f=folhas[nome]
  local n=math.floor(t*f.fps)
  local quadro=fixo or (f.repete and n%#f+1 or math.min(n+1,#f))
  branco()
  g.draw(f.img,f[quadro],arred(x),arred(y),0,dir or 1,1,16,31)
end
local function fundo(idx,cam,t)
  branco()
  g.draw(carregar("ceu"..idx),0,0)
  for i=1,4 do
    local x=arred(330-(i*103+t*(7+i)+cam*.11)%355)
    local y=arred(38+7*i+math.sin(t+i)*3)
    local z=(t*3+i)%2<1 and 1 or -1
    caixa(x-2,y,2,1,C.ameixa)
    caixa(x+1,y,2,1,C.ameixa)
    caixa(x,y+z,1,1,C.ameixa)
  end
  branco()
  g.draw(carregar("morros"..idx),-arred(cam*.15),0)
  g.draw(carregar("vila"..idx),-arred(cam*.34),0)
  local dx=-arred(cam*.72)%320
  local y=arred(math.sin(t*2))-13
  g.draw(imagem.bandeiras,dx-320,y)
  g.draw(imagem.bandeiras,dx,y)
end

function Palco.preparar(m)
  local t=m.tileset
  local img=g.newImage(t.image)
  local quadros={}
  for i=0,t.tileCount-1 do
    local x=t.margin+(i%t.columns)*(t.tileWidth+t.spacing)
    local y=t.margin+math.floor(i/t.columns)*(t.tileHeight+t.spacing)
    quadros[i]=g.newQuad(x,y,t.tileWidth,t.tileHeight,img:getDimensions())
  end
  -- Os mapas continuam editáveis. O mosaico visível é montado uma vez por fase.
  piso=g.newCanvas(m.largura,180)
  piso:setFilter("nearest","nearest")
  g.push("all")
  g.setCanvas(piso)
  g.origin()
  g.clear(0,0,0,0)
  branco()
  for _,tile in ipairs(m.desenho) do
    if tile.y<180 then g.draw(img,quadros[tile.idx],tile.x,tile.y) end
  end
  g.setCanvas()
  g.pop()
  for _,base in ipairs({"ceu","morros","vila"}) do carregar(base..m.ceu) end
end

local function botao(b,i,j)
  local cor=b.destaque and C.ouro or C.creme
  local baixo=j.pressionado==i
  local x,y,w,h=b.x,b.y,b.w,b.h
  if b.tipo=="direita" or b.tipo=="esquerda" or b.tipo=="pular" then
    baixo=j.teclas[b.tipo]
    cor=b.tipo=="pular" and C.ouro or C.agua
  end
  placa(x,y,w,h,C.ameixa)
  if baixo then y=y+2;h=h-2;cor=C.laranja end
  placa(x,y,w,h-2,cor)
  caixa(x+3,y+2,w-6,1,C.creme)
  local ix=x+math.floor(w/2)
  local iy=y+math.floor((h-2)/2)
  if b.tipo=="pausa" then
    caixa(ix-5,iy-5,3,10,C.tinta)
    caixa(ix+2,iy-5,3,10,C.tinta)
  elseif b.tipo=="pular" then
    caixa(ix-2,iy-1,5,8,C.tinta)
    for k=0,6 do caixa(ix-k,iy-6+k,2*k+1,1,C.tinta) end
  elseif b.tipo=="esquerda" or b.tipo=="direita" then
    local s=b.tipo=="direita" and 1 or -1
    for k=0,6 do caixa(ix+s*(4-k),iy-k,2,2*k+1,C.tinta) end
    caixa(ix-5,iy-2,10,5,C.tinta)
  else
    local foco=j.selecao==i and not j.toque
    if foco then
      for k=0,4 do caixa(x+7+k,iy-4+k,1,9-2*k,C.tinta) end
    end
    texto(b.rotulo,ix,iy-3,C.tinta,true)
  end
end

local function menu(j)
  fundo(1,j.t*2%92,j.t)
  branco()
  g.draw(imagem.folhas,0,92)
  g.draw(imagem.folhas,320,94,0,-1,1)
  g.draw(imagem.capa,2,33+arred(math.sin(j.t*6)))
  g.draw(imagem.marca,113,10+arred(math.sin(j.t*3)))
  for i=1,5 do
    local x=14+(i*51)%99
    local y=51-(j.t*14+i*9)%45
    if y>21 then caixa(x,y,3,2,i%2==0 and C.agua or C.creme) end
  end
end

local function cena(j)
  local p=j.p
  local m=p.mapa
  local t=p.tempo
  local cam=arred(p.camera)
  fundo(m.ceu,cam,t)
  branco()
  g.draw(piso,-cam,0)
  for i,d in ipairs(m.tambores) do
    local dt=t-(p.batucadas[i] or -10)
    local k=dt<.085 and 2 or dt<.21 and 3 or 1
    sprite("tambor",d.x-cam,d.y,t,1,k)
  end
  for i,n in ipairs(m.notas) do
    if not p.coletadas[i] and n.x>cam-20 and n.x<cam+342 then
      sprite("nota",n.x-cam,n.y+12+math.sin(t*4+i)*2,t+.2*i)
    end
  end
  local x,y=m.palco.x-cam,m.palco.y
  if x<356 then
    if not p.terminou then
      caixa(x+18,y-56,2,56,C.tinta)
      caixa(x+20,y-56,2,56,C.laranja)
      placa(x-21,y-58,46,17,C.tinta)
      texto("BLOCO",x+2,y-53,C.ouro,true)
    end
    sprite(m.artista,x,y,t)
  end
  local estado
  if p.terminou then estado="festa"
  elseif not p.noChao then estado=p.vy<0 and "salto" or "cair"
  elseif math.abs(p.vx)>5 then estado="correr"
  else estado="parado" end
  if p.noChao then caixa(p.x-cam-9,p.y-1,18,2,C.tinta,.6) end
  sprite(estado,p.x-cam,p.y,t,p.dir)
  if cam<49 then branco(); g.draw(imagem.folhas,-44-cam,107) end
  for _,f in ipairs(j.faixas) do
    caixa(f.x-cam,f.y,2+f.tipo%2,2,f.cor)
  end
  if j.modo=="jogo" then
    placa(7,7,55,31,C.tinta)
    sprite("nota",17,28,t)
    texto(p.pontos.."/"..#m.notas,42,13,p.pulso>0 and C.ouro or C.creme,true)
    texto("META "..m.meta,34,26,p.pontos>=m.meta and C.agua or C.ouro,true)
    if t<2.4 and p.x<85 then
      local w=utf8.len(m.nome)*6+16
      placa(160-w/2,17,w,16,C.tinta)
      texto(m.nome,160,22,C.ouro,true)
    end
    local progresso=math.min(1,p.x/m.palco.x)
    caixa(111,10,98,4,C.tinta)
    caixa(112,11,arred(96*progresso),2,C.ouro)
    caixa(111+arred(96*progresso),9,3,6,C.creme)
    if j.aviso then
      local w=utf8.len(j.aviso)*6+18
      placa(160-w/2,137,w,20,C.tinta)
      texto(j.aviso,160,143,C.creme,true)
    end
    if not j.toque and t<4.5 and p.x<100 then
      placa(58,155,204,18,C.tinta)
      texto("SETAS  MOVER   /   ESPAÇO  PULAR",160,160,C.creme,true)
    end
  end
end

local function confete(t)
  local cores={C.ouro,C.agua,C.rosa,C.creme,C.coral}
  for i=1,38 do
    local x=(i*69+math.sin(t*2+i)*9)%320
    local y=(i*17+t*(21+i%8*3))%180
    caixa(x,y,i%2+1,i%3+1,cores[i%#cores+1])
  end
end
local function desfile(j)
  local t=j.t
  fundo(3,120,t)
  for i=1,3 do
    local x=46+(i-1)*106
    local y=42+math.sin(t+i)*16
    local d=((t*22+i*11)%34)
    for k=1,16 do
      if d<26 then
        local a=math.pi*k/8
        caixa(x+math.sin(a)*d,y+math.cos(a)*d,2,2,k%2==0 and C.ouro or C.rosa)
      end
    end
  end
  caixa(0,116,320,64,C.tinta)
  caixa(0,116,320,3,C.ouro)
  caixa(0,120,320,3,C.coral)
  for i=1,8 do
    local x=i*36-2
    if i>4 then x=x+18 end
    sprite(({"bia","dora","tito"})[1+i%3],x,116,t+.1*i)
  end
  sprite("festa",160,113+math.sin(t*10)*3,t)
  confete(t)
  placa(52,27,216,46,C.tinta)
  texto("O BLOCO TOCOU!",160,35,C.ouro,true,2)
  texto(j.total.." NOTAS NA FOLIA",160,57,C.creme,true)
end

function Palco.desenhar(j)
  local w,h=g.getDimensions()
  local k=math.min(w/320,h/180)
  g.clear(.18,.12,.23,1)
  g.push()
  g.translate(math.floor((w-320*k)/2),math.floor((h-180*k)/2))
  g.scale(k,k)
  if j.modo=="inicio" then menu(j)
  elseif j.modo=="fim" then desfile(j)
  elseif j.modo=="ajuda" then
    fundo(1,35,j.t)
    placa(30,9,260,161,C.tinta)
    texto("O CORTEJO",160,17,C.ouro,true,2)
    sprite("correr",57,70,j.t)
    sprite("tambor",57,100,j.t)
    sprite("nota",57,126,j.t)
    texto("CHEGUE AO BLOCO DO OUTRO LADO.",81,46,C.creme)
    texto(j.toque and "TOQUE NAS SETAS PARA CORRER." or "USE AS SETAS OU A E D.",81,58,C.agua)
    texto("PISE NO SURDO PARA VOAR.",81,76,C.creme)
    texto(j.toque and "A SETA AMARELA FAZ PULAR." or "ESPAÇO TAMBÉM FAZ PULAR.",81,88,C.agua)
    texto("JUNTE A COTA DE NOTAS.",81,106,C.creme)
    texto("UMA QUEDA NÃO APAGA AS NOTAS.",81,118,C.agua)
  else
    cena(j)
    if j.modo=="pausa" then
      caixa(0,0,320,180,C.tinta,.54)
      placa(69,10,182,160,C.tinta)
      texto("PAUSA",160,22,C.ouro,true,2)
    elseif j.modo=="encontro" then
      confete(j.t)
      placa(63,13,194,62,C.tinta)
      texto(({"BIA","DORA","TITO"})[j.fase].." ENTROU NO BLOCO!",160,28,C.ouro,true)
      texto(j.p.pontos.." DE "..#j.p.mapa.notas.." NOTAS",160,44,C.creme,true)
      texto(j.p.pontos==#j.p.mapa.notas and "RITMO PERFEITO!" or "VALEU, BATUQUE!",160,61,C.agua,true)
    end
  end
  for i,b in ipairs(j.botoes) do botao(b,i,j) end
  branco()
  g.pop()
end
return Palco
