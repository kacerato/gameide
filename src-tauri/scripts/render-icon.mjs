// Renders the pixel logo (src/ui/projects.ts LOGO) to icons/icon.png, 1024×1024,
// nearest-neighbor (no smoothing). Then: npx tauri icon src-tauri/icons/icon.png
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const BG = [0x14, 0x18, 0x22], AMBER = [0xe8, 0xa9, 0x3b];
// polygons in 12×12 logo units, filled with the nonzero rule (as the SVG)
const body = [
  [[2, 0], [10, 0], [10, 1], [11, 1], [11, 12], [1, 12], [1, 1], [2, 1]],
  [[3, 2], [3, 6], [9, 6], [9, 2]], // label window (opposite winding = hole)
];
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const marks = [rect(4, 3, 1, 2), rect(5, 3.5, 1, 1), rect(3, 8, 2, 1), rect(7, 8, 2, 1), rect(3, 10, 6, 1)];

function winding(polys, x, y) {
  let w = 0;
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
    if (y1 <= y) { if (y2 > y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) > 0) w++; }
    else if (y2 <= y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) < 0) w--;
  }
  return w;
}

const SUB = 2;            // half-unit grid (the logo has a 0.5 offset)
const N = 12 * SUB;       // 24 logical pixels
const SIZE = 1024, CELL = 36, OFF = (SIZE - N * CELL) / 2; // 864 px logo, 80 px margin
const grid = [];
for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
  const x = (gx + 0.5) / SUB, y = (gy + 0.5) / SUB;
  let c = BG;
  if (winding(body, x, y) !== 0) c = AMBER;
  if (winding(marks, x, y) !== 0) c = BG;
  grid.push(c);
}

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0;
  for (let x = 0; x < SIZE; x++) {
    const gx = Math.floor((x - OFF) / CELL), gy = Math.floor((y - OFF) / CELL);
    const c = gx >= 0 && gy >= 0 && gx < N && gy < N ? grid[gy * N + gx] : BG;
    const o = y * (SIZE * 4 + 1) + 1 + x * 4;
    raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = 255;
  }
}
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(SIZE, 0); ihdr.writeUInt32BE(SIZE, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
const out = fileURLToPath(new URL('../icons/icon.png', import.meta.url));
writeFileSync(out, png);
console.log('wrote', out);
