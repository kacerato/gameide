import { resolveClipFrames } from '../animation/frames';

interface SceneClip { name: string; frames: readonly string[]; fps: number; mode: string }

/** All code generators resolve the declared clip instead of quietly shortening/substituting it. */
export function resolveSceneClip<T extends { name: string }>(clips: readonly SceneClip[], name: string, frames: readonly T[]) {
  const matches = clips.filter(c => c.name === name);
  if (!matches.length) throw Error(`Clipe "${name}" não encontrado para o atlas do objeto.`);
  if (matches.length > 1) throw Error(`Clipe "${name}" duplicado para o atlas do objeto.`);
  const clip = matches[0];
  if (!Number.isFinite(clip.fps) || clip.fps <= 0) throw Error(`Clipe "${name}": FPS precisa ser positivo.`);
  if (clip.mode !== 'once' && clip.mode !== 'loop' && clip.mode !== 'pingpong') throw Error(`Clipe "${name}": modo inválido.`);
  return { clip, frames: resolveClipFrames(clip, frames) };
}
