import type { Disposable, ToolExtension } from '../../core/types';
import { DEFAULT_SFX, SFX_PRESETS, type SfxFile } from './dsp';
import { openAudioEditor, openSfxEditor } from './editor';

/** Audio player/editor with waveform and a retro sound-effect generator. */
const ext: ToolExtension = {
  kind: 'tool',
  id: 'gameide.audio',
  name: 'Áudio',
  version: '1.0.0',
  description: 'Player com forma de onda para WAV/OGG/MP3: recorte, fade, normalizar, ganho e exportação WAV; gerador de efeitos retrô (pulo, moeda, explosão, laser…) com parâmetros.',
  icon: 'sound',
  activate(ctx) {
    const sfx = (preset: string): string => JSON.stringify({ format: 'gameide-sfx', version: 1, params: { ...DEFAULT_SFX, ...SFX_PRESETS[preset]() } } satisfies SfxFile, null, 2);
    const ds: Disposable[] = [
      ctx.registerEditor({ id: 'gameide.audio.editor', title: 'Áudio', icon: 'sound', extensions: ['.wav', '.ogg', '.mp3', '.flac', '.m4a'], priority: 10, open: (el, f, c) => openAudioEditor(el, f, c) }),
      ctx.registerEditor({
        id: 'gameide.audio.sfx', title: 'Efeito sonoro', icon: 'sound', extensions: ['.sfx.json'], priority: 10, open: (el, f, c) => openSfxEditor(el, f, c),
        newFile: [
          { label: 'Efeito sonoro retrô (.sfx.json)', defaultName: 'moeda.sfx.json', create: () => sfx('Moeda') },
          { label: 'Efeito sonoro: pulo', defaultName: 'pulo.sfx.json', create: () => sfx('Pulo') },
          { label: 'Efeito sonoro: explosão', defaultName: 'explosao.sfx.json', create: () => sfx('Explosão') },
        ],
      }),
    ];
    return { dispose: () => ds.forEach((d) => d.dispose()) };
  },
};

export default ext;
