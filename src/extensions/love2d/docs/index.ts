import type { ApiDoc } from '../../../core/types';
import { parseDocs } from './parse';

/** LÖVE 11.5 API reference (pt-BR), loaded lazily by the extension's `docs` */
export async function loadDocs(): Promise<ApiDoc[]> {
  const parts = await Promise.all([
    import('./core'), import('./graphics'), import('./graphics-types'), import('./input-audio'), import('./physics'), import('./misc'),
  ]);
  const docs = parts.flatMap((m) => parseDocs(m.default));
  // examples for the most used entries
  const ex: Record<string, string> = {
    'love.graphics.draw': 'local img = love.graphics.newImage("heroi.png")\nfunction love.draw()\n  love.graphics.draw(img, 100, 100, 0, 2, 2, img:getWidth() / 2, img:getHeight() / 2)\nend',
    'love.graphics.rectangle': 'love.graphics.rectangle("fill", 10, 10, 100, 50, 8)\nlove.graphics.rectangle("line", 10, 70, 100, 50)',
    'love.graphics.print': 'love.graphics.print("Pontos: " .. score, 10, 10)\nlove.graphics.print({ {1, 0, 0}, "vermelho ", {0, 1, 0}, "verde" }, 10, 30)',
    'love.graphics.printf': 'love.graphics.printf("Fim de jogo", 0, 200, love.graphics.getWidth(), "center")',
    'love.graphics.newQuad': 'local sheet = love.graphics.newImage("sheet.png")\nlocal quad = love.graphics.newQuad(32, 0, 32, 32, sheet:getDimensions())\nlove.graphics.draw(sheet, quad, x, y)',
    'love.graphics.push': 'love.graphics.push()\nlove.graphics.translate(-camera.x, -camera.y)\n-- desenhe o mundo\nlove.graphics.pop()\n-- desenhe a interface',
    'love.graphics.setCanvas': 'local canvas = love.graphics.newCanvas(320, 180)\nlove.graphics.setCanvas(canvas)\nlove.graphics.clear()\n-- desenhe em baixa resolução\nlove.graphics.setCanvas()\nlove.graphics.draw(canvas, 0, 0, 0, 4, 4)',
    'love.graphics.newShader': 'local s = love.graphics.newShader[[\n  vec4 effect(vec4 color, Image tex, vec2 uv, vec2 sc) {\n    vec4 c = Texel(tex, uv) * color;\n    float g = dot(c.rgb, vec3(0.299, 0.587, 0.114));\n    return vec4(g, g, g, c.a);\n  }\n]]\nlove.graphics.setShader(s)',
    'love.graphics.stencil': 'love.graphics.stencil(function() love.graphics.circle("fill", 200, 200, 100) end, "replace", 1)\nlove.graphics.setStencilTest("greater", 0)\nlove.graphics.draw(img)\nlove.graphics.setStencilTest()',
    'love.keyboard.isDown': 'if love.keyboard.isDown("left", "a") then x = x - speed * dt end',
    'love.update': 'function love.update(dt)\n  player.x = player.x + player.vx * dt\nend',
    'love.touchpressed': 'function love.touchpressed(id, x, y)\n  touches[id] = { x = x, y = y }\nend',
    'love.physics.newWorld': 'love.physics.setMeter(64)\nworld = love.physics.newWorld(0, 9.81 * 64, true)\nfunction love.update(dt) world:update(dt) end',
    'love.physics.newBody': 'local body = love.physics.newBody(world, 400, 100, "dynamic")\nlocal shape = love.physics.newRectangleShape(32, 32)\nlocal fixture = love.physics.newFixture(body, shape, 1)',
    'World:setCallbacks': 'world:setCallbacks(function(a, b, contact)\n  print(a:getUserData(), "tocou", b:getUserData())\nend)',
    'love.audio.newSource': 'local pulo = love.audio.newSource("pulo.wav", "static")\nlocal musica = love.audio.newSource("tema.ogg", "stream")\nmusica:setLooping(true)\nmusica:play()',
    'love.filesystem.write': 'love.filesystem.write("save.txt", tostring(highscore))\nlocal s = love.filesystem.read("save.txt")',
    'love.math.random': 'local dado = love.math.random(1, 6)',
    'love.math.noise': 'local altura = love.math.noise(x * 0.05, y * 0.05) * 100',
    'ParticleSystem:setColors': 'ps:setColors(1, 1, 0, 1, 1, 0, 0, 0) -- amarelo -> vermelho transparente',
    'love.conf': 'function love.conf(t)\n  t.window.title = "Meu Jogo"\n  t.window.width = 800\n  t.window.height = 600\nend',
  };
  for (const d of docs) if (ex[d.name]) d.example = ex[d.name];
  return docs;
}
