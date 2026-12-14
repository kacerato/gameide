-- Costa Brava • teste do sonar
display.setStatusBar(display.HiddenStatusBar)
local function foto(nome,w,h,x,y)
  local img = display.newImageRect(
    "assets/"..nome..".png",w,h)
  img.x, img.y = x, y
  return img
end

local porto = foto("porto",1840,2592,
  270 + (460-323)*2, 480 + (648-762)*2)
local barco = foto("lancha",80,128,266,401)

local eco = display.newCircle(0,0,264)
eco:setFillColor(0.1,1,0.8,0.12)
eco:setStrokeColor(0.55,1,0.92)
eco.strokeWidth = 6
eco.isVisible = false

-- Toque para medir a distância.
local function sonar(e)
  transition.cancel(eco)
  eco.x, eco.y = e.x, e.y
  eco.xScale, eco.yScale = 0.06, 0.06
  eco.alpha = 1
  eco.isVisible = true
  transition.to(eco, {
    time=1150, xScale=1,
    yScale=1, alpha=0
  })
  return true
end

porto:addEventListener("tap",sonar)
barco:addEventListener("tap",sonar)