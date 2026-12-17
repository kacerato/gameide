import { h, icon } from '../../ui/dom';
import type { SceneCollider, SceneObject } from '../../core/types';
import { ATLAS_RE, AUDIO_RE, IMAGE_RE } from './assets';
import type { SceneEditor } from './editor';
import { allObjects, defaultCollider, joinColor, newLayer, OBJECT_LABELS, splitColor } from './model';
import { btn, Fields, row, section } from './ui';
import { controlFields, controlOf } from './controls';
import { exportedSection } from './exports';
import { isPrefab, prefabFields } from './prefabs';

const OPEN = new Map<string, boolean>(); // remembers which sections are expanded
function sec(key: string, title: string, def: boolean, ...body: (HTMLElement | null | false)[]) {
  const el = section(title, OPEN.get(key) ?? def, ...body);
  el.addEventListener('toggle', () => OPEN.set(key, (el as HTMLDetailsElement).open));
  return el;
}

/* ================================================================ object */

export function renderInspector(ed: SceneEditor, el: HTMLElement, f: Fields) {
  const s = ed.store;
  f.reset();
  const sel = s.selected();
  if (!sel.length) {
    el.replaceChildren(h('div', { class: 'se-empty' }, 'Nada selecionado. Toque num objeto na vista ou na Hierarquia, ou use o botão de adicionar.'));
    return;
  }
  if (sel.length > 1) { el.replaceChildren(multiInspector(ed, f, sel)); return; }
  const o = sel[0];
  const parts: (HTMLElement | null)[] = [];
  const exports = o.script ? ed.scriptFields(o.script) : undefined;
  if (isPrefab(o)) parts.push(prefabFields(ed, o, f));
  if (controlOf(o)) parts.push(controlFields(ed, o, f));
  if (o.script) parts.push(exportedSection(ed, o, f, exports));

  parts.push(sec('obj', `${OBJECT_LABELS[o.type] ?? o.type}`, true,
    f.text('Nome', () => o.name, (v) => { o.name = v; }),
    (o as any).tiled ? f.text('Tipo', () => (o as any).tiled.type, (v) => { (o as any).tiled.type = v.trim(); o.tags = v.trim() ? [v.trim()] : []; }, { placeholder: 'tipo do objeto no mapa (porta, spawn...)' }) : null,
    (o as any).tiled ? row(f.num('Larg.', () => o.width, (v) => { o.width = Math.max(1, v); }, { min: 1 }), f.num('Alt.', () => o.height, (v) => { o.height = Math.max(1, v); }, { min: 1 })) : null,
    row(f.check('Visível', () => o.visible, (v) => { o.visible = v; }),
      h('small', { class: 'muted' }, `id: ${o.id}`)),
    !isPrefab(o) ? prefabFields(ed, o, f) : null));

  parts.push(sec('tr', 'Transformação', true,
    row(f.num('X', () => o.x, (v) => { o.x = v; }), f.num('Y', () => o.y, (v) => { o.y = v; })),
    row(f.num('Rot°', () => o.rotation, (v) => { o.rotation = v; }), btn('0', () => s.edit(() => { o.rotation = 0; }), 'Zerar rotação', 'se-num')),
    row(f.num('Esc X', () => o.scaleX, (v) => { o.scaleX = v; }, { step: 0.05 }), f.num('Esc Y', () => o.scaleY, (v) => { o.scaleY = v; }, { step: 0.05 }),
      btn('1:1', () => s.edit(() => { o.scaleX = 1; o.scaleY = 1; }), 'Escala 1', 'se-num')),
    row(h('span', { class: 'se-lab' }, 'Origem'), pivotGrid(ed, o),
      h('div', { style: { flex: '1', display: 'flex', flexDirection: 'column', gap: '4px' } },
        f.num('oX', () => o.originX, (v) => { o.originX = v; }, { step: 0.05, min: 0, max: 1 }),
        f.num('oY', () => o.originY, (v) => { o.originY = v; }, { step: 0.05, min: 0, max: 1 }))),
  ));

  // appearance
  const app: (HTMLElement | null)[] = [];
  if (o.type === 'rect' || o.type === 'circle') {
    app.push(row(f.num(o.type === 'circle' ? 'Diâm. L' : 'Larg.', () => o.width, (v) => { o.width = v; }, { min: 0 }), f.num(o.type === 'circle' ? 'Diâm. A' : 'Alt.', () => o.height, (v) => { o.height = v; }, { min: 0 })));
  }
  if (o.type !== 'sound' && o.type !== 'empty') {
    app.push(f.color('Cor', () => splitColor(o.color), (hex, a) => { o.color = joinColor(hex, a); }));
    app.push(f.slider('Opacidade', () => o.opacity, (v) => { o.opacity = v; }));
  }
  if (app.length) parts.push(sec('app', 'Aparência', true, ...app));

  if (o.type === 'sprite') parts.push(spriteSection(ed, o, f));
  if (o.type === 'text') {
    o.text ??= { value: '' };
    const t = o.text;
    parts.push(sec('text', 'Texto', true,
      f.text('Texto', () => t.value, (v) => { t.value = v; }, { multiline: true }),
      row(f.num('Tam.', () => t.size ?? 24, (v) => { t.size = v; }, { min: 1 }),
        f.select('Alinh.', [{ value: 'left', label: 'Esquerda' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Direita' }], () => t.align ?? 'left', (v) => { t.align = v; }, 'values')),
      row(f.text('Fonte', () => t.font, (v) => { t.font = v || undefined; }, { placeholder: 'padrão ou assets/fonte.ttf' }),
        btn('', () => void ed.pickAsset(/\.(ttf|otf|fnt)$/i, 'Fonte').then((p) => p != null && s.edit(() => { t.font = p || undefined; }, 'structure')), 'Escolher fonte', 'ic', 'font'))));
  }
  if (o.type === 'tilemap') {
    o.tilemap ??= { asset: '' };
    const tm = o.tilemap;
    parts.push(sec('tm', 'Tilemap', true, assetRow(ed, 'Arquivo', () => tm.asset, (v) => { tm.asset = v; }, /\.tilemap\.json$/i, 'Tilemap (.tilemap.json)')));
  }
  if (o.type === 'emitter') {
    o.emitter ??= { asset: '' };
    const em = o.emitter;
    parts.push(sec('em', 'Emissor de partículas', true, assetRow(ed, 'Arquivo', () => em.asset, (v) => { em.asset = v; }, /\.particles\.json$/i, 'Partículas (.particles.json)')));
  }
  if (o.type === 'sound') {
    const p = o.props;
    parts.push(sec('snd', 'Som', true,
      assetRow(ed, 'Áudio', () => String(p.asset ?? ''), (v) => { p.asset = v; }, AUDIO_RE, 'Arquivo de áudio'),
      f.slider('Volume', () => Number(p.volume ?? 1), (v) => { p.volume = v; }),
      row(f.check('Repetir', () => !!p.loop, (v) => { p.loop = v; }), f.check('Tocar ao iniciar', () => p.autoplay !== false, (v) => { p.autoplay = v; }))));
  }

  parts.push(colliderSection(ed, o, f));
  parts.push(scriptSection(ed, o));
  parts.push(tagsSection(ed, o));
  parts.push(propsSection(ed, o, f, exports?.map(v => v.key)));
  parts.push(h('div', { class: 'se-row', style: { marginTop: '10px' } },
    btn('Duplicar', () => ed.duplicate(), undefined, '', 'duplicate'), btn('Focar', () => ed.viewport.focus([o.id]), undefined, '', 'target'), btn('Excluir', () => ed.deleteSelected(), undefined, 'danger', 'trash')));
  el.replaceChildren(...parts.filter(Boolean) as HTMLElement[]);
}

function pivotGrid(ed: SceneEditor, o: SceneObject): HTMLElement {
  const g = h('div', { class: 'se-pivot' });
  for (const y of [0, 0.5, 1]) for (const x of [0, 0.5, 1]) {
    g.append(h('button', { class: o.originX === x && o.originY === y ? 'on' : '', title: `${x}, ${y}`, onclick: () => ed.store.edit(() => {
      // keep the object visually in place when moving the pivot
      const [w, hh] = ed.viewport.size(o);
      const dx = (x - o.originX) * w * o.scaleX, dy = (y - o.originY) * hh * o.scaleY;
      const r = (o.rotation * Math.PI) / 180;
      o.x += dx * Math.cos(r) - dy * Math.sin(r); o.y += dx * Math.sin(r) + dy * Math.cos(r);
      o.x = Math.round(o.x * 100) / 100; o.y = Math.round(o.y * 100) / 100;
      if (o.collider) { o.collider.offsetX = (o.collider.offsetX ?? 0) - (x - o.originX) * w; o.collider.offsetY = (o.collider.offsetY ?? 0) - (y - o.originY) * hh; }
      o.originX = x; o.originY = y;
    }, 'structure') }));
  }
  return g;
}

function assetRow(ed: SceneEditor, label: string, get: () => string, set: (v: string) => void, re: RegExp, title: string): HTMLElement {
  const s = ed.store;
  return row(h('span', { class: 'se-lab' }, label),
    h('span', { style: { flex: '1', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, get() || h('i', { class: 'muted' }, 'nenhum')),
    btn('Escolher…', () => void ed.pickAsset(re, title).then((p) => { if (p != null) s.edit(() => set(p), 'structure'); })),
    get() ? btn('', () => void ed.ctx.workbench.openFile(get()), 'Abrir arquivo', 'ic', 'file') : null);
}

function spriteSection(ed: SceneEditor, o: SceneObject, f: Fields): HTMLElement {
  o.sprite ??= { asset: '' };
  const sp = o.sprite;
  const parts: (HTMLElement | null)[] = [
    assetRow(ed, 'Imagem', () => sp.asset, (v) => { sp.asset = v; sp.frame = undefined; sp.animation = undefined; void ed.syncSpriteSize(o); },
      new RegExp(IMAGE_RE.source + '|' + ATLAS_RE.source, 'i'), 'Imagem ou atlas'),
  ];
  if (ATLAS_RE.test(sp.asset)) {
    const atlas = ed.assets.atlas(sp.asset);
    if (!atlas) parts.push(h('small', { class: 'muted' }, 'Carregando atlas…'));
    else {
      parts.push(f.select('Frame', [{ value: '', label: '(primeiro)' }, ...atlas.frames.map((fr) => ({ value: fr.name, label: fr.name }))],
        () => (sp.frame == null ? '' : String(typeof sp.frame === 'number' ? atlas.frames[sp.frame]?.name ?? sp.frame : sp.frame)),
        (v) => { sp.frame = v === '' ? undefined : v; void ed.syncSpriteSize(o); }));
      const clips = ed.animClips(sp.asset);
      const animMap: Record<string, string[]> = { ...atlas.animations };
      for (const c of clips) animMap[c] ??= [];
      const anims = Object.keys(animMap);
      if (anims.length) parts.push(f.select('Animação', [{ value: '', label: '(nenhuma)' }, ...anims.map((a) => ({ value: a, label: animMap[a].length ? `${a} (${animMap[a].length})` : a }))],
        () => sp.animation ?? '', (v) => { sp.animation = v || undefined; }));
      else parts.push(f.text('Animação', () => sp.animation, (v) => { sp.animation = v || undefined; }, { placeholder: 'nome (opcional)' }));
    }
  } else if (sp.asset) {
    parts.push(f.text('Animação', () => sp.animation, (v) => { sp.animation = v || undefined; }, { placeholder: 'nome (opcional)' }));
  }
  parts.push(row(f.check('Espelhar X', () => sp.flipX, (v) => { sp.flipX = v || undefined; }), f.check('Espelhar Y', () => sp.flipY, (v) => { sp.flipY = v || undefined; })));
  const [w, hh] = ed.viewport.size(o);
  parts.push(h('small', { class: 'muted' }, `Tamanho do frame: ${w}×${hh}px (use Escala para redimensionar)`));
  return sec('sprite', 'Sprite', true, ...parts);
}

function colliderSection(ed: SceneEditor, o: SceneObject, f: Fields): HTMLElement {
  const s = ed.store;
  if (!o.collider) {
    return sec('col', 'Colisor', false,
      h('small', { class: 'muted' }, 'Sem colisor. Adicione um para física.'),
      row(btn('Retângulo', () => ed.addCollider(o, 'rect'), 'Colisor retângulo', '', 'rect'), btn('Círculo', () => ed.addCollider(o, 'circle'), 'Colisor círculo', '', 'circle'),
        btn('Polígono', () => ed.addCollider(o, 'polygon'), 'Colisor polígono', '', 'collider'), btn('Linha', () => ed.addCollider(o, 'edge'), 'Colisor linha (edge)', '', 'plus')));
  }
  const c: SceneCollider = o.collider;
  const parts: (HTMLElement | null)[] = [
    row(f.select('Forma', [{ value: 'rect', label: 'Retângulo' }, { value: 'circle', label: 'Círculo' }, { value: 'polygon', label: 'Polígono' }, { value: 'edge', label: 'Linha (edge)' }],
      () => c.shape, (v) => { const [w, hh] = ed.viewport.size(o); const n = defaultCollider(o, w, hh, v); Object.assign(c, { shape: v, width: n.width, height: n.height, radius: n.radius, points: n.points }); }),
    f.select('Corpo', [{ value: 'static', label: 'Estático' }, { value: 'dynamic', label: 'Dinâmico' }, { value: 'kinematic', label: 'Cinemático' }], () => c.body, (v) => { c.body = v; }, 'values')),
  ];
  if (c.shape === 'rect') parts.push(row(f.num('Larg.', () => c.width, (v) => { c.width = v; }, { min: 0 }), f.num('Alt.', () => c.height, (v) => { c.height = v; }, { min: 0 })));
  if (c.shape === 'circle') parts.push(f.num('Raio', () => c.radius, (v) => { c.radius = v; }, { min: 0 }));
  parts.push(row(f.num('Desl. X', () => c.offsetX ?? 0, (v) => { c.offsetX = v; }), f.num('Desl. Y', () => c.offsetY ?? 0, (v) => { c.offsetY = v; })));
  if (c.shape === 'polygon' || c.shape === 'edge') {
    const pts = c.points ?? (c.points = []);
    const list = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } });
    for (let i = 0; i < pts.length / 2; i++) {
      list.append(row(h('span', { class: 'se-lab' }, `P${i + 1}`),
        f.num('x', () => pts[i * 2], (v) => { pts[i * 2] = v; }), f.num('y', () => pts[i * 2 + 1], (v) => { pts[i * 2 + 1] = v; }),
        btn('', () => { if (pts.length > (c.shape === 'edge' ? 4 : 6)) s.edit(() => pts.splice(i * 2, 2), 'structure'); else ed.ctx.notify.warn('Mínimo de pontos atingido'); }, 'Remover ponto', 'ic', 'close')));
    }
    parts.push(h('small', { class: 'muted' }, 'Com a ferramenta de colisor ativa: arraste os pontos, toque no + entre dois pontos para inserir, toque duplo num ponto para remover.'));
    parts.push(list, row(btn('Ponto', () => s.edit(() => { const n = pts.length; pts.push(n >= 2 ? pts[n - 2] + 16 : 0, n >= 2 ? pts[n - 1] : 0); }, 'structure'), 'Adicionar ponto', '', 'plus')));
  }
  parts.push(row(f.check('Sensor', () => c.sensor, (v) => { c.sensor = v; }), f.check('Rotação fixa', () => c.fixedRotation, (v) => { c.fixedRotation = v; })));
  parts.push(row(f.num('Atrito', () => c.friction ?? 0.5, (v) => { c.friction = v; }, { step: 0.05, min: 0 }), f.num('Restit.', () => c.restitution ?? 0, (v) => { c.restitution = v; }, { step: 0.05, min: 0 })));
  parts.push(row(f.num('Densid.', () => c.density ?? 1, (v) => { c.density = v; }, { step: 0.1, min: 0 })));
  parts.push(row(f.num('Categoria (bits)', () => c.category, (v) => { c.category = Math.round(v); }, { min: 0, max: 65535, placeholder: '1' }),
    f.num('Máscara (bits)', () => c.mask, (v) => { c.mask = Math.round(v); }, { min: 0, max: 65535, placeholder: '65535' }),
    btn('Padrão', () => s.edit(() => { delete c.category; delete c.mask; }, 'structure'), 'Restaurar filtro padrão')));
  parts.push(h('small', { class: 'muted' }, 'Bits 1, 2, 4, 8… combinam categorias. Máscara 0 não detecta nenhuma.'));
  parts.push(row(btn('Editar na vista', () => { s.tool = 'collider'; ed.refreshToolbar(); s.emit('view'); }, undefined, '', 'collider'),
    btn('Ajustar ao objeto', () => s.edit(() => { const [w, hh] = ed.viewport.size(o); const n = defaultCollider(o, w, hh, c.shape); Object.assign(c, { width: n.width, height: n.height, radius: n.radius, points: n.points, offsetX: n.offsetX, offsetY: n.offsetY }); }, 'structure')),
    btn('Remover', () => s.edit(() => { delete o.collider; }, 'structure'), undefined, 'danger', 'trash')));
  return sec('col', 'Colisor', true, ...parts);
}

function scriptSection(ed: SceneEditor, o: SceneObject): HTMLElement {
  const s = ed.store;
  const fw = ed.ctx.project.framework;
  const exts = fw?.sourceExtensions ?? ['.lua'];
  const re = new RegExp('(' + exts.map((e) => e.replace('.', '\\.')).join('|') + ')$', 'i');
  return sec('script', 'Script / comportamento', !!o.script,
    fw?.id === 'monogame' ? h('small', { class: 'muted' }, 'O gerador grava propriedades em SceneNode.Props. O comportamento C# associado precisa ser chamado pelo jogo.') : null,
    assetRow(ed, 'Script', () => o.script ?? '', (v) => { o.script = v || undefined; }, re, 'Script do objeto'),
    row(btn('Novo script', () => void ed.newScript(o), undefined, '', 'plus'), o.script ? btn('Desassociar', () => s.edit(() => { delete o.script; }, 'structure')) : null));
}

function tagsSection(ed: SceneEditor, o: SceneObject): HTMLElement {
  const s = ed.store;
  const input = h('input', { class: 'se-in', placeholder: 'nova tag + Enter', autocapitalize: 'off' }) as HTMLInputElement;
  const add = () => { const v = input.value.trim(); if (v && !o.tags.includes(v)) s.edit(() => o.tags.push(v), 'structure'); input.value = ''; };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return sec('tags', `Tags${o.tags.length ? ` (${o.tags.length})` : ''}`, o.tags.length > 0,
    h('div', { class: 'se-chips' }, ...o.tags.map((t, i) => h('span', { class: 'se-chip' }, t, h('button', { 'aria-label': 'Remover tag', onclick: () => s.edit(() => o.tags.splice(i, 1), 'structure') }, icon('close'))))),
    row(input, btn('', add, 'Adicionar tag', 'ic', 'plus')));
}

function propsSection(ed: SceneEditor, o: SceneObject, f: Fields, exported: string[] = []): HTMLElement {
  const s = ed.store;
  const reserved = o.type === 'sound' ? new Set(['asset', 'volume', 'loop', 'autoplay']) : new Set<string>();
  if (controlOf(o)) ['control', 'action', 'touchPadding', 'showZone'].forEach(k => reserved.add(k));
  exported.forEach(k => reserved.add(k));
  const keys = Object.keys(o.props).filter((k) => !reserved.has(k));
  const rows = keys.map((k) => {
    const v = o.props[k];
    const field = typeof v === 'boolean' ? f.check('', () => o.props[k] as boolean, (x) => { o.props[k] = x; })
      : typeof v === 'number' ? f.num('', () => o.props[k] as number, (x) => { o.props[k] = x; }, { step: 0.1 })
        : f.text('', () => String(o.props[k]), (x) => { o.props[k] = x; });
    return row(h('span', { class: 'se-lab', style: { minWidth: '70px' } }, k), field, btn('', () => s.edit(() => { delete o.props[k]; }, 'structure'), 'Remover', 'ic', 'close'));
  });
  const add = async () => {
    const name = await ed.ctx.notify.prompt('Nome da propriedade:', '');
    if (!name) return;
    if (reserved.has(name) || name in o.props) { ed.ctx.notify.warn('Esta propriedade já existe.'); return; }
    const type = await ed.ctx.notify.pick('Tipo', [{ label: 'Número', value: 'n' }, { label: 'Texto', value: 's' }, { label: 'Booleano', value: 'b' }]);
    if (!type) return;
    s.edit(() => { o.props[name] = type === 'n' ? 0 : type === 'b' ? false : ''; }, 'structure');
  };
  return sec('props', `Propriedades${keys.length ? ` (${keys.length})` : ''}`, keys.length > 0, ...rows, row(btn('Propriedade', () => void add(), 'Adicionar propriedade', '', 'plus')));
}

function multiInspector(ed: SceneEditor, f: Fields, sel: SceneObject[]): HTMLElement {
  const s = ed.store;
  const setAll = (fn: (o: SceneObject) => void) => s.edit(() => sel.forEach(fn));
  return h('div', null,
    h('div', { class: 'se-empty', style: { textAlign: 'left' } }, `${sel.length} objetos selecionados`),
    sec('align', 'Alinhar / distribuir', true, alignButtons(ed)),
    sec('mbulk', 'Em lote', true,
      row(btn('Mostrar', () => setAll((o) => { o.visible = true; })), btn('Ocultar', () => setAll((o) => { o.visible = false; }))),
      row(btn('Rotação 0', () => setAll((o) => { o.rotation = 0; })), btn('Escala 1', () => setAll((o) => { o.scaleX = 1; o.scaleY = 1; }))),
      f.slider('Opacidade', () => sel[0].opacity, (v) => sel.forEach((o) => { o.opacity = v; })),
      row(btn('Duplicar', () => ed.duplicate(), undefined, '', 'duplicate'), btn('Excluir', () => ed.deleteSelected(), undefined, 'danger', 'trash'))));
}

export function alignButtons(ed: SceneEditor): HTMLElement {
  const a = (k: Parameters<SceneEditor['align']>[0], label: string, t: string) => btn(label, () => ed.align(k), t);
  return h('div', null,
    h('div', { class: 'se-grid-btns' },
      a('left', 'Esquerda', 'Alinhar à esquerda'), a('hcenter', 'Centro H', 'Centralizar horizontalmente'), a('right', 'Direita', 'Alinhar à direita'),
      a('top', 'Topo', 'Alinhar ao topo'), a('vcenter', 'Centro V', 'Centralizar verticalmente'), a('bottom', 'Base', 'Alinhar à base'),
      a('hdist', 'Distribuir H', 'Distribuir horizontalmente (3+)'), a('vdist', 'Distribuir V', 'Distribuir verticalmente (3+)'), a('scene', 'Na cena', 'Centralizar na cena')),
    h('small', { class: 'muted' }, 'Com um só objeto, alinha à cena. Com vários, alinha à caixa da seleção.'));
}

/* ================================================================ layers */

export function renderLayers(ed: SceneEditor, el: HTMLElement, f: Fields) {
  const s = ed.store, d = s.doc;
  f.reset();
  const items = d.layers.map((l, i) => {
    const active = l.id === s.activeLayer;
    return sec('layer-' + l.id, `${l.name}${active ? ' (ativa)' : ''} · ${l.objects.length} obj.`, active,
      f.text('Nome', () => l.name, (v) => { l.name = v; }),
      row(f.check('Visível', () => l.visible, (v) => { l.visible = v; }), f.check('Travada', () => l.locked, (v) => { l.locked = v; })),
      f.slider('Opacidade', () => l.opacity, (v) => { l.opacity = v; }),
      row(f.num('Parallax X', () => l.parallaxX, (v) => { l.parallaxX = v; }, { step: 0.05 }), f.num('Parallax Y', () => l.parallaxY, (v) => { l.parallaxY = v; }, { step: 0.05 })),
      row(btn(active ? 'Ativa' : 'Tornar ativa', () => { s.activeLayer = l.id; s.emit('structure'); }, 'Novos objetos vão para a camada ativa', active ? 'primary' : '', active ? 'check' : undefined),
        btn('', () => i > 0 && s.edit(() => { d.layers.splice(i, 1); d.layers.splice(i - 1, 0, l); }, 'structure'), 'Mais para o fundo', 'ic', 'up'),
        btn('', () => i < d.layers.length - 1 && s.edit(() => { d.layers.splice(i, 1); d.layers.splice(i + 1, 0, l); }, 'structure'), 'Mais para a frente', 'ic', 'down'),
        btn('', () => void (async () => {
          if (d.layers.length < 2) return ed.ctx.notify.warn('A cena precisa de pelo menos uma camada');
          if (l.objects.length && !(await ed.ctx.notify.confirm(`Excluir a camada "${l.name}" e ${l.objects.length} objeto(s)?`, 'Excluir'))) return;
          s.edit(() => { d.layers.splice(i, 1); if (s.activeLayer === l.id) s.activeLayer = d.layers[Math.max(0, i - 1)].id; }, 'structure');
        })(), 'Excluir camada', 'ic danger', 'trash')));
  });
  el.replaceChildren(
    h('small', { class: 'muted' }, 'A primeira camada é desenhada no fundo. Parallax 1 = acompanha a câmera; 0 = fixa na tela; 0.5 = metade.'),
    ...items,
    row(btn('Nova camada', () => s.edit(() => { const l = newLayer(`Camada ${d.layers.length + 1}`); d.layers.push(l); s.activeLayer = l.id; }, 'structure'), undefined, '', 'plus'),
      f.check('Visualizar parallax', () => s.opts.parallax, (v) => { s.opts.parallax = v; })));
}

/* ================================================================= scene */

export function renderScene(ed: SceneEditor, el: HTMLElement, f: Fields) {
  const s = ed.store, d = s.doc, cam = d.camera;
  f.reset();
  d.gravity ??= { x: 0, y: 980 };
  const g = d.gravity;
  const res = ed.ctx.project.manifest?.resolution;
  const objs = allObjects(d);
  if (ed.tilemapMode) {
    el.replaceChildren(
      sec('tmobj', 'Objetos do mapa', true,
        h('p', { class: 'muted', style: { margin: '4px 0' } }, `Editando as camadas de objetos de ${ed.filePath}. Os tiles aparecem ao fundo (travados). Salvar grava só os objetos; o resto do mapa fica como está.`),
        row(btn('Ler no jogo', () => ed.showLoader(), 'Loader de runtime', '', 'code'),
          btn('Abrir no editor de tilemap', () => void ed.ctx.workbench.openFile(ed.filePath), undefined, '', 'tilemap'))),
      sec('edopts', 'Editor', true,
        row(f.num('Grade', () => s.opts.grid, (v) => { s.opts.grid = Math.max(1, v); }, { min: 1 })),
        row(f.check('Mostrar grade', () => s.opts.showGrid, (v) => { s.opts.showGrid = v; }), f.check('Snap', () => s.opts.snap, (v) => { s.opts.snap = v; }))),
    );
    return;
  }
  const dataOnly = (d as any).generateCode === false;
  el.replaceChildren(
    sec('code', 'Código', true,
      f.check('Gerar código ao salvar', () => !dataOnly, (v) => { void ed.setDataOnly(!v); }),
      h('small', { class: 'muted' }, dataOnly
        ? 'Só dados: a cena fica em JSON e o jogo a lê com o loader de runtime (bom para mundos com várias salas).'
        : 'O gerador do framework cria o código da cena ao salvar. Também dá para ler o JSON no jogo com o loader.'),
      row(btn('Ler no jogo', () => ed.showLoader(), 'Loader de runtime (.scene.json em tempo de execução)', '', 'code'))),
    sec('scene', 'Cena', true,
      f.text('Nome', () => d.name, (v) => { d.name = v; }),
      row(f.num('Largura', () => d.width, (v) => { d.width = v; }, { min: 1 }), f.num('Altura', () => d.height, (v) => { d.height = v; }, { min: 1 })),
      res ? row(btn(`Usar resolução do projeto (${res.width}×${res.height})`, () => s.edit(() => { d.width = res.width; d.height = res.height; }))) : null,
      f.color('Fundo', () => splitColor(d.background), (hex, a) => { d.background = joinColor(hex, a); })),
    sec('phys', 'Física', true,
      row(f.num('Gravidade X', () => g.x, (v) => { g.x = v; }, { step: 10 }), f.num('Gravidade Y', () => g.y, (v) => { g.y = v; }, { step: 10 })),
      h('small', { class: 'muted' }, 'Em pixels/s². Padrão: 0, 980 (para baixo).'),
      row(btn('Sem gravidade', () => s.edit(() => { g.x = 0; g.y = 0; })), btn('Padrão', () => s.edit(() => { g.x = 0; g.y = 980; })))),
    sec('cam', 'Câmera', true,
      row(f.num('X', () => cam.x, (v) => { cam.x = v; }), f.num('Y', () => cam.y, (v) => { cam.y = v; })),
      row(f.num('Zoom', () => cam.zoom, (v) => { cam.zoom = v || 1; }, { step: 0.1, min: 0.05 }), f.num('Rot°', () => cam.rotation, (v) => { cam.rotation = v; })),
      f.select('Seguir', [{ value: '', label: '(nenhum)' }, ...objs.map((o) => ({ value: o.id, label: o.name }))], () => cam.follow ?? '', (v) => { cam.follow = v || undefined; }),
      f.check('Limitar à área da cena', () => cam.bounds, (v) => { cam.bounds = v; }),
      row(btn('Mover na vista', () => { s.tool = 'camera'; ed.refreshToolbar(); s.emit('view'); }, undefined, '', 'camera'),
        btn('Centralizar na cena', () => s.edit(() => { cam.x = d.width / 2; cam.y = d.height / 2; })),
        s.primary() ? btn('Na seleção', () => s.edit(() => { const [x, y] = s.worldPos(s.primary()!.id); cam.x = Math.round(x); cam.y = Math.round(y); })) : null),
      h('small', { class: 'muted' }, `O quadro tracejado mostra a área visível na resolução do projeto${res ? ` (${res.width}×${res.height})` : ''} dividida pelo zoom. (X, Y) é o centro da tela.`)),
    sec('edopts', 'Editor', false,
      row(f.num('Grade', () => s.opts.grid, (v) => { s.opts.grid = Math.max(1, v); }, { min: 1 }), f.num('Snap rot°', () => s.opts.rotSnap, (v) => { s.opts.rotSnap = Math.max(1, v); }, { min: 1 })),
      row(f.check('Mostrar grade', () => s.opts.showGrid, (v) => { s.opts.showGrid = v; }), f.check('Snap', () => s.opts.snap, (v) => { s.opts.snap = v; })),
      row(f.check('Mostrar câmera', () => s.opts.showCamera, (v) => { s.opts.showCamera = v; }), f.check('Mostrar colisores', () => s.opts.showColliders, (v) => { s.opts.showColliders = v; }))),
  );
}
