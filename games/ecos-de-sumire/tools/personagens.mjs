// Personagens procedurais (chibi 16×16): a mensageira, NPCs e inimigos humanoides.
import { Pixels } from './px.mjs';

export const INK = 0x3f2631;

/**
 * Monta um personagem chibi.
 * dir: 'sul' | 'norte' | 'leste' (oeste = espelho de leste)
 * pose: { bob, legA, legB, lean, crouch, arm, weapon, roll, fallen, hurt }
 * look: { hair, hair2, skin, coat, coat2, scarf, pants, style, hat, beard, small, robe }
 */
export function chibi(dir, pose, look) {
  const p = new Pixels(16, 16);
  const L = { skin: 0xf2c9a0, skin2: 0xd9a07a, pants: 0x4b4e6d, scarf: null, style: 'curto', ...look };
  const bob = (pose.bob ?? 0) + (pose.crouch ?? 0) + (L.small ? 1 : 0);
  const lean = pose.lean ?? 0;
  const dx = dir === 'leste' ? lean : 0, dy = dir === 'sul' ? lean : dir === 'norte' ? -lean : 0;

  if (pose.fallen) {
    // deitada: corpo na horizontal
    p.ellipse(8, 12, 6, 2, L.coat);
    p.rect(3, 12, 10, 1, L.coat2);
    p.disc(3, 10, 3, L.hair);
    p.set(4, 11, L.skin);
    p.outline(INK);
    return p;
  }
  if (pose.roll) {
    // bola rolando: casaco + cabelo girando
    const r = pose.roll;
    p.disc(8, 10, 5, L.coat);
    const ang = [[0, -1], [1, 0], [0, 1], [-1, 0]][r % 4];
    p.disc(8 + ang[0] * 2, 10 + ang[1] * 2, 3, L.hair);
    if (L.scarf != null) p.line(8 - ang[1] * 4, 10 + ang[0] * 4, 8 + ang[1] * 4, 10 - ang[0] * 4, L.scarf);
    p.outline(INK);
    return p;
  }

  // pernas
  const legY = 12 + Math.min(bob, 1);
  const la = pose.legA ?? 0, lb = pose.legB ?? 0;
  if (L.robe) {
    p.rect(4 + dx, 9 + bob + dy, 8, 6 - bob, L.coat);
    p.rect(4 + dx, 14, 8, 1, L.coat2);
  } else if (dir === 'leste') {
    p.rect(6 + la + dx, legY, 2, 3 - Math.max(0, bob - 1), L.pants);
    p.rect(9 + lb + dx, legY, 2, 3 - Math.max(0, bob - 1), L.pants2 ?? L.pants);
  } else {
    p.rect(5 + dx, legY - la, 2, 3 - Math.max(0, bob - 1) + la, L.pants);
    p.rect(9 + dx, legY - lb, 2, 3 - Math.max(0, bob - 1) + lb, L.pants);
  }
  // corpo
  const by = 8 + bob + dy;
  if (!L.robe) {
    p.rect(4 + dx, by, 8, 5, L.coat);
    p.rect(4 + dx, by + 4, 8, 1, L.coat2);
  } else p.rect(4 + dx, by, 8, 3, L.coat);
  if (L.belt) p.rect(4 + dx, by + 3, 8, 1, L.belt);
  if (L.scarf != null) {
    p.rect(4 + dx, by, 8, 1, L.scarf);
    if (dir === 'norte') p.rect(9 + dx, by + 1, 2, 3, L.scarf);
    else if (dir === 'leste') p.rect(3 + dx, by + 1, 2, 2, L.scarf);
  }
  if (L.bag && dir !== 'norte') { p.line(4 + dx, by, 10 + dx, by + 4, L.bag); p.rect(10 + dx, by + 3, 2, 2, L.bag); }
  if (L.bag && dir === 'norte') p.rect(5 + dx, by + 1, 6, 3, L.bag);
  // braço / arma
  const armC = L.coat2;
  if (pose.arm === 'frente') {
    if (dir === 'leste') { p.rect(11 + dx, by + 1, 3, 2, armC); p.set(14 + dx, by + 1, L.skin); }
    else if (dir === 'sul') { p.rect(10 + dx, by + 2, 2, 3, armC); p.set(10 + dx, by + 5, L.skin); }
    else p.rect(11 + dx, by - 1, 2, 3, armC);
  } else if (pose.arm === 'tras') {
    if (dir === 'leste') p.rect(2 + dx, by, 3, 2, armC);
    else p.rect(2 + dx, by + 1, 2, 2, armC);
  } else {
    if (dir !== 'leste') { p.rect(3 + dx, by + 1, 1, 3, armC); p.rect(12 + dx, by + 1, 1, 3, armC); }
    else p.rect(8 + dx, by + 1, 2, 3, armC);
  }
  // cabeça
  const hy = 4 + bob + dy, hx = 8 + dx;
  p.ellipse(hx, hy + 1, 4, 4, L.hair);
  if (dir === 'sul') {
    p.rect(hx - 3, hy + 1, 7, 3, L.skin);
    p.rect(hx - 3, hy + 4, 7, 1, L.skin2);
    p.rect(hx - 4, hy - 2, 9, 3, L.hair);
    p.set(hx - 2, hy + 2, pose.hurt ? 0xffffff : INK); p.set(hx + 2, hy + 2, pose.hurt ? 0xffffff : INK);
    if (L.blush) { p.set(hx - 3, hy + 3, L.blush); p.set(hx + 3, hy + 3, L.blush); }
  } else if (dir === 'leste') {
    p.rect(hx, hy + 1, 4, 3, L.skin);
    p.rect(hx, hy + 4, 4, 1, L.skin2);
    p.rect(hx - 4, hy - 2, 8, 3, L.hair);
    p.set(hx + 2, hy + 2, pose.hurt ? 0xffffff : INK);
  } else {
    p.set(hx - 1, hy - 2, L.hair2 ?? L.hair);
  }
  if (L.hair2) { p.set(hx - 2, hy - 2, L.hair2); p.set(hx - 1, hy - 3, L.hair2); }
  // estilos de cabelo
  if (L.style === 'longo') {
    if (dir === 'norte') p.rect(hx - 4, hy + 2, 9, 5, L.hair);
    else if (dir === 'sul') { p.rect(hx - 5, hy + 1, 2, 5, L.hair); p.rect(hx + 4, hy + 1, 2, 5, L.hair); }
    else p.rect(hx - 5, hy + 1, 3, 6, L.hair);
  } else if (L.style === 'coque') {
    p.disc(hx, hy - 4, 2, L.hair);
  } else if (L.style === 'rabo') {
    if (dir === 'leste') p.rect(hx - 6, hy + 1, 2, 4, L.hair);
    else if (dir === 'norte') p.rect(hx - 1, hy + 4, 3, 4, L.hair);
    else p.rect(hx + 4, hy, 2, 4, L.hair);
  }
  if (L.ribbon) {
    if (dir === 'leste') { p.set(hx - 4, hy - 1, L.ribbon); p.set(hx - 5, hy - 2, L.ribbon); p.set(hx - 5, hy, L.ribbon); }
    else { p.set(hx + 4, hy - 2, L.ribbon); p.set(hx + 5, hy - 3, L.ribbon); p.set(hx + 5, hy - 1, L.ribbon); }
  }
  if (L.hat === 'chapeu') { p.rect(hx - 6, hy - 1, 13, 1, L.hatC); p.rect(hx - 3, hy - 4, 7, 3, L.hatC); }
  if (L.hat === 'capuz') { p.ellipse(hx, hy, 5, 4, L.hatC); if (dir === 'sul') p.rect(hx - 3, hy + 1, 7, 3, L.skin); if (dir === 'leste') p.rect(hx, hy + 1, 4, 3, L.skin); if (dir !== 'norte') p.set(dir === 'leste' ? hx + 2 : hx - 2, hy + 2, INK); if (dir === 'sul') p.set(hx + 2, hy + 2, INK); }
  if (L.hat === 'dobra') { p.line(hx - 5, hy - 1, hx, hy - 6, L.hatC); p.line(hx, hy - 6, hx + 5, hy - 1, L.hatC); p.rect(hx - 4, hy - 2, 9, 1, L.hatC); for (let i = -3; i <= 3; i++) p.line(hx + i, hy - 2, hx, hy - 5, L.hatC); }
  if (L.beard && dir !== 'norte') { const bx = dir === 'leste' ? hx + 1 : hx - 2; p.rect(bx, hy + 4, dir === 'leste' ? 3 : 5, 3, L.beard); }
  if (L.glasses && dir !== 'norte') { if (dir === 'sul') { p.set(hx - 2, hy + 2, L.glasses); p.set(hx + 2, hy + 2, L.glasses); p.set(hx - 1, hy + 2, L.glasses); p.set(hx + 1, hy + 2, L.glasses); p.set(hx, hy + 2, L.glasses); } else { p.set(hx + 2, hy + 2, L.glasses); p.set(hx + 3, hy + 2, L.glasses); } }

  // arma (pincel-espada) depois do corpo, para ficar por cima
  if (pose.weapon) {
    const W = { cabo: 0x8a5a3c, ponta: 0x2e2440, aro: 0xf2c14e };
    const w = pose.weapon;
    if (dir === 'leste') {
      if (w === 1) { p.line(3 + dx, by - 4, 5 + dx, by + 1, W.cabo); p.set(3 + dx, by - 5, W.ponta); p.set(2 + dx, by - 6, W.ponta); }
      else if (w === 2) { p.line(11 + dx, by + 1, 15, by + 1, W.cabo); p.set(15, by, W.ponta); p.set(14, by + 1, W.aro); }
      else { p.line(11 + dx, by + 2, 14, by + 5, W.cabo); p.set(15, by + 6, W.ponta); }
    } else if (dir === 'sul') {
      if (w === 1) { p.line(12, by - 3, 11, by + 1, W.cabo); p.set(12, by - 4, W.ponta); }
      else if (w === 2) { p.line(9, by + 3, 9, 15, W.cabo); p.set(9, 15, W.ponta); p.set(9, 13, W.aro); }
      else { p.line(8, by + 3, 4, 15, W.cabo); p.set(4, 15, W.ponta); }
    } else {
      if (w === 1) { p.line(3, by + 4, 4, by + 1, W.cabo); }
      else if (w === 2) { p.line(11, by - 1, 11, 0, W.cabo); p.set(11, 0, W.ponta); p.set(11, 2, W.aro); }
      else { p.line(11, by - 1, 14, 1, W.cabo); p.set(14, 0, W.ponta); }
    }
  }
  p.outline(INK);
  return p;
}

const DIRS = ['sul', 'norte', 'leste'];

/** gera todas as células e clipes de um personagem jogável/NPC: nome_anim_dir_i */
export function characterCells(look, { combat = false } = {}) {
  const cells = [], clips = [];
  const add = (anim, dir, poses, fps, mode = 'loop') => {
    const names = [];
    poses.forEach((pose, i) => {
      const img = chibi(dir === 'oeste' ? 'leste' : dir, pose, look);
      const name = `${anim}_${dir}_${i}`;
      cells.push({ name, img: dir === 'oeste' ? mirror(img) : img });
      names.push(name);
    });
    clips.push({ name: `${anim}_${dir}`, frames: names, fps, mode });
  };
  for (const dir of [...DIRS, 'oeste']) {
    add('parada', dir, [{ bob: 0 }, { bob: 0 }, { bob: 1 }, { bob: 1 }], 4);
    add('andar', dir, [{ legA: 1, legB: 0 }, { bob: 1 }, { legA: 0, legB: 1 }, { bob: 1 }], 10);
    if (combat) {
      add('golpe', dir, [{ arm: 'tras', weapon: 1, lean: -1 }, { arm: 'frente', weapon: 2, lean: 1 }, { arm: 'frente', weapon: 3, lean: 1 }], 16, 'once');
      add('esquiva', dir, [{ crouch: 2 }, { roll: 0 }, { roll: 1 }, { roll: 2 }, { roll: 3 }, { crouch: 1 }], 20, 'once');
      add('dano', dir, [{ hurt: true, lean: -1 }, { hurt: true }], 10, 'once');
      add('usar', dir, [{ arm: 'frente', bob: 1 }, { arm: 'frente' }], 6, 'once');
    } else {
      add('falar', dir, [{ bob: 0 }, { bob: 1, arm: 'frente' }], 4);
    }
  }
  if (combat) {
    const names = [];
    [{ hurt: true }, { crouch: 2, hurt: true }, { fallen: true }, { fallen: true }].forEach((pose, i) => {
      const name = `morte_sul_${i}`; cells.push({ name, img: chibi('sul', pose, look) }); names.push(name);
    });
    clips.push({ name: 'morte_sul', frames: names, fps: 6, mode: 'once' });
  }
  return { cells, clips };
}

export function mirror(img) { const o = new Pixels(img.w, img.h); o.stamp(img, 0, 0, true); return o; }

// ------------------------------------------------------------------ elenco
export const SUMIRE = {
  hair: 0x2e2440, hair2: 0x4a3a66, coat: 0xf4e7cf, coat2: 0xcdb89a, scarf: 0xd2414b, pants: 0x4b4e6d,
  bag: 0x8a5a3c, ribbon: 0x9c7bd0, style: 'rabo', blush: 0xf0a0a0,
};

/** 10 NPCs (o 1º grupo vive na Ilha do Papel, o 2º na Ilha do Bambu) */
export const NPCS = [
  { id: 'anciao', nome: 'Mestre Origo', look: { hair: 0xe8e4dc, coat: 0x6b4fa0, coat2: 0x4a3a7a, robe: true, beard: 0xf4f0e8, style: 'coque' } },
  { id: 'lojista', nome: 'Dona Kami', look: { hair: 0x7a4a2c, coat: 0xd2414b, coat2: 0xa8283a, style: 'coque', belt: 0xf2c14e, blush: 0xf0a0a0 } },
  { id: 'carteiro', nome: 'Pombo Tobias', look: { hair: 0x3a2a1c, coat: 0x4a7ab0, coat2: 0x34588a, hat: 'chapeu', hatC: 0x34588a, bag: 0x8a5a3c } },
  { id: 'menina', nome: 'Yuzu', look: { hair: 0xe0a040, coat: 0xf2c14e, coat2: 0xc99a30, style: 'rabo', small: true, blush: 0xf0a0a0 } },
  { id: 'pescador', nome: 'Seu Nori', look: { hair: 0x555566, coat: 0x5f8f44, coat2: 0x3e6b3a, hat: 'chapeu', hatC: 0xc9ae86, beard: 0x777788 } },
  { id: 'tecela', nome: 'Tia Fita', look: { hair: 0x2e2440, coat: 0x9c7bd0, coat2: 0x6b4fa0, style: 'longo', glasses: 0x3f2631 } },
  { id: 'guarda', nome: 'Sentinela Dobra', look: { hair: 0x3a2a1c, coat: 0xa98563, coat2: 0x7a5440, hat: 'dobra', hatC: 0xf4e7cf, belt: 0x3f2631 } },
  { id: 'monge', nome: 'Irmão Bambu', look: { hair: 0x2e2440, coat: 0x8db85a, coat2: 0x5f8f44, robe: true, hat: 'capuz', hatC: 0x5f8f44 } },
  { id: 'ferreira', nome: 'Brasa', look: { hair: 0xd2414b, coat: 0x55505a, coat2: 0x3a3640, style: 'curto', belt: 0x8a5a3c } },
  { id: 'poeta', nome: 'Haicai', look: { hair: 0x9a9aa6, coat: 0xf4e7cf, coat2: 0xc9ae86, style: 'longo', robe: true, beard: 0xc9c9d6 } },
];
