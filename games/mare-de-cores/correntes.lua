-- Regras puras. A trilha arrastada fica separada da confirmação anterior
-- para podermos cancelar um gesto sem apagar o que já estava conectado.
local M = {}
M.__index = M

function M.nova(fase)
    local jogo = setmetatable({
        lado=fase.lado, especie={}, peixe={}, livre={}, guias={},
        rotas={}, historico={}, casas=0
    }, M)
    for i, texto in ipairs(fase.trilhas) do
        local rota = {}
        for xy in texto:gmatch("%d%d") do
            local n=tonumber(xy)
            assert(not jogo.livre[n] and jogo:dentro(n), "Casa inválida em " .. fase.nome)
            if #rota>0 then assert(jogo:vizinha(rota[#rota],n), "Rota interrompida") end
            jogo.livre[n] = true
            jogo.casas = jogo.casas + 1
            rota[#rota+1] = n
        end
        assert(#rota>=2)
        jogo.especie[i] = fase.tipos and fase.tipos[i] or i
        jogo.peixe[rota[1]], jogo.peixe[rota[#rota]] = i, i
        jogo.guias[i] = rota
    end
    return jogo
end

function M:dentro(n)
    local x,y=math.floor(n/10),n%10
    return x>=1 and y>=1 and x<=self.lado and y<=self.lado
end

function M:vizinha(a,b)
    local d=math.abs(a-b)
    return d==10 or d==1
end

function M:contar()
    local pares,total=0,0
    for _,r in pairs(self.rotas) do
        pares = pares+1
        total = total+#r
    end
    return pares, total
end

function M:iniciar(n)
    local i=self.peixe[n]
    if not i then return false end
    self.puxando=i
    self.atual={n}
    self.bloqueio={}
    for j,rota in pairs(self.rotas) do
        if j~=i then
            for _,v in ipairs(rota) do self.bloqueio[v]=true end
        end
    end
    return true
end

function M:passo(n)
    local a=self.atual
    if not a or not self:vizinha(a[#a],n) then return end
    if not self.livre[n] or self.bloqueio[n] then return "choque" end
    if a[#a-1]==n then
        table.remove(a)
        return "voltou"
    end
    if #a>1 and self.peixe[a[#a]] then return end
    if self.peixe[n] and self.peixe[n]~=self.puxando then return "choque" end
    for _,v in ipairs(a) do if n==v then return "choque" end end
    a[#a+1]=n
    return self.peixe[n] and "ligou" or "andou"
end

function M:soltar(cancelar)
    local a,i=self.atual,self.puxando
    self.puxando,self.atual,self.bloqueio=nil,nil,nil
    if not a or cancelar then return end
    if #a==1 and self.rotas[i] then
        self.historico[#self.historico+1]={i=i,antes=self.rotas[i]}
        self.rotas[i]=nil
        return "apagou"
    end
    if #a>1 and self.peixe[a[#a]]==i then
        self.historico[#self.historico+1]={i=i,antes=self.rotas[i]}
        self.rotas[i]=a
        if self:contar()==#self.guias then return "venceu" end
        return "par"
    end
end

function M:desfazer()
    local op=table.remove(self.historico)
    if not op then return false end
    self.rotas[op.i]=op.antes
    return true
end

function M:dica()
    -- Mostra primeiro uma rota que não colida com os pares já ligados.
    local ocupada={}
    for _,r in pairs(self.rotas) do
        for _,n in ipairs(r) do ocupada[n]=true end
    end
    local primeira
    for i,r in ipairs(self.guias) do
        if not self.rotas[i] then
            primeira=primeira or i
            local ok=true
            for _,n in ipairs(r) do if ocupada[n] then ok=false end end
            if ok then return i,false end
        end
    end
    return primeira,true
end
return M
