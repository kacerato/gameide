import { luaRequire } from '../asset-kit/codegen';
import type { AtlasFile } from '../atlas/model';
import { resolveClipFrames } from './frames';
export { resolveClipFrames } from './frames';

export type PlayMode = 'loop' | 'once' | 'pingpong';
export interface AnimClip { name: string; frames: string[]; fps: number; mode: PlayMode }
export interface AnimFile { format: 'gameide-anim'; version: 1; atlas: string; clips: AnimClip[] }

export function newAnim(atlas = ''): AnimFile {
  return { format: 'gameide-anim', version: 1, atlas, clips: [{ name: 'idle', frames: [], fps: 8, mode: 'loop' }] };
}

export function normalizeAnim(a: Partial<AnimFile>): AnimFile {
  return {
    format: 'gameide-anim', version: 1, atlas: a.atlas ?? '',
    clips: (a.clips ?? []).map((c) => ({ name: String(c.name), frames: (c.frames ?? []).map(String), fps: c.fps == null ? 8 : Number(c.fps), mode: (['loop', 'once', 'pingpong'].includes(c.mode) ? c.mode : 'loop') as PlayMode })),
  };
}

/** Frame sequence index for a given elapsed time (shared by preview and exporters' semantics). */
export function frameAt(clip: AnimClip, t: number): number {
  const n = clip.frames.length;
  if (n <= 1) return 0;
  const step = Math.floor(t * clip.fps);
  if (clip.mode === 'once') return Math.min(step, n - 1);
  if (clip.mode === 'loop') return step % n;
  const period = 2 * n - 2;
  const k = step % period;
  return k < n ? k : period - k;
}

export function validateAnimation(a: AnimFile, atlas: AtlasFile): void {
  if (!a.clips.length) throw new Error('A animação está sem clipes.');
  const names = new Set<string>();
  for (const clip of a.clips) {
    if (!clip.name.trim() || names.has(clip.name)) throw new Error(`Nome de clipe inválido ou duplicado: "${clip.name}".`);
    if (!Number.isFinite(clip.fps) || clip.fps <= 0) throw new Error(`Clipe "${clip.name}": FPS precisa ser positivo.`);
    names.add(clip.name);
    resolveClipFrames(clip, atlas.frames);
  }
}

const s = (x: string) => JSON.stringify(x);

export function exportLoveAnim(a: AnimFile, src: string, quadsModule: string, atlas: AtlasFile): string {
  validateAnimation(a, atlas);
  return `-- Gerado pelo GameIDE a partir de ${src}. Edite o .anim.json, não este arquivo.
local atlas = require(${s(luaRequire(quadsModule))})

local clips = {
${a.clips.map((c) => `  [${s(c.name)}] = { fps = ${c.fps}, mode = ${s(c.mode)}, frames = { ${c.frames.map(s).join(', ')} } },`).join('\n')}
}

local Anim = {}
Anim.__index = Anim

local M = { clips = clips, atlas = atlas }

function M.new(name)
  local a = setmetatable({}, Anim)
  a:play(name or ${s(a.clips[0]?.name ?? 'idle')})
  return a
end

function Anim:play(name, restart)
  if self.name == name and not restart then return end
  self.name, self.clip = name, clips[name]
  self.t, self.i, self.dir, self.done = 0, 1, 1, false
end

function Anim:update(dt)
  local c = self.clip
  if not c or self.done or #c.frames == 0 then return end
  self.t = self.t + dt
  local step = 1 / c.fps
  while self.t >= step do
    self.t = self.t - step
    local n = #c.frames
    if c.mode == "pingpong" then
      if n > 1 then
        if self.i + self.dir > n or self.i + self.dir < 1 then self.dir = -self.dir end
        self.i = self.i + self.dir
      end
    elseif self.i < n then
      self.i = self.i + 1
    elseif c.mode == "loop" then
      self.i = 1
    else
      self.done = true
    end
  end
end

function Anim:draw(x, y, r, sx, sy, ox, oy)
  local c = self.clip
  if not c or #c.frames == 0 then return end
  love.graphics.draw(atlas.image, atlas.quads[c.frames[self.i]], x, y, r or 0, sx or 1, sy or 1, ox or 0, oy or 0)
end

return M
`;
}

/** Solar2D sequenceData (frames are indices into the exported image sheet) */
export function exportSolarSequences(a: AnimFile, atlas: AtlasFile, src: string): string {
  validateAnimation(a, atlas);
  const index = new Map(atlas.frames.map((f, i) => [f.name, i + 1]));
  return `-- Gerado pelo GameIDE a partir de ${src}.
-- uso: display.newSprite(sheet, require("<este módulo>"))
return {
${a.clips.map((c) => `  { name = ${s(c.name)}, frames = { ${c.frames.map((f) => index.get(f)!.toString()).join(', ')} }, time = ${Math.round((c.frames.length / c.fps) * 1000)}, loopCount = ${c.mode === 'once' ? 1 : 0}${c.mode === 'pingpong' ? ', loopDirection = "bounce"' : ''} },`).join('\n')}
}
`;
}

export function monoGameAnimExample(animRel: string): string {
  return `// Leitura do ${animRel} (clips: name, frames[], fps, mode)
public class AnimClip { public string name { get; set; } = ""; public List<string> frames { get; set; } = new(); public float fps { get; set; } = 8; public string mode { get; set; } = "loop"; }
public class AnimFile { public string atlas { get; set; } = ""; public List<AnimClip> clips { get; set; } = new(); }

public class Animator
{
    readonly Dictionary<string, AnimClip> _clips; AnimClip _clip; float _t;
    public Animator(AnimFile f) { _clips = f.clips.ToDictionary(c => c.name); _clip = f.clips[0]; }
    public void Play(string name) { if (_clip.name != name) { _clip = _clips[name]; _t = 0; } }
    public void Update(GameTime gt) => _t += (float)gt.ElapsedGameTime.TotalSeconds;
    public string CurrentFrame
    {
        get
        {
            int n = _clip.frames.Count, step = (int)(_t * _clip.fps);
            if (n <= 1) return _clip.frames.FirstOrDefault() ?? "";
            if (_clip.mode == "once") return _clip.frames[Math.Min(step, n - 1)];
            if (_clip.mode == "loop") return _clip.frames[step % n];
            int p = 2 * n - 2, k = step % p; return _clip.frames[k < n ? k : p - k];
        }
    }
}
// Draw: _atlas.Draw(_spriteBatch, _animator.CurrentFrame, position);  (TextureAtlas do exportador de atlas)
`;
}
