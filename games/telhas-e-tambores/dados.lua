-- Leitor para as exportações da GameIDE, sem executar os arquivos como código.
local utf8 = require "utf8"
local Dados = {}

function Dados.ler(caminho)
  local s = assert(love.filesystem.read(caminho))
  local i = 1
  local function erro()
    error("JSON inválido em " .. caminho .. " (" .. i .. ")")
  end
  local function pula()
    i = s:find("%S", i) or #s + 1
    return s:sub(i,i)
  end
  local escapes = { n="\n", b="\b", f="\f", t="\t", r="\r", ['"']='"', ['\\']='\\', ['/']='/' }
  local function texto()
    i = i + 1
    local partes = {}
    while true do
      local k = s:find('["\\]', i)
      if not k then erro() end
      partes[#partes+1] = s:sub(i,k-1)
      i = k + 1
      if s:sub(k,k) == '"' then return table.concat(partes) end
      local letra = s:sub(i,i)
      if letra == 'u' then
        partes[#partes+1] = utf8.char(tonumber(s:sub(i+1,i+4),16))
        i = i + 5
      else
        partes[#partes+1] = escapes[letra] or erro()
        i = i + 1
      end
    end
  end
  local function ler()
    local c = pula()
    if c == '"' then return texto() end
    if c == "{" or c == "[" then
      local fim = c == "{" and "}" or "]"
      local t = {}
      i = i + 1
      if pula() ~= fim then
        while true do
          local chave = #t+1
          if c == "{" then
            if pula() ~= '"' then erro() end
            chave = texto()
            if pula() ~= ":" then erro() end
            i = i + 1
          end
          t[chave] = ler()
          local prox = pula()
          if prox == fim then break end
          if prox ~= "," then erro() end
          i = i + 1
        end
      end
      i = i + 1
      return t
    end
    local j = s:find("[%s,%]}]",i) or #s+1
    local token = s:sub(i,j-1)
    i = j
    if token == "true" then return true end
    if token == "false" then return false end
    if token == "null" then return nil end
    return tonumber(token) or erro()
  end
  local valor = ler()
  if pula() ~= "" then erro() end
  return valor
end

function Dados.fase(id)
  local mapa = Dados.ler("maps/" .. id .. ".tilemap.json")
  local ts, tam = mapa.tilesets[1], mapa.tileWidth
  local fase = { nome=mapa.properties.nome, meta=mapa.properties.meta, ceu=mapa.properties.ceu,
                 largura=tam*mapa.width, tamanho=tam, tileset=ts, desenho={}, pisos={}, tambores={}, notas={} }
  for _,camada in ipairs(mapa.layers) do
    if camada.visible and camada.type == "tile" and not camada.collision then
      for n,gid in ipairs(camada.data) do
        if gid > 0 then
          local x = ((n-1)%mapa.width)*tam
          local y = math.floor((n-1)/mapa.width)*tam
          local idx = gid-ts.firstGid
          local prop = ts.tileProperties[tostring(idx)]
          fase.desenho[#fase.desenho+1] = {x=x,y=y,idx=idx}
          if prop and prop.platform then
            fase.pisos[#fase.pisos+1] = {x=x,y=y}
          end
        end
      end
    elseif camada.visible and camada.type == "object" then
      for _,obj in ipairs(camada.objects) do
        local alvo = { x=obj.x+obj.width/2, y=obj.y+obj.height }
        if obj.type == "nota" then
          alvo.y = alvo.y - 12
          fase.notas[#fase.notas+1] = alvo
        elseif obj.type == "inicio" then fase.inicio = alvo
        elseif obj.type == "tambor" then fase.tambores[#fase.tambores+1] = alvo
        elseif obj.type == "palco" then
          fase.palco = alvo
          fase.artista = obj.properties.artista
        end
      end
    end
  end
  assert(fase.inicio and fase.palco, "Faltam início ou palco no mapa " .. id)
  fase.meta = math.min(fase.meta or #fase.notas, #fase.notas)
  return fase
end

return Dados
