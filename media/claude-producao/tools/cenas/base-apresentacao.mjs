// Prepara (sem gravar) o perfil "ap-base": projetos limpos para as cenas da apresentação.
import { start, WORK } from '../cap.mjs';
import path from 'node:path';
const s = await start('ap-base-setup', { profile: 'ap-base-tmp', snapshot: 'ap-base' });
await s.goto(); await s.wait(1500);
await (await s.b('Pular')).click(); await s.wait(600);
async function novo(fwText, tplText, nome) {
  await (await s.b('Novo projeto')).click(); await s.wait(500);
  await (await s.b(fwText)).click(); await s.wait(500);
  await (await s.b(tplText)).click(); await s.wait(500);
  const inp = await s.onScreen(s.p.locator('input')); await inp.fill(nome);
  await (await s.b('Criar')).click(); await s.p.getByText('Executar').first().waitFor(); await s.wait(1500);
  await s.p.evaluate(() => window.gameide.showProjects()); await s.wait(1000);
}
await novo('Jogos 2D em Lua', 'Gravidade, pulo', 'Plataforma');
await novo('Jogos 2D em Lua', 'Canvas + pixel shader', 'Shader');
await novo('Cenas, eventos e física', 'Física', 'Física');
await novo('Jogos em C#', 'Plataforma', 'Plataforma C#');
for (const g of ['vale-do-orvalho', 'ecos-de-sumire', 'coroa-de-ferrugem']) {
  await s.p.locator('input[type=file]').first().setInputFiles(path.join(WORK, 'zips', g + '.zip'));
  await s.wait(6000);
  await s.p.evaluate(() => window.gameide.showProjects()).catch(() => {}); await s.wait(1500);
}
await s.shot('home');
console.log(await s.p.evaluate(() => document.body.innerText.slice(0, 600)));
await s.rec(); await s.wait(300);
await s.stop();
