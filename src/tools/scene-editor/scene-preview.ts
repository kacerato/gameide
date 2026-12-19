import type { FileTemplate } from '../../core/types';

type LuaFramework = 'love2d' | 'solar2d';
export const supportsScenePreview = (framework: unknown): framework is LuaFramework =>
  framework === 'love2d' || framework === 'solar2d';

/** Build a temporary preview entry point without editing manifest, project files or exports. */
export function scenePreviewFiles(framework: LuaFramework, generated: FileTemplate[]): Map<string, Uint8Array> {
  const main = generated[0]?.path.replace(/^\/+/, '');
  if (!main || !main.endsWith('.lua')) throw new Error('Módulo Lua da cena não encontrado.');
  const enc = new TextEncoder();
  const out = new Map(generated.map(f => [f.path.replace(/^\/+/, ''), typeof f.content === "string" ? enc.encode(f.content) : f.content]));
  const modulePath = JSON.stringify(main);
  const boot = framework === 'love2d'
    ? `local scene = require(${JSON.stringify(main.slice(0, -4).replace(/\//g, '.'))})
function love.load() scene.load() end
function love.update(dt) scene.update(dt) end
function love.draw() scene.draw() end
`
    : `local composer = require("composer")
composer.gotoScene(${JSON.stringify(main.slice(0, -4).replace(/\//g, '.'))})
`;
  if (main === 'main.lua' || main.slice(0, -4).split('/').some(part => !part || part.includes('.') || /[\x00-\x1f]/.test(part)))
    throw new Error(`O caminho ${modulePath} não pode ser usado como módulo de cena. Mova ou renomeie a cena.`);
  out.set('main.lua', enc.encode(boot));
  return out;
}
