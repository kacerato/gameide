-- love . --ensaio percorre as três ruas com os comandos reais e grava as telas.
local M={}
local pulos={{308,612},{116,388,532},{244,500,756,1028}}

function M.criar(j,acao)
  local frame, i, parou, encontro = 0,1,false,false
  local function capturar(nome)
    love.graphics.captureScreenshot(nome..".png")
  end
  print("Capturas: "..love.filesystem.getSaveDirectory())
  local function quadro()
    frame=frame+1
    if frame==2 then capturar("titulo")
    elseif frame==5 then acao("ajuda"); capturar("ajuda")
    elseif frame==8 then
      acao("iniciar")
      capturar("inicio")
    elseif frame==11 then
      love.touchpressed(1,3*300,3*17)
      love.touchreleased(1,3*300,3*17)
      assert(j.modo=="pausa")
      capturar("pausa")
    elseif frame==15 then
      love.touchpressed(2,3*154,3*55)
      love.touchreleased(2,3*154,3*55)
      assert(j.modo=="jogo")
      capturar("toque")
    elseif frame==20 then love.keypressed("right")
    elseif frame>20 and j.modo=="jogo" then
      local p=j.p
      local alvo=pulos[j.fase][i]
      if alvo and p.x>=alvo then
        love.keypressed("space")
        love.keyreleased("space")
        i=i+1
      end
      if frame==85 then capturar("batida") end
      if frame%140==0 then capturar("rua"..j.fase.."-"..frame) end
      assert(p.quedas==0,"Queda na rua "..j.fase.." x="..p.x)
      if p.tempo>16 then error("Rua "..j.fase.." não completada x="..p.x.." n="..p.pontos) end
    elseif frame>20 and j.modo=="encontro" then
      if not encontro then
        print(j.p.mapa.nome.." "..j.p.pontos.."/"..#j.p.mapa.notas)
        capturar("encontro"..j.fase)
        encontro=true
      else
        encontro=false
        i=1
        love.keypressed("return")
        if j.modo=="jogo" then love.keypressed("right") end
      end
    elseif frame>20 and j.modo=="fim" then
      if not parou then capturar("desfile");parou=true
      else print("OK "..j.total.." notas");love.event.quit() end
    end
    return 1/60
  end
  return function()
    local ok,dt=pcall(quadro)
    if not ok then print(dt);love.event.quit(1);return 0 end
    return dt
  end
end

-- Filmagem opcional a 30 quadros/s. Mantém o passo e os controles da partida.
function M.gravar(j)
  local frame, anterior, tempo, i = 0,nil,0,1
  love.filesystem.createDirectory("frames")
  love.window.setVSync(0)
  local function registrar(nome,tom)
    print(string.format("%d %s %.7f",frame,nome,tom or 1))
  end
  local function passo()
    if anterior~=j.modo then
      tempo, anterior, i=0,j.modo,1
      registrar("modo_"..j.modo)
    end
    if j.modo=="inicio" and tempo==114 then love.keypressed("return")
    elseif j.modo=="jogo" then
      if tempo==9 then love.keypressed("right") end
      local alvo=pulos[j.fase][i]
      if alvo and j.p.x>=alvo then
        love.keypressed("space")
        love.keyreleased("space")
        i=i+1
      end
      assert(j.p.quedas==0 and tempo<960,"Erro na rua "..j.fase)
    elseif j.modo=="encontro" then
      assert(j.p.pontos==#j.p.mapa.notas)
      if tempo==0 then love.keyreleased("right") end
      if tempo==76 then love.keypressed("return") end
    elseif j.modo=="fim" and tempo>=188 then
      print("OK "..j.total.." notas")
      love.event.quit()
      return 0
    end
    if frame%2==1 then
      love.graphics.captureScreenshot(string.format("frames/f%04d.png",math.floor(frame/2)))
    end
    frame,tempo=frame+1,tempo+1
    return 1/60
  end
  return function()
    local ok,dt=pcall(passo)
    if not ok then print(dt);love.event.quit(1);return 0 end
    return dt
  end,registrar
end
return M
