import '../../ui/styles.css';
import type { ExtensionContext } from '../../core/types';
import { openTilemapEditor } from './editor';
import realFarm from '../../../games/vale-do-orvalho/maps/fazenda.tilemap.json';

const root = document.querySelector<HTMLElement>('#fixture')!;
const file = 'maps/fazenda.tilemap.json';
const files = new Map([[file, JSON.stringify(realFarm)]]);
root.dataset.saves = '0';
const ctx = {
  project: { abs: (rel: string) => rel },
  fs: {
    readText: async (rel: string) => files.get(rel) ?? '',
    readBinary: async (rel: string) => new Uint8Array(await (await fetch('/games/vale-do-orvalho/' + rel)).arrayBuffer()),
    write: async (rel: string, value: string) => {
      files.set(rel, value);
      const snapshot = JSON.parse(value);
      const objects = snapshot.layers.flatMap((layer: { objects?: unknown[] }) => layer.objects ?? []);
      root.dataset.house = JSON.stringify(objects.find((o: {name: string}) => o.name === 'casa_lia'));
      root.dataset.saves = String(Number(root.dataset.saves) + 1);
    },
  },
  events: { on: () => ({ dispose() {} }) },
  notify: { warn: (m: string) => console.warn(m), error: (m: string) => console.error(m) },
} as unknown as ExtensionContext;
openTilemapEditor(root, file, ctx);
