-- JSON pequeno (decodifica e codifica). Lua 5.1/LuaJIT e 5.4.
local json = {}

local function skip(s, i)
  local _, e = s:find('^[ \n\r\t]*', i)
  return e + 1
end

local esc = { b = '\b', f = '\f', n = '\n', r = '\r', t = '\t', ['"'] = '"', ['\\'] = '\\', ['/'] = '/' }

local function utf8char(c)
  if c < 0x80 then return string.char(c) end
  if c < 0x800 then return string.char(0xC0 + math.floor(c / 64), 0x80 + c % 64) end
  return string.char(0xE0 + math.floor(c / 4096), 0x80 + math.floor(c / 64) % 64, 0x80 + c % 64)
end

local value

local function str(s, i)
  local out, j = {}, i + 1
  while true do
    local c = s:sub(j, j)
    if c == '' then error('json: string sem fim') end
    if c == '"' then return table.concat(out), j + 1 end
    if c == '\\' then
      local n = s:sub(j + 1, j + 1)
      if n == 'u' then
        out[#out + 1] = utf8char(tonumber(s:sub(j + 2, j + 5), 16))
        j = j + 6
      else
        out[#out + 1] = esc[n] or n
        j = j + 2
      end
    else
      local k = s:find('["\\]', j)
      if not k then error('json: string sem fim') end
      out[#out + 1] = s:sub(j, k - 1)
      j = k
    end
  end
end

function value(s, i)
  i = skip(s, i)
  local c = s:sub(i, i)
  if c == '{' then
    local t = {}
    i = skip(s, i + 1)
    if s:sub(i, i) == '}' then return t, i + 1 end
    while true do
      local k
      k, i = str(s, skip(s, i))
      i = skip(s, i)
      if s:sub(i, i) ~= ':' then error('json: esperado ":" em ' .. i) end
      t[k], i = value(s, i + 1)
      i = skip(s, i)
      local d = s:sub(i, i)
      if d == '}' then return t, i + 1 end
      if d ~= ',' then error('json: esperado "," em ' .. i) end
      i = i + 1
    end
  elseif c == '[' then
    local t, n = {}, 0
    i = skip(s, i + 1)
    if s:sub(i, i) == ']' then return t, i + 1 end
    while true do
      n = n + 1
      t[n], i = value(s, i)
      i = skip(s, i)
      local d = s:sub(i, i)
      if d == ']' then return t, i + 1 end
      if d ~= ',' then error('json: esperado "," em ' .. i) end
      i = i + 1
    end
  elseif c == '"' then
    return str(s, i)
  elseif s:sub(i, i + 3) == 'true' then return true, i + 4
  elseif s:sub(i, i + 4) == 'false' then return false, i + 5
  elseif s:sub(i, i + 3) == 'null' then return nil, i + 4
  else
    local num = s:match('^-?%d+%.?%d*[eE]?[-+]?%d*', i)
    if not num or num == '' then error('json: valor inválido em ' .. i) end
    return tonumber(num), i + #num
  end
end

function json.decode(s)
  local v = value(s, 1)
  return v
end

local function enc(v, out)
  local t = type(v)
  if t == 'table' then
    local n = #v
    if n > 0 or next(v) == nil then
      out[#out + 1] = '['
      for i = 1, n do
        if i > 1 then out[#out + 1] = ',' end
        enc(v[i], out)
      end
      out[#out + 1] = ']'
    else
      out[#out + 1] = '{'
      local keys = {}
      for k in pairs(v) do keys[#keys + 1] = tostring(k) end
      table.sort(keys)
      for i, k in ipairs(keys) do
        if i > 1 then out[#out + 1] = ',' end
        enc(k, out)
        out[#out + 1] = ':'
        enc(v[k], out)
      end
      out[#out + 1] = '}'
    end
  elseif t == 'string' then
    out[#out + 1] = '"' .. v:gsub('[%c"\\]', function(c)
      if c == '"' then return '\\"' elseif c == '\\' then return '\\\\' elseif c == '\n' then return '\\n' end
      return string.format('\\u%04x', c:byte())
    end) .. '"'
  elseif t == 'number' then
    if v == math.floor(v) and math.abs(v) < 1e15 then out[#out + 1] = string.format('%d', v)
    else out[#out + 1] = string.format('%.4f', v) end
  elseif t == 'boolean' then out[#out + 1] = tostring(v)
  else out[#out + 1] = 'null' end
end

function json.encode(v)
  local out = {}
  enc(v, out)
  return table.concat(out)
end

return json
