/**
 * Image dimensions read from the file header, without decoding: lets display.newImage answer
 * width/height synchronously while the pixels decode in the background (on demand).
 */
export function imageSize(b: Uint8Array): [number, number] | null {
  const n = b.length;
  const u16be = (i: number) => (b[i] << 8) | b[i + 1];
  const u16le = (i: number) => b[i] | (b[i + 1] << 8);
  const u32be = (i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  const i32le = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24);
  // PNG: assinatura + IHDR
  if (n >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return [u32be(16), u32be(20)];
  // GIF
  if (n >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return [u16le(6), u16le(8)];
  // BMP
  if (n >= 26 && b[0] === 0x42 && b[1] === 0x4d) return [Math.abs(i32le(18)), Math.abs(i32le(22))];
  // JPEG: procura o marcador SOFn
  if (n >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < n) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = u16be(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [u16be(i + 7), u16be(i + 5)];
      i += 2 + len;
    }
    return null;
  }
  // WebP (RIFF....WEBP)
  if (n >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (kind === 'VP8 ') return [u16le(26) & 0x3fff, u16le(28) & 0x3fff];
    if (kind === 'VP8L') {
      const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1];
    }
    if (kind === 'VP8X') return [1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))];
    return null;
  }
  // SVG: width/height ou viewBox
  const head = new TextDecoder().decode(b.subarray(0, Math.min(n, 2048)));
  const svg = /<svg\b[^>]*>/i.exec(head)?.[0];
  if (svg) {
    const w = /\swidth\s*=\s*["']?([\d.]+)/i.exec(svg), h = /\sheight\s*=\s*["']?([\d.]+)/i.exec(svg);
    if (w && h) return [Math.round(+w[1]), Math.round(+h[1])];
    const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg);
    if (vb) return [Math.round(+vb[1]), Math.round(+vb[2])];
  }
  return null;
}
