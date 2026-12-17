/** Resolve by unambiguous names. Do not substitute an unrelated atlas frame. */
export function resolveClipFrames<T extends { name: string }>(
  clip: { name: string; frames: readonly string[] },
  atlasFrames: readonly T[],
): T[] {
  if (!clip.frames.length) throw new Error(`Clipe "${clip.name}" está sem quadros.`);
  const byName = new Map<string, T | null>();
  for (const frame of atlasFrames) byName.set(frame.name, byName.has(frame.name) ? null : frame);
  return clip.frames.map((name) => {
    const frame = byName.get(name);
    if (frame === undefined) throw new Error(`Clipe "${clip.name}": quadro "${name}" não existe no atlas.`);
    if (frame === null) throw new Error(`Clipe "${clip.name}": quadro "${name}" está duplicado no atlas.`);
    return frame;
  });
}
