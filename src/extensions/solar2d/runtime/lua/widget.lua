-- [solar2d widget] subconjunto: newButton, newSwitch, newSlider, newProgressView, newScrollView
local S = __solar
local N = S.N
local widget = {}

local function color(t, key, def)
  local c = t and t[key]
  if type(c) == "table" and type(c.default) == "table" then return c.default, c.over or c.default end
  if type(c) == "table" and type(c[1]) == "table" then return c[1], c[2] or c[1] end
  if type(c) == "table" then return c, c end
  return def, def
end

function widget.setTheme() end

function widget.newButton(opt)
  opt = opt or {}
  local g = display.newGroup()
  local w, h = opt.width or 120, opt.height or 40
  local bg, over
  if opt.defaultFile then
    bg = display.newImageRect(g, opt.defaultFile, w, h)
    if opt.overFile then over = display.newImageRect(g, opt.overFile, w, h); if over then over.isVisible = false end end
  end
  if not bg then
    local shape = opt.shape or (opt.label and "roundedRect") or "rect"
    if shape == "circle" then bg = display.newCircle(g, 0, 0, opt.radius or w / 2)
    elseif shape == "roundedRect" then bg = display.newRoundedRect(g, 0, 0, w, h, opt.cornerRadius or 8)
    else bg = display.newRect(g, 0, 0, w, h) end
    local def, ov = color(opt, "fillColor", { 0.2, 0.5, 0.9, 1 })
    bg:setFillColor(table.unpack(def))
    bg._def, bg._over = def, ov
    if opt.strokeWidth then
      bg.strokeWidth = opt.strokeWidth
      local sdef = color(opt, "strokeColor", { 1, 1, 1, 1 })
      bg:setStrokeColor(table.unpack(sdef))
    end
  end
  local lblDef, lblOver = color(opt, "labelColor", { 1, 1, 1, 1 })
  local label = display.newText({ parent = g, text = opt.label or "", x = opt.labelXOffset or 0, y = opt.labelYOffset or 0,
    font = opt.font or native.systemFontBold, fontSize = opt.fontSize or 16, align = "center" })
  label:setFillColor(table.unpack(lblDef))
  g.x, g.y = opt.x or opt.left and (opt.left + w / 2) or 0, opt.y or opt.top and (opt.top + h / 2) or 0
  rawset(g, "_label", label)
  rawset(g, "id", opt.id)
  local enabled = opt.isEnabled ~= false
  local function setPressed(on)
    if over then over.isVisible = on; bg.isVisible = not on
    elseif bg._def then bg:setFillColor(table.unpack(on and bg._over or bg._def)) end
    label:setFillColor(table.unpack(on and lblOver or lblDef))
  end
  local function inside(e)
    local b = bg.contentBounds
    return e.x >= b.xMin and e.x <= b.xMax and e.y >= b.yMin and e.y <= b.yMax
  end
  bg:addEventListener("touch", function(e)
    if not enabled then return true end
    e.target = g
    if e.phase == "began" then
      display.getCurrentStage():setFocus(bg, e.id)
      rawset(g, "_focus", true)
      setPressed(true)
      if opt.onPress then opt.onPress(e) end
    elseif rawget(g, "_focus") then
      if e.phase == "moved" then setPressed(inside(e))
      elseif e.phase == "ended" or e.phase == "cancelled" then
        display.getCurrentStage():setFocus(nil, e.id)
        rawset(g, "_focus", false)
        setPressed(false)
        if e.phase == "ended" and inside(e) and opt.onRelease then opt.onRelease(e) end
      end
    end
    if opt.onEvent then opt.onEvent(e) end
    return true
  end)
  rawset(g, "setLabel", function(self, t) label.text = t end)
  rawset(g, "getLabel", function(self) return label.text end)
  rawset(g, "setEnabled", function(self, v) enabled = v and true or false end)
  rawset(g, "setFillColor", function(self, ...) if bg._def then bg:setFillColor(...) end end)
  return g
end

function widget.newSwitch(opt)
  opt = opt or {}
  local g = display.newGroup()
  local style = opt.style or "onOff"
  local on = opt.initialSwitchState and true or false
  local w = style == "onOff" and 60 or 28
  local box = display.newRoundedRect(g, 0, 0, w, 28, style == "radio" and 14 or 6)
  local knob = style == "onOff" and display.newCircle(g, 0, 0, 12) or display.newRoundedRect(g, 0, 0, 16, 16, style == "radio" and 8 or 3)
  local function refresh()
    box:setFillColor(on and 0.2 or 0.35, on and 0.7 or 0.35, on and 0.3 or 0.35)
    if style == "onOff" then knob.x = on and 15 or -15 else knob.isVisible = on end
  end
  refresh()
  g.x, g.y = opt.x or opt.left or 0, opt.y or opt.top or 0
  rawset(g, "id", opt.id)
  rawset(g, "isOn", on)
  rawset(g, "setState", function(self, o) on = o.isOn and true or false; rawset(g, "isOn", on); refresh() end)
  box:addEventListener("tap", function(e)
    on = not on
    rawset(g, "isOn", on)
    refresh()
    if opt.onRelease then opt.onRelease({ target = g, name = "tap" }) end
    if opt.onPress then opt.onPress({ target = g, name = "tap" }) end
    return true
  end)
  return g
end

function widget.newSlider(opt)
  opt = opt or {}
  local g = display.newGroup()
  local w = opt.width or 200
  local value = opt.value or 50
  local track = display.newRoundedRect(g, 0, 0, w, 6, 3)
  track:setFillColor(0.4)
  local fill = display.newRoundedRect(g, -w / 2, 0, 0, 6, 3)
  fill.anchorX = 0
  fill:setFillColor(0.2, 0.5, 0.9)
  local knob = display.newCircle(g, 0, 0, 12)
  local function refresh() knob.x = -w / 2 + w * value / 100; fill.width = w * value / 100 end
  refresh()
  g.x, g.y = opt.x or opt.left or 0, opt.y or opt.top or 0
  rawset(g, "id", opt.id)
  rawset(g, "value", value)
  rawset(g, "setValue", function(self, v) value = math.max(0, math.min(100, v)); rawset(g, "value", value); refresh() end)
  local hit = display.newRect(g, 0, 0, w + 24, 32)
  hit.isVisible = false
  hit.isHitTestable = true
  hit:addEventListener("touch", function(e)
    if e.phase == "began" then display.getCurrentStage():setFocus(hit, e.id) end
    local lx = g:contentToLocal(e.x, e.y)
    value = math.floor(math.max(0, math.min(100, (lx + w / 2) / w * 100)) + 0.5)
    rawset(g, "value", value)
    refresh()
    if e.phase == "ended" or e.phase == "cancelled" then display.getCurrentStage():setFocus(nil, e.id) end
    if opt.listener then opt.listener({ name = "sliderEvent", phase = e.phase, value = value, target = g }) end
    return true
  end)
  return g
end

function widget.newProgressView(opt)
  opt = opt or {}
  local g = display.newGroup()
  local w = opt.width or 200
  local track = display.newRoundedRect(g, 0, 0, w, 8, 4)
  track:setFillColor(0.3)
  local bar = display.newRoundedRect(g, -w / 2, 0, 0, 8, 4)
  bar.anchorX = 0
  bar:setFillColor(0.2, 0.6, 1)
  g.x, g.y = opt.x or ((opt.left or 0) + w / 2), opt.y or (opt.top or 0)
  local progress = 0
  rawset(g, "setProgress", function(self, v) progress = math.max(0, math.min(1, v)); bar.width = w * progress end)
  rawset(g, "getProgress", function(self) return progress end)
  return g
end

function widget.newScrollView(opt)
  opt = opt or {}
  local w, h = opt.width or display.contentWidth, opt.height or display.contentHeight
  local c = display.newContainer(w, h)
  c.x, c.y = opt.x or ((opt.left or 0) + w / 2), opt.y or ((opt.top or 0) + h / 2)
  local bg = display.newRect(c, 0, 0, w, h)
  local bc = opt.backgroundColor or { 1, 1, 1, 1 }
  bg:setFillColor(table.unpack(bc))
  if opt.hideBackground then bg.isVisible = false; bg.isHitTestable = true end
  local content = display.newGroup()
  c:insert(content)
  content.x, content.y = -w / 2, -h / 2
  local lockH, lockV = opt.horizontalScrollDisabled, opt.verticalScrollDisabled
  local sx, sy, cx, cy
  bg:addEventListener("touch", function(e)
    if e.phase == "began" then
      display.getCurrentStage():setFocus(bg, e.id)
      sx, sy, cx, cy = e.x, e.y, content.x, content.y
    elseif sx and e.phase == "moved" then
      if not lockH then content.x = cx + e.x - sx end
      if not lockV then
        local ch = math.max(content.contentHeight, h)
        content.y = math.min(-h / 2, math.max(-h / 2 - (ch - h), cy + e.y - sy))
      end
    elseif e.phase == "ended" or e.phase == "cancelled" then
      display.getCurrentStage():setFocus(nil, e.id)
      sx = nil
    end
    if opt.listener then opt.listener(e) end
    return true
  end)
  rawset(c, "insert", function(self, a, b) if type(a) == "number" then content:insert(a, b) else content:insert(a) end end)
  rawset(c, "scrollTo", function(self, where) if where == "top" then content.y = -h / 2 end end)
  rawset(c, "scrollToPosition", function(self, o) if o.x then content.x = -w / 2 + o.x end if o.y then content.y = -h / 2 + o.y end end)
  rawset(c, "getContentPosition", function() return content.x + w / 2, content.y + h / 2 end)
  rawset(c, "getView", function() return content end)
  rawset(c, "setIsLocked", function(self, v, dir) if dir == "horizontal" then lockH = v elseif dir == "vertical" then lockV = v else lockH, lockV = v, v end end)
  return c
end

local function unsupported(name)
  return function(opt)
    S.warnOnce("widget." .. name, "widget." .. name .. " não é suportado no preview web (retornando grupo vazio).")
    local g = display.newGroup()
    if opt then g.x, g.y = opt.x or opt.left or 0, opt.y or opt.top or 0 end
    return g
  end
end
widget.newTableView = unsupported("newTableView")
widget.newPickerWheel = unsupported("newPickerWheel")
widget.newSegmentedControl = unsupported("newSegmentedControl")
widget.newStepper = unsupported("newStepper")
widget.newTabBar = unsupported("newTabBar")
widget.newSpinner = unsupported("newSpinner")

package.preload["widget"] = function() return widget end
