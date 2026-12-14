-- Ensaio com comandos reais em passo fixo. Não altera as regras de jogo.
local M={}
function M.novo(ui,estado,gravar)
  love.window.setVSync(0)
  local f,k,t=0,1,0
  local pressionada
  local function soltar()
    if pressionada then love.keyreleased(pressionada);pressionada=nil end
  end
  local function tocar(n)
    love.keypressed(n);love.keyreleased(n)
  end
  local function pausa(s)
    return function()return t>=s*60 end
  end
  local function tecla(n)
    return function()tocar(n);return true end
  end
  local function ir(d,z)
    return function()
      local j=estado();local x=d=="left" or d=="right"
      local n=x and j.x or j.y
      if (d=="right" or d=="down") and n>=z or (d=="up" or d=="left") and n<=z then soltar();return true end
      if not pressionada then love.keypressed(d);pressionada=d end
    end
  end
  local roteiro={
    pausa(3.2),tecla("return"),pausa(2.4),ir("right",582),pausa(.55),tecla("e"),pausa(1.6),
    ir("down",1423),ir("right",946),ir("up",1212),tecla("space"),ir("up",159),pausa(1),
    ir("right",1045),pausa(.75),tecla("e"),pausa(1.4),tecla("q"),pausa(1.7),tecla("e"),pausa(1.8),
    tecla("e"),pausa(.94),ir("left",1017),ir("down",263),tecla("space"),ir("down",378),
    ir("left",731),ir("down",889),ir("left",450),ir("down",1391),ir("right",540),
    pausa(.7),tecla("e"),pausa(.7),tecla("e"),pausa(3.65),tecla("return"),pausa(1.05),
    tecla("m"),pausa(1.8),tecla("m"),pausa(.6),tecla("q"),pausa(.35),tecla("space"),ir("right",785),pausa(.5),tecla("e"),pausa(.8),
    ir("down",1422),ir("right",958),ir("up",1354),tecla("space"),ir("up",981),pausa(.85),ir("right",1048),
    pausa(.7),tecla("e"),pausa(.5),ir("right",1122),ir("up",865),pausa(2.3)
  }
  local function log(s)
    local j=estado()
    print(string.format("f%d k%d %s %s %d %d %s %s",f,k,s,ui.modo,j and j.x or 0,j and j.y or 0,j and j.etapa or "-",j and j.carro and "auto" or "pe"))
  end
  local function passo()
    if t>640 then log("travou");love.event.quit(1);return 0 end
    if not roteiro[k] then
      log("fim")
      assert(estado().livre,"Missão incompleta")
      print("OK "..math.floor(f/2).." quadros");love.event.quit();return 0
    end
    if roteiro[k]() then log("feito");t=0;k=k+1 else t=t+1 end
    if gravar and f%2==1 then
      love.graphics.captureScreenshot(string.format("frames/f%04d.png",math.floor(f/2)))
    elseif not gravar and f%60==0 then
      love.graphics.captureScreenshot(string.format("ensaio/f%04d.png",math.floor(f/60)))
    end
    f=f+1;return 1/60
  end
  love.filesystem.createDirectory(gravar and "frames" or "ensaio")
  return {passo=function()
    local ok,dt=pcall(passo)
    if not ok then print(dt);love.event.quit(1);return 0 end
    return dt
  end,som=function(id) print("som",f,id) end}
end
return M