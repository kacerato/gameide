-- JSON mínimo (decode/encode) em Lua puro. Compatível com Lua 5.1/LuaJIT e 5.4.
local json = {}

local escapes = { ['"'] = '\\"', ['\\'] = '\\\\', ['\b'] = '\\b', ['\f'] = '\\f', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }

local function isArray(t)
  local n = 0
  for k in pairs(t) do
    if type(k) ~= 'number' or k <= 0 or math.floor(k) ~= k then return false end
    n = n + 1
  end
  for i = 1, n do if t[i] == nil then return false end end
  return true, n
end

local function encodeValue(v, out, indent, depth)
  local tv = type(v)
  if tv == 'nil' then out[#out + 1] = 'null'
  elseif tv == 'boolean' then out[#out + 1] = v and 'true' or 'false'
  elseif tv == 'number' then
    if v ~= v or v == math.huge or v == -math.huge then out[#out + 1] = '0'
    elseif math.floor(v) == v and math.abs(v) < 1e15 then out[#out + 1] = string.format('%d', v)
    else out[#out + 1] = string.format('%.6g', v) end
  elseif tv == 'string' then
    out[#out + 1] = '"' .. v:gsub('[%c"\\]', function(c) return escapes[c] or string.format('\\u%04x', c:byte()) end) .. '"'
  elseif tv == 'table' then
    local arr, n = isArray(v)
    local nl = indent and ('\n' .. string.rep(indent, depth + 1)) or ''
    local close = indent and ('\n' .. string.rep(indent, depth)) or ''
    if arr and (n > 0 or next(v) == nil) then
      if n == 0 then out[#out + 1] = '[]' return end
      out[#out + 1] = '['
      for i = 1, n do
        if i > 1 then out[#out + 1] = ',' end
        out[#out + 1] = nl
        encodeValue(v[i], out, indent, depth + 1)
      end
      out[#out + 1] = close .. ']'
    else
      local keys = {}
      for k in pairs(v) do keys[#keys + 1] = tostring(k) end
      table.sort(keys)
      out[#out + 1] = '{'
      for i, k in ipairs(keys) do
        if i > 1 then out[#out + 1] = ',' end
        out[#out + 1] = nl
        encodeValue(k, out, indent, depth + 1)
        out[#out + 1] = indent and ': ' or ':'
        local val = v[k]
        if val == nil then val = v[tonumber(k)] end
        encodeValue(val, out, indent, depth + 1)
      end
      out[#out + 1] = close .. '}'
    end
  else
    error('json: tipo não suportado: ' .. tv)
  end
end

function json.encode(v, pretty)
  local out = {}
  encodeValue(v, out, pretty and '  ' or nil, 0)
  return table.concat(out)
end

-- decode
local function decodeError(s, i, msg)
  local line = 1
  for _ in s:sub(1, i):gmatch('\n') do line = line + 1 end
  error(string.format('json: %s (linha %d)', msg, line), 0)
end

local function skip(s, i)
  local _, e = s:find('^[ \n\r\t]*', i)
  return e + 1
end

local function utf8char(c)
  if c < 0x80 then return string.char(c)
  elseif c < 0x800 then return string.char(0xC0 + math.floor(c / 0x40), 0x80 + c % 0x40)
  elseif c < 0x10000 then return string.char(0xE0 + math.floor(c / 0x1000), 0x80 + math.floor(c / 0x40) % 0x40, 0x80 + c % 0x40)
  else return string.char(0xF0 + math.floor(c / 0x40000), 0x80 + math.floor(c / 0x1000) % 0x40, 0x80 + math.floor(c / 0x40) % 0x40, 0x80 + c % 0x40) end
end

local parse
local function parseString(s, i)
  local out, j = {}, i + 1
  while true do
    local c = s:sub(j, j)
    if c == '' then decodeError(s, i, 'string sem fim') end
    if c == '"' then return table.concat(out), j + 1 end
    if c == '\\' then
      local e = s:sub(j + 1, j + 1)
      local map = { b = '\b', f = '\f', n = '\n', r = '\r', t = '\t', ['"'] = '"', ['\\'] = '\\', ['/'] = '/' }
      if e == 'u' then
        local code = tonumber(s:sub(j + 2, j + 5), 16)
        if code >= 0xD800 and code <= 0xDBFF and s:sub(j + 6, j + 7) == '\\u' then
          local lo = tonumber(s:sub(j + 8, j + 11), 16)
          code = 0x10000 + (code - 0xD800) * 0x400 + (lo - 0xDC00)
          j = j + 6
        end
        out[#out + 1] = utf8char(code)
        j = j + 6
      else
        out[#out + 1] = map[e] or e
        j = j + 2
      end
    else
      local a, b = s:find('^[^"\\]+', j)
      out[#out + 1] = s:sub(a, b)
      j = b + 1
    end
  end
end

parse = function(s, i)
  i = skip(s, i)
  local c = s:sub(i, i)
  if c == '{' then
    local t = {}
    i = skip(s, i + 1)
    if s:sub(i, i) == '}' then return t, i + 1 end
    while true do
      i = skip(s, i)
      if s:sub(i, i) ~= '"' then decodeError(s, i, 'esperava chave') end
      local k; k, i = parseString(s, i)
      i = skip(s, i)
      if s:sub(i, i) ~= ':' then decodeError(s, i, "esperava ':'") end
      local v; v, i = parse(s, i + 1)
      t[k] = v
      i = skip(s, i)
      local d = s:sub(i, i)
      if d == '}' then return t, i + 1 end
      if d ~= ',' then decodeError(s, i, "esperava ',' ou '}'") end
      i = i + 1
    end
  elseif c == '[' then
    local t, n = {}, 0
    i = skip(s, i + 1)
    if s:sub(i, i) == ']' then return t, i + 1 end
    while true do
      local v; v, i = parse(s, i)
      n = n + 1; t[n] = v
      i = skip(s, i)
      local d = s:sub(i, i)
      if d == ']' then return t, i + 1 end
      if d ~= ',' then decodeError(s, i, "esperava ',' ou ']'") end
      i = i + 1
    end
  elseif c == '"' then return parseString(s, i)
  elseif s:sub(i, i + 3) == 'true' then return true, i + 4
  elseif s:sub(i, i + 4) == 'false' then return false, i + 5
  elseif s:sub(i, i + 3) == 'null' then return nil, i + 4
  else
    local a, b = s:find('^-?%d+%.?%d*[eE]?[-+]?%d*', i)
    if not a then decodeError(s, i, 'valor inválido') end
    return tonumber(s:sub(a, b)), b + 1
  end
end

function json.decode(s)
  local v = parse(s, 1)
  return v
end

return json
