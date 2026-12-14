local Correntes=require("correntes")
local fases=require("fases")

local function ligar(j,i)
    local rota=j.guias[i]
    assert(j:iniciar(rota[1]))
    for k=2,#rota do
        assert(j:passo(rota[k])==(k==#rota and "ligou" or "andou"))
    end
    return j:soltar()
end

local pares=0
for _,f in ipairs(fases) do
    local j=Correntes.nova(f)
    local especies={}
    for i=1,#j.guias do
        local especie=j.especie[i]
        assert(especie<=6 and not especies[especie])
        especies[especie]=true
        local id,choque=j:dica()
        assert(id==i and not choque)
        assert(ligar(j,i)==(i==#j.guias and "venceu" or "par"))
        pares=pares+1
    end
    local n,total=j:contar()
    assert(n==#f.trilhas and total==j.casas)
    for i=#j.guias,1,-1 do assert(j:desfazer() and j:contar()==i-1) end
    assert(not j:desfazer())
end

local j=Correntes.nova(fases[1])
assert(ligar(j,1)=="par")
assert(j:iniciar(11) and j:passo(21)=="andou" and j:passo(11)=="voltou")
assert(not j:soltar(true) and j:contar()==1)
assert(j:iniciar(12) and j:passo(11)=="choque" and j:passo(13)=="choque")
assert(j:passo(22)=="andou" and j:passo(21)=="choque")
assert(not j:soltar() and j:contar()==1)
assert(j:iniciar(32) and j:soltar()=="apagou")
assert(j:contar()==0 and j:desfazer() and j:contar()==1)
assert(j:iniciar(44) and j:passo(43)=="andou" and j:passo(42)=="andou" and j:passo(41)=="ligou")
assert(j:soltar()=="par")
local relatorio=("%s · %d recifes · %d pares · 100%% das casas livres · regressões OK"):format(_VERSION,#fases,pares)
if not ... then print(relatorio) end
return relatorio
