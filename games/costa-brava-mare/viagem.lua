-- Estado de uma partida de Maré Oculta. As medidas usam os pixels dos PNGs.
local A=require("ajustes")
local C=require("cidade")
local V={};V.__index=V
local atan2=math.atan2 or math.atan
V.cais=C.cais
V.perolas={{324,830},{520,583},{331,462},{775,935},{540,1220},{217,1075}}
V.filme={396,481}
V.naufragio={364,592}
V.cinema={188,345}
V.vivas={{197,275},{332,370},{263,196}}
local function limit(v,a,b)return math.max(a,math.min(v,b))end
local function dist(x,y,a,b)return math.sqrt((x-a)^2+(y-b)^2)end
local function inside(lista,x,y,r)
    for _,b in ipairs(lista) do
        if x>=b[1]-r and x<=b[3]+r and y>=b[2]-r and y<=b[4]+r then return true end
    end
    return false
end
local function mar(x,y)
    return x>10 and x<910 and y>15 and y<1282 and not inside(C.terra,x,y,14)
end
local function rua(x,y)
    return x>6 and x<905 and inside(C.terra,x,y,0) and not inside(C.solidos,x,y,3)
end
function V.nova()
    return setmetatable({x=257,y=1056,vx=0,vy=0,tempo=0,modo="pe",ator="davi",
        barcoX=311,barcoY=1056,angulo=0,sinal=0,busca=0,troca=0,bonus=0,coletadas={},
        aviso="",avisoT=0,imersao=0,ar=0,impulso=0,protege=0,direita=true,face=1},V)
end
function V:avisar(txt,som,dur)
    self.aviso=txt;self.avisoT=dur or 2
    if som then self.tocar(som) end
end
function V.tocar()end
function V:proximo()
    for k,c in ipairs(C.cais) do
        if dist(self.x,self.y,c[1],c[2])<52 then return k end
    end
end
function V:proa(k)
    local c=C.cais[k]
    return c[1]+(c[1]>350 and -1 or 1)*32,c[2]
end
function V:alvo()
    if self.fim then
        local n,d
        for i,p in ipairs(self.perolas) do
            local da=dist(self.x,self.y,p[1],p[2])
            if not self.coletadas[i] and (not d or da<d) then n,d=p,da end
        end
        return n
    end
    if self.modo=="mergulho" then return self.emMaos and {self.x,73} or self.filme end
    if self.modo=="pe" then
        if self.prova then return self.cinema end
        local d,p
        for _,q in ipairs(C.cais) do
            local v=dist(self.x,self.y,q[1],q[2])
            if not d or v<d then d,p=v,q end
        end
        return p
    end
    if self.prova then return C.cais[2] end
    if self.achou then return self.naufragio end
    return {340,612}
end
function V:distancia()
    local p=self:alvo()
    return p and dist(self.x,self.y,p[1],p[2]) or 0
end
function V:objetivo()
    if self.fim then return self.bonus==#self.perolas and "Porto Coral completo" or "Explore a baía" end
    if self.modo=="pe" then
        if self.prova then return "Leve o filme ao Cine" end
        return "Embarque no píer"
    end
    if self.modo=="mergulho" then
        if self.emMaos then return "Volte à superfície" end
        return self:distancia()<38 and "Recolha a lata de filme" or "Explore o naufrágio"
    end
    if self.prova then return self:distancia()<52 and "Atraque no cais" or "Volte ao Cais do Cine" end
    if not self.achou then
        if self:distancia()>100 then return "Vá ao recife" end
        return self.ator=="davi" and "Use o sonar" or "Chame Davi pro sonar"
    end
    if self:distancia()>52 then return "Vá até a boia" end
    return self.ator=="iara" and "Mergulhe com Iara" or "Troque para Iara"
end
function V:acao()
    if self.modo=="pe" then
        if self.prova and not self.fim and self:distancia()<33 then return "Projetar" end
        if self:proximo() then return "Embarcar" end
        return "Correr"
    end
    if self.modo=="mergulho" then
        if self:distancia()<38 and not self.emMaos then return "Pegar" end
        return "Nadar"
    end
    if self:proximo() then return "Atracar" end
    if self.achou and not self.prova and self:distancia()<=52 then
        return self.ator=="iara" and "Descer" or "Trocar"
    end
    if self.ator=="davi" and not self.prova then return "Sonar" end
    return "Turbo"
end
function V:trocar()
    if self.modo=="mergulho" then
        self:avisar("Iara está debaixo d’água")
        return
    end
    self.ator=self.ator=="davi" and "iara" or "davi"
    self.troca=.9
    self:avisar(self.ator=="iara" and "Iara   /   mergulhadora" or "Davi   /   piloto","troca")
end
function V:usar()
    local acao=self:acao()
    if acao=="Embarcar" then
        self.modo="barco";self.angulo=0
        self.x,self.y=self:proa(self:proximo())
        self.vx,self.vy=0,0
        self:avisar("Lancha pronta   •   siga o sinal","motor",1.5)
    elseif acao=="Atracar" then
        local k=self:proximo()
        self.barcoX,self.barcoY=self:proa(k)
        local q=C.cais[k]
        self.x,self.y=q[1]+(q[1]>350 and 13 or -13),q[2]
        self.vx,self.vy=0,0
        self.modo="pe"
        self:avisar(q[3],"troca",1.5)
    elseif acao=="Sonar" then
        if self.busca>0 then return end
        self.busca=1.55;self.sinal=1.55
        self.bx,self.by=self.x,self.y
        self.tocar("sonar")
        local p=self.naufragio
        self.eco=dist(self.x,self.y,p[1],p[2])
    elseif acao=="Trocar" then self:trocar()
    elseif acao=="Descer" then
        self.modo="mergulho"
        self.barcoX,self.barcoY=self.x,self.y
        self.x,self.y=121,114
        self.ar=A.arDeIara;self.imersao=0
        self.emMaos=false;self.direita=true
        self.vx,self.vy,self.impulso,self.protege=0,0,0,0
        self:avisar("Cuidado com as águas-vivas","bolha")
    elseif acao=="Pegar" then
        self.emMaos=true
        self:avisar("Filme recuperado!   ↑   Suba","perola")
    elseif acao=="Projetar" then
        self.fim=true
        self.tocar("vitoria")
    elseif self.impulso<=0 then
        self.impulso=1.2
        self.tocar(self.modo=="barco" and "motor" or "bolha")
    end
end
function V:subir()
    self.modo="barco"
    self.x,self.y=self.barcoX,self.barcoY
    self.vx,self.vy=0,0;self.impulso=0
    if self.ar<=0 then
        self:avisar("Faltou ar! Tente de novo.","bolha")
    elseif self.emMaos then
        self.prova=true;self:avisar("O Cine espera a gente","perola")
    else self:avisar("De volta à lancha","bolha") end
    self.emMaos=false
end
function V:medusa(k)
    local q=self.vivas[k]
    return q[1]+26*math.cos(self.imersao*1.5+k),q[2]+15*math.sin(self.imersao+k)
end
function V:passar(dt,ux,uy)
    self.tempo=self.tempo+dt
    self.avisoT=math.max(0,self.avisoT-dt)
    self.troca=math.max(0,self.troca-dt)
    self.impulso=math.max(0,self.impulso-dt)
    self.busca=math.max(0,self.busca-dt)
    self.sinal=math.max(0,self.sinal-dt)
    if self.eco and 1-self.busca/1.55>=math.min(1,self.eco/A.alcanceSonar) then
        if self.eco<=A.alcanceSonar then
            self.achou=true;self:avisar("Sinal! Há um casco no recife","perola")
        else self:avisar("Sem sinal. Chegue mais perto.") end
        self.eco=nil
    end
    local barco=self.modo=="barco";local sub=self.modo=="mergulho"
    local v=barco and A.velocidadeLancha*(self.ator=="iara" and .83 or 1) or (sub and A.velocidadeMergulho or A.velocidadeAPe)
    if self.impulso>0 then v=v*(1+.74*math.min(1,self.impulso*2)) end
    local peso=1-math.exp(-dt*(barco and 4.4 or (sub and 5 or 22)))
    self.vx=self.vx+(ux*v-self.vx)*peso
    self.vy=self.vy+(uy*v-self.vy)*peso
    local x,y=self.x+dt*self.vx,self.y+dt*self.vy
    if sub then
        self.imersao=self.imersao+dt
        self.ar=self.ar-dt
        if math.abs(ux)>.03 then self.direita=ux>0 end
        self.x,self.y=limit(x,49,491),limit(y,70,532)
        self.protege=math.max(0,self.protege-dt)
        for i=1,#self.vivas do
            local a,b=self:medusa(i)
            if self.protege==0 and dist(x,y,a,b)<22 then
                self.ar=self.ar-2;self.protege=1.2;self.vx=-self.vx*.85;self.vy=-self.vy*.85
                self:avisar("Água-viva!   −2 s de ar","bolha",1)
            end
        end
        if self.ar<=0 or self.y<=80 then self:subir() end
    else
        local pode=barco and mar or rua
        if pode(x,self.y) then self.x=x else self.vx=0 end
        if pode(self.x,y) then self.y=y else self.vy=0 end
        if barco and (math.abs(ux)+math.abs(uy))>.01 then
            local ang=math.deg(atan2(ux,-uy))
            self.angulo=self.angulo+((ang-self.angulo+180)%360-180)*math.min(1,dt*10)
        end
        if not barco then
            if math.abs(ux)>math.abs(uy) then self.face=ux>0 and 2 or 4
            elseif math.abs(uy)>.01 then self.face=uy>0 and 1 or 3 end
        end
        for i,p in ipairs(self.perolas) do
            if not self.coletadas[i] and dist(self.x,self.y,p[1],p[2])<(barco and 25 or 16) then
                self.coletadas[i]=true;self.bonus=self.bonus+1
                self:avisar("Pérola   "..self.bonus.." / "..#self.perolas,"perola",1.3)
            end
        end
    end
end
return V

