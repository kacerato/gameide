/**
 * Extensão MonoGame 3.8 (C#).
 *
 * Preview: duas rotas.
 *  (a) runtime web (runtime/index.ts) — EMULAÇÃO PARCIAL: interpreta um subset de C#
 *      e reimplementa a API 2D do MonoGame em Canvas. Roda em qualquer lugar, inclusive iOS
 *      (que proíbe JIT), e suporta hot reload preservando estado.
 *  (b) host nativo .NET (native/monogame-host/) — compila o projeto com `dotnet build` e roda
 *      DesktopGL de verdade, reportando logs/erros em JSON por stdout. A sessão Tauri pluga
 *      como PreviewTransport no desktop (ver README do host).
 */
import { VFS } from '../../core/fs';
import type { ApiDoc, FrameworkExtension } from '../../core/types';
import { registerPixelIcon } from '../../ui/pixel-icons';
import { buildTargets } from './build';
import { sceneCodegen } from './codegen';
import { monogameCSharpService } from './language';
import { mgcbTexture, templates } from './templates';

// ícone do template "Plataforma": personagem pulando entre plataformas
registerPixelIcon('platformer', [
  '....##......',
  '....##......',
  '...####.....',
  '..#.##.#....',
  '....##......',
  '...#..#.....',
  '..#....#....',
  '............',
  '.......#####',
  '............',
  '#####.......',
  '............',
]);

const NOTES = `Preview web = EMULAÇÃO PARCIAL (não é .NET).
- C# interpretado: classes (herança, abstract/virtual/override), interfaces, structs (cópia por valor), records e expressões with, enums (ToString/interpolação mostram o nome, [Flags], HasFlag, Enum.Parse/GetValues), genéricos do usuário (new T(), default(T)), propriedades (auto, get/set/init, =>), indexadores this[...], construtores encadeados, métodos de extensão, sobrecarga de operadores, eventos e delegates (Action/Func/Predicate, grupos de método, +=, ?.Invoke), lambdas, funções locais, params, out/ref, tuplas e desconstrução, arrays 1D/2D (int[,]) e jagged, índices ^n e intervalos a[1..^1], char como número ('a' + 1, c - '0', char.IsDigit...), operadores de deslocamento (<<, >>), literais 0b/0x, if/for/foreach/while/do/switch (com padrões: Tipo x, <, >, and/or/not, { Prop: ... }, when), switch expressions, is/as, throw como expressão, try/catch/finally (catch por hierarquia, when, throw;), exceções próprias (: Exception), Nullable (HasValue/Value), using static, #if/#elif/#else (WEB, PREVIEW e DEBUG definidos; ANDROID, IOS, DESKTOPGL não), List/Dictionary/HashSet/Queue/Stack, LINQ de métodos (GroupBy, ThenBy, Aggregate, MaxBy, ToDictionary, Zip...), strings interpoladas com alinhamento {x,5}. OperatingSystem.IsAndroid()/IsIOS() devolvem false no preview.
- yield return funciona, mas o iterador é avaliado inteiro na chamada (corrotinas infinitas e efeitos "um passo por quadro" não se comportam como no .NET).
- Não suporta: async/await, LINQ de consulta (from ... select), reflection, unsafe, goto, conversões implícitas/explícitas definidas pelo usuário.
- Inteiros: divisão inteira e truncamento seguem os tipos declarados (int/float), por inferência simples.
- Gráficos em Canvas 2D: SpriteBatch (Begin com sortMode/blendState/samplerState/transformMatrix, todas as sobrecargas de Draw e DrawString), Texture2D (Content.Load de PNG/JPG direto da pasta Content, SetData/GetData), RenderTarget2D, SpriteFont (lê FontName/Size do .spritefont e usa fonte do sistema). Effects/shaders HLSL são ignorados. Sem 3D (BasicEffect, VertexBuffer).
- O pipeline MGCB não é executado: os assets são lidos crus de Content/.
- Entrada: Keyboard, Mouse, TouchPanel (toques reais e mouse como toque; gestos Tap, DoubleTap, Hold, Drag, Flick — sem Pinch), GamePad (Gamepad API do navegador). O gamepad virtual do preview gera teclas (setas, Espaço, Z, X, Enter).
- Áudio: SoundEffect/SoundEffectInstance (WebAudio) e Song/MediaPlayer (<audio>), WAV/OGG/MP3 conforme o navegador.
- Back buffer: PreferredBackBufferWidth/Height com letterbox; IsFullScreen = usa a resolução do preview.
- Depuração: hot reload (troca métodos e mantém campos), avaliar expressões e REPL no contexto do Game1, métricas de FPS/tempo/draw calls. Sem breakpoints/passo a passo nesta rota.
Para compatibilidade total use o host nativo .NET (desktop) ou um build real.`;

const ext: FrameworkExtension = {
  kind: 'framework',
  id: 'monogame',
  name: 'MonoGame',
  version: '3.8.2',
  description: 'Framework C# multiplataforma (XNA). Preview web emulado + build via dotnet.',
  author: 'GameIDE',
  icon: 'hash',
  color: '#e73c00',
  language: 'csharp',
  sourceExtensions: ['.cs'],
  defaultEntry: 'Game1.cs',
  defaultResolution: { width: 800, height: 480 },
  templates,
  docs: async (): Promise<ApiDoc[]> => (await import('./docs')).MONOGAME_DOCS,
  languageServices: [monogameCSharpService()],
  runtime: {
    capabilities: {
      hotReload: true,
      breakpoints: false,
      stepping: false,
      variables: false,
      evaluate: true,
      touch: true,
      audio: true,
      shaders: false,
      profiler: { fps: true, frameTime: true, memory: false, drawCalls: true, functionTimings: false },
    },
    notes: NOTES,
  },
  sceneCodegen,
  buildTargets,
  snippets: [
    { prefix: 'mgdraw', label: 'SpriteBatch Begin/Draw/End', body: '_spriteBatch.Begin(${1:samplerState: SamplerState.PointClamp});\n_spriteBatch.Draw(${2:_texture}, ${3:_position}, Color.White);\n_spriteBatch.End();', description: 'Bloco de desenho com SpriteBatch' },
    { prefix: 'mgload', label: 'Content.Load<Texture2D>', body: '${1:_texture} = Content.Load<Texture2D>("${2:nome}");', description: 'Carrega uma textura do Content' },
    { prefix: 'mgkey', label: 'Tecla pressionada', body: 'if (Keyboard.GetState().IsKeyDown(Keys.${1:Space}))\n{\n\t${2}\n}', description: 'Testa uma tecla' },
    { prefix: 'mgkeypress', label: 'Tecla acabou de ser pressionada', body: 'var kb = Keyboard.GetState();\nif (kb.IsKeyDown(Keys.${1:Space}) && _prevKb.IsKeyUp(Keys.${1}))\n{\n\t${2}\n}\n_prevKb = kb;', description: 'Detecta borda de subida (precisa de um campo KeyboardState _prevKb)' },
    { prefix: 'mgtouch', label: 'foreach toque', body: 'foreach (var touch in TouchPanel.GetState())\n{\n\tif (touch.State == TouchLocationState.Pressed)\n\t{\n\t\t${1}\n\t}\n}', description: 'Percorre os toques' },
    { prefix: 'mggesture', label: 'Ler gestos', body: 'while (TouchPanel.IsGestureAvailable)\n{\n\tvar g = TouchPanel.ReadGesture();\n\tif (g.GestureType == GestureType.${1:Tap})\n\t{\n\t\t${2}\n\t}\n}', description: 'Consome a fila de gestos (habilite em TouchPanel.EnabledGestures)' },
    { prefix: 'mgdt', label: 'delta time', body: 'float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;', description: 'Segundos desde o último Update' },
    { prefix: 'mgpixel', label: 'Textura 1x1 branca', body: '${1:_pixel} = new Texture2D(GraphicsDevice, 1, 1);\n${1}.SetData(new[] { Color.White });', description: 'Para desenhar retângulos sem assets' },
    { prefix: 'mgcamera', label: 'Câmera 2D (Matrix)', body: 'var camera = Matrix.CreateTranslation(-${1:_cameraPos}.X, -${1}.Y, 0) * Matrix.CreateScale(${2:1f}) * Matrix.CreateTranslation(GraphicsDevice.Viewport.Width / 2f, GraphicsDevice.Viewport.Height / 2f, 0);\n_spriteBatch.Begin(transformMatrix: camera);', description: 'Begin com matriz de câmera centralizada' },
  ],
  activate(ctx) {
    void import('./compiler').then((m) => m.setCompilerEvents(ctx.events));
    const subs = [
      ctx.registerCommand({
        id: 'monogame.addToMgcb',
        title: 'MonoGame: adicionar asset ao Content.mgcb',
        category: 'MonoGame',
        async run(c, arg?: unknown) {
          const proj = c.project.context();
          if (!proj || proj.manifest.framework !== 'monogame') { c.notify.warn('Abra um projeto MonoGame.'); return; }
          const files = await proj.listFiles();
          const mgcbPath = files.find((f) => /^Content\/[^/]+\.mgcb$/i.test(f)) ?? files.find((f) => f.endsWith('.mgcb'));
          if (!mgcbPath) { c.notify.error('Content.mgcb não encontrado.'); return; }
          const dir = mgcbPath.slice(0, mgcbPath.lastIndexOf('/') + 1);
          const mgcb = await proj.readText(mgcbPath);
          const listed = new Set([...mgcb.matchAll(/^\s*\/build:(.+)$/gm)].map((m) => m[1].trim()));
          const candidates = files.filter((f) => f.startsWith(dir) && !f.endsWith('.mgcb') && !/\/(bin|obj)\//.test(f) && !listed.has(f.slice(dir.length)));
          const pick = typeof arg === 'string' ? arg : await c.notify.pick('Asset para adicionar', candidates.map((f) => ({ label: f.slice(dir.length), value: f })));
          if (!pick) { if (!candidates.length) c.notify.info('Todos os arquivos de Content/ já estão no Content.mgcb.'); return; }
          const rel = pick.startsWith(dir) ? pick.slice(dir.length) : pick;
          const entry = /\.(png|jpe?g|bmp|gif)$/i.test(rel) ? mgcbTexture(rel)
            : /\.spritefont$/i.test(rel) ? `\n#begin ${rel}\n/importer:FontDescriptionImporter\n/processor:FontDescriptionProcessor\n/processorParam:PremultiplyAlpha=True\n/processorParam:TextureFormat=Compressed\n/build:${rel}\n`
              : /\.(wav)$/i.test(rel) ? `\n#begin ${rel}\n/importer:WavImporter\n/processor:SoundEffectProcessor\n/processorParam:Quality=Best\n/build:${rel}\n`
                : /\.(ogg|mp3)$/i.test(rel) ? `\n#begin ${rel}\n/importer:${/ogg$/i.test(rel) ? 'OggImporter' : 'Mp3Importer'}\n/processor:SongProcessor\n/processorParam:Quality=Best\n/build:${rel}\n`
                  : /\.fx$/i.test(rel) ? `\n#begin ${rel}\n/importer:EffectImporter\n/processor:EffectProcessor\n/processorParam:DebugMode=Auto\n/build:${rel}\n`
                    : `\n#begin ${rel}\n/copy:${rel}\n`;
          await c.fs.write(VFS.join(proj.root, mgcbPath), mgcb.replace(/\s*$/, '\n') + entry);
          c.notify.info(`${rel} adicionado ao ${mgcbPath}`);
        },
      }),
      ctx.registerCommand({
        id: 'monogame.showBuildCommands',
        title: 'MonoGame: mostrar comandos dotnet de build',
        category: 'MonoGame',
        async run(c) {
          const proj = c.project.context();
          if (!proj || proj.manifest.framework !== 'monogame') { c.notify.warn('Abra um projeto MonoGame.'); return; }
          const { dotnetSteps, formatSteps } = await import('./build');
          const out: string[] = [];
          for (const t of buildTargets) {
            try { out.push(`## ${t.label} (${t.mode})\n${formatSteps(await dotnetSteps(t.id, proj, {}))}`); } catch (e) { out.push(`## ${t.label}\n# ${(e as Error).message}`); }
          }
          c.workbench.sheet('Comandos dotnet', (el) => {
            const pre = document.createElement('pre');
            pre.className = 'card';
            pre.style.cssText = 'white-space:pre-wrap;user-select:text';
            pre.textContent = out.join('\n\n');
            el.append(pre);
          });
        },
      }),
    ];
    return { dispose: () => subs.forEach((s) => s.dispose()) };
  },
};

export default ext;
