-- Regras da luz. Direções: 0 leste, 1 sul, 2 oeste, 3 norte.
-- Cores como máscara RGB: vermelho 1, verde 2, azul 4 (branco 7).
local L = {}

L.DX = { [0] = 1, 0, -1, 0 }
L.DY = { [0] = 0, 1, 0, -1 }
L.CORES = { w = 7, r = 1, g = 2, b = 4, y = 3, m = 5, c = 6 }
L.NOME_COR = { [1] = 'vermelho', [2] = 'verde', [3] = 'amarelo', [4] = 'azul', [5] = 'magenta', [6] = 'ciano', [7] = 'branco' }
L.RGB = {
  [1] = { 1.0, 0.36, 0.33 }, [2] = { 0.40, 1.0, 0.52 }, [3] = { 1.0, 0.88, 0.36 }, [4] = { 0.38, 0.62, 1.0 },
  [5] = { 1.0, 0.42, 0.88 }, [6] = { 0.42, 1.0, 0.94 }, [7] = { 1.0, 0.95, 0.80 },
}

-- operações de bits em 3 bits (LuaJIT e Lua 5.4 sem depender da biblioteca bit)
local BAND, BOR = {}, {}
for a = 0, 7 do
  BAND[a], BOR[a] = {}, {}
  for b = 0, 7 do
    local r1, r2 = 0, 0
    for _, v in ipairs({ 1, 2, 4 }) do
      local ia, ib = math.floor(a / v) % 2 == 1, math.floor(b / v) % 2 == 1
      if ia and ib then r1 = r1 + v end
      if ia or ib then r2 = r2 + v end
    end
    BAND[a][b], BOR[a][b] = r1, r2
  end
end
function L.band(a, b) return BAND[a][b] end
function L.bor(a, b) return BOR[a][b] end
function L.tem(mask, bitv) return BAND[mask][bitv] ~= 0 end

-- espelho "/" (o=0) e "\" (o=1)
function L.reflete(d, o)
  if o == 0 then return 3 - d end
  if d == 0 then return 1 elseif d == 1 then return 0 elseif d == 2 then return 3 else return 2 end
end

--- a peça existe na maré atual? (mare = 'baixa' | 'alta' | nil)
function L.ativa(p, mare)
  if not p.mare then return true end
  return (p.mare == 'alta') == (mare == 1)
end

--- o terreno bloqueia a luz nesta maré? (recife bloqueia só na maré baixa)
function L.bloqueia(nivel, x, y, mare)
  local t = nivel.ter[(y - 1) * nivel.w + x]
  if t == 'rocha' then return true end
  if t == 'recife' then return mare == 0 end
  return false
end

--- traça todos os feixes. estado = { pos = {{x,y,o}...}, mare = 0|1 }
-- devolve { segs = {{x1,y1,x2,y2,cor,d0}}, cor = {[i]=máscara recebida}, dist = {[i]=distância}, acesos = n, total = n, vitoria = bool }
function L.tracar(nivel, estado, sem_segmentos)
  local w, h = nivel.w, nivel.h
  local pecas, pos, mare = nivel.pecas, estado.pos, estado.mare
  local ocup = {}
  for i, p in ipairs(pecas) do
    if L.ativa(p, mare) then
      local q = pos[i]
      ocup[(q[2] - 1) * w + q[1]] = i
    end
  end
  local segs = not sem_segmentos and {} or nil
  local recebido, dist = {}, {}
  local visto = {}
  local pilha = {}
  for i, p in ipairs(pecas) do
    if p.tipo == 'farol' and L.ativa(p, mare) then
      local q = pos[i]
      pilha[#pilha + 1] = { q[1], q[2], q[3], p.cor, 0 }
    end
  end
  local passos = 0
  while #pilha > 0 do
    local f = table.remove(pilha)
    local x, y, d, cor, d0 = f[1], f[2], f[3], f[4], f[5]
    local sx, sy = x, y
    local len = 0
    local fim_frac = 0 -- quanto o feixe entra na última célula (0 = para na borda dela, 0.5 = centro)
    while true do
      passos = passos + 1
      if passos > 4000 then break end
      local nx, ny = x + L.DX[d], y + L.DY[d]
      if nx < 1 or ny < 1 or nx > w or ny > h then x, y, fim_frac = nx, ny, -0.5 break end
      if L.bloqueia(nivel, nx, ny, mare) then x, y, fim_frac = nx, ny, -0.3 break end
      x, y = nx, ny
      len = len + 1
      local k = (y - 1) * w + x
      local chave = k * 64 + d * 8 + cor
      if visto[chave] then fim_frac = 0 break end
      visto[chave] = true
      local pi = ocup[k]
      if pi then
        local p = pecas[pi]
        local t = p.tipo
        local o = pos[pi][3]
        if t == 'espelho' then
          pilha[#pilha + 1] = { x, y, L.reflete(d, o), cor, d0 + len }
          fim_frac = 0
          break
        elseif t == 'divisor' then
          pilha[#pilha + 1] = { x, y, L.reflete(d, o), cor, d0 + len }
          pilha[#pilha + 1] = { x, y, d, cor, d0 + len }
          fim_frac = 0
          break
        elseif t == 'prisma' then
          if L.tem(cor, 1) then pilha[#pilha + 1] = { x, y, (d + 3) % 4, 1, d0 + len } end
          if L.tem(cor, 2) then pilha[#pilha + 1] = { x, y, d, 2, d0 + len } end
          if L.tem(cor, 4) then pilha[#pilha + 1] = { x, y, (d + 1) % 4, 4, d0 + len } end
          fim_frac = 0
          break
        elseif t == 'filtro' then
          local c2 = BAND[cor][p.cor]
          if c2 ~= 0 and c2 ~= cor then
            pilha[#pilha + 1] = { x, y, d, c2, d0 + len }
            fim_frac = 0
            break
          elseif c2 == 0 then
            fim_frac = -0.15
            break
          end
          -- mesma cor: segue reto sem quebrar o segmento
        else
          -- lanterna, cristal, farol, sino: absorvem
          if t == 'lanterna' or t == 'cristal' then
            recebido[pi] = BOR[recebido[pi] or 0][cor]
            local dd = d0 + len - 0.3
            if not dist[pi] or dd < dist[pi] then dist[pi] = dd end
          end
          fim_frac = -0.3
          break
        end
      end
    end
    if segs then
      -- do centro da célula inicial até o ponto final
      local ex = x + L.DX[d] * fim_frac
      local ey = y + L.DY[d] * fim_frac
      if fim_frac < 0 then ex, ey = x + L.DX[d] * fim_frac, y + L.DY[d] * fim_frac end
      segs[#segs + 1] = { sx, sy, ex, ey, cor, d0 }
    end
  end
  local acesos, total = 0, 0
  local aceso = {}
  for i, p in ipairs(pecas) do
    if p.tipo == 'lanterna' or p.tipo == 'cristal' then
      total = total + 1
      local r = recebido[i] or 0
      local ok
      if not L.ativa(p, mare) then ok = false
      elseif p.tipo == 'lanterna' then ok = r ~= 0
      else ok = r == p.cor end
      aceso[i] = ok
      if ok then acesos = acesos + 1 end
    end
  end
  return { segs = segs, cor = recebido, dist = dist, aceso = aceso, acesos = acesos, total = total, vitoria = total > 0 and acesos == total }
end

return L
