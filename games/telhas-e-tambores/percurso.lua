-- O músico pisa sobre as telhas e atravessa os beirais de baixo para cima.
local Percurso = {}
Percurso.__index = Percurso

local velocidade = 110
local gravidade = 680
local impulso = 216
local batida = 258
local passo = 1/120

function Percurso.novo(fase, aoEvento)
  local p = setmetatable({
    mapa=fase, x=fase.inicio.x, y=fase.inicio.y, vx=0, vy=0, dir=1,
    camera=0, tempo=0, pe=0, pulso=0, salto=0, sobra=0, noChao=true,
    evento=aoEvento, pontos=0, quedas=0, origem=fase.inicio,
    coletadas={}, batucadas={}, retorno=0, terminou=false
  }, Percurso)
  return p
end

function Percurso:pular()
  self.salto = .135
end

function Percurso:impulsionar(v)
  self.vy = -v
  self.noChao = false
  self.pe = 0
  self.salto = 0
end

function Percurso:repor()
  self.x, self.y = self.origem.x, self.origem.y
  self.vx, self.vy, self.salto = 0, 0, 0
  self.noChao = true
  self.dir = 1
  self.camera = math.max(0,math.min(self.x-91, self.mapa.largura-320))
end

function Percurso:avancar(dt,direcao)
  self.tempo = self.tempo + dt
  if self.retorno > 0 then
    self.retorno = self.retorno - dt
    if self.retorno <= 0 then self:repor() end
    return
  end
  if self.noChao then self.pe = .086 else self.pe = math.max(0,self.pe-dt) end
  if self.salto > 0 and self.pe > 0 then
    self:impulsionar(impulso)
    self.evento("salto",self.x,self.y-1)
  end
  self.salto = math.max(0,self.salto-dt)
  local alvo = velocidade*direcao
  local a = (self.noChao and 1220 or 680)*dt
  if self.vx < alvo then self.vx = math.min(self.vx+a,alvo) else self.vx = math.max(self.vx-a,alvo) end
  if direcao ~= 0 then self.dir = direcao end
  local yAntes = self.y
  self.x = math.max(10,math.min(self.mapa.largura-10,self.x+self.vx*dt))
  self.vy = math.min(340,self.vy + gravidade*dt)
  self.y = self.y + self.vy * dt
  local chao = self.noChao
  self.noChao = false
  if self.vy >= 0 then
    for _,p in ipairs(self.mapa.pisos) do
      if self.x+4 > p.x and self.x-4 < p.x+self.mapa.tamanho and yAntes <= p.y and self.y >= p.y then
        self.noChao = true
        self.y,self.vy = p.y,0
        if not chao then self.evento("poeira", self.x,self.y) end
        if self.x > self.origem.x + 52 and not chao then
          self.origem = {x=p.x+self.mapa.tamanho/2,y=p.y}
        end
        break
      end
    end
    for i,t in ipairs(self.mapa.tambores) do
      local cruzou = math.abs(t.x-self.x) <= 4 and self.noChao and self.y == t.y
      local pousou = math.abs(t.x-self.x) <= 13 and yAntes <= t.y-20 and self.y >= t.y-20
      if cruzou or pousou then
        self.y = t.y-20
        self:impulsionar(batida)
        self.batucadas[i] = self.tempo
        self.evento("tambor",t.x,t.y-20)
        break
      end
    end
  end
  for i,n in ipairs(self.mapa.notas) do
    if not self.coletadas[i] and math.abs(n.x-self.x)<15 and math.abs(n.y-self.y+15)<19 then
      self.coletadas[i] = true
      self.pontos = self.pontos+1
      self.pulso = .18
      self.evento("nota",n.x,n.y,self.pontos)
    end
  end
  if self.y > 205 then
    self.retorno = .42
    self.quedas = self.quedas+1
    self.evento("queda",self.x,169)
  end
  if self.noChao and math.abs(self.x-self.mapa.palco.x) < 18 then
    if self.pontos >= self.mapa.meta then
      self.terminou = true
      self.evento("chegada",self.x,self.y-20)
    else
      self.origem = self.mapa.inicio
      self.retorno = .95
      self.evento("faltam",self.x,self.y-24,self.mapa.meta-self.pontos)
    end
  end
  self.pulso = math.max(0,self.pulso-dt)
  local foco = self.x - (self.dir>0 and 101 or 199)
  local desejada = math.max(0,math.min(foco,self.mapa.largura-320))
  self.camera = self.camera + (desejada-self.camera)*math.min(1,10*dt)
end

function Percurso:atualizar(dt,direcao)
  self.sobra = self.sobra+dt
  while self.sobra >= passo and not self.terminou do
    self:avancar(passo,direcao)
    self.sobra = self.sobra - passo
  end
end

return Percurso
