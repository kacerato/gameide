-- Barramento de eventos simples (desacopla sistemas e UI).
local E = { handlers = {} }

function E.on(name, fn)
  E.handlers[name] = E.handlers[name] or {}
  table.insert(E.handlers[name], fn)
  return function()
    for i, f in ipairs(E.handlers[name] or {}) do if f == fn then table.remove(E.handlers[name], i) break end end
  end
end

function E.emit(name, ...)
  for _, fn in ipairs(E.handlers[name] or {}) do fn(...) end
end

function E.clear() E.handlers = {} end

return E
