/**
 * GameIDE extension contract.
 *
 * Every framework (LÖVE2D, Solar2D, MonoGame, ...) and every tool (pixel art,
 * scene editor, git, build...) is an independent extension that plugs into
 * the IDE only through the interfaces declared here. Adding a framework means
 * adding a folder under src/extensions/<id>/ (or loading an external module);
 * the IDE core never imports a specific framework.
 *
 * Discovery (see registry.ts):
 *   src/extensions/<id>/index.ts         default export: FrameworkExtension
 *   src/extensions/<id>/runtime/index.ts default export: RuntimeFactory (runs inside the preview iframe)
 *   src/tools/<id>/index.ts              default export: ToolExtension
 */

export interface Disposable { dispose(): void }

export type LanguageId = 'lua' | 'csharp' | 'glsl' | 'hlsl' | 'json' | 'xml' | 'markdown' | 'text' | (string & {});

/* ------------------------------------------------------------------ project */

export interface Resolution { width: number; height: number }

export interface ProjectManifest {
  name: string;
  /** id of the FrameworkExtension that owns this project */
  framework: string;
  version: string;
  /** entry source file, relative to project root (main.lua, Game1.cs...) */
  entry: string;
  resolution: Resolution;
  orientation: 'portrait' | 'landscape';
  /** framework specific settings (conf.lua values, config.lua, .csproj props) */
  settings: Record<string, unknown>;
  /** package id used by builds, e.g. com.example.game */
  packageId?: string;
  /** dependencies managed by the library manager: name -> version/url */
  dependencies?: Record<string, string>;
}

export const MANIFEST_FILE = 'gameide.json';

export interface FileTemplate { path: string; content: string | Uint8Array }

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  /** Nome de um ícone da interface */
  icon?: string;
  files: FileTemplate[] | (() => Promise<FileTemplate[]>);
  manifest?: Partial<ProjectManifest>;
}

/** Read-only view of the open project handed to language services, codegen, builds. */
export interface ProjectContext {
  root: string;
  manifest: ProjectManifest;
  /** project-relative paths of every file */
  listFiles(): Promise<string[]>;
  readText(path: string): Promise<string>;
  readBinary(path: string): Promise<Uint8Array>;
}

/* --------------------------------------------------------- language service */

export type CompletionKind =
  | 'function' | 'method' | 'variable' | 'constant' | 'class' | 'module'
  | 'property' | 'keyword' | 'snippet' | 'event' | 'enum' | 'type' | 'field';

export interface CompletionItem {
  label: string;
  kind: CompletionKind;
  detail?: string;
  documentation?: string;
  /** text inserted; may contain snippet fields like ${1:name} */
  insertText?: string;
  /** higher = shown first (-99..99) */
  boost?: number;
}

export interface ApiParam { name: string; type: string; description?: string; optional?: boolean; default?: string }

/** Integrated documentation entry. name is fully qualified: love.graphics.draw, display.newRect, SpriteBatch.Draw */
export interface ApiDoc {
  name: string;
  kind: CompletionKind;
  signature?: string;
  description: string;
  params?: ApiParam[];
  returns?: { type: string; description?: string }[];
  example?: string;
  url?: string;
  deprecated?: string;
  /** for callbacks the user implements (love.update, enterFrame, Update) */
  isCallback?: boolean;
  /** variants/overloads */
  overloads?: string[];
}

export interface Position { line: number; col: number } // 1-based line, 0-based col

export interface TextEdit { from: number; to: number; insert: string } // offsets in the document

export interface WorkspaceEdit { changes: Record<string, TextEdit[]> } // path -> edits

export interface Diagnostic {
  file: string;
  from: number; // offset
  to: number;
  severity: 'error' | 'warning' | 'info' | 'hint';
  message: string;
  source?: string;
  fixes?: { title: string; edits: TextEdit[] }[];
}

export interface DocumentSymbol {
  name: string;
  kind: CompletionKind;
  from: number;
  to: number;
  detail?: string;
  children?: DocumentSymbol[];
}

export interface DocContext {
  file: string;
  text: string;
  offset: number;
  project: ProjectContext | null;
}

export interface CompletionContext extends DocContext {
  /** text of the current line before the cursor */
  linePrefix: string;
  /** dotted/colon chain before the cursor, e.g. "love.graphics." or "self.player:" */
  chain: string;
  /** identifier fragment being typed */
  word: string;
  /** true when the user explicitly asked (Ctrl+Space / button) */
  explicit: boolean;
}

export interface SignatureHelp { label: string; params: string[]; activeParam: number; doc?: string }

/**
 * Multiple services may exist for one language; the IDE merges them
 * (core generic Lua service + LÖVE API service, for instance).
 */
export interface LanguageService {
  id: string;
  language: LanguageId;
  /** restrict to projects of this framework; omit for always-on services */
  framework?: string;
  complete?(ctx: CompletionContext): CompletionItem[] | Promise<CompletionItem[]>;
  hover?(ctx: DocContext): ApiDoc | string | null | Promise<ApiDoc | string | null>;
  signatureHelp?(ctx: DocContext): SignatureHelp | null;
  diagnose?(file: string, text: string, project: ProjectContext | null): Diagnostic[] | Promise<Diagnostic[]>;
  format?(text: string, opts: { tabSize: number; useTabs: boolean }): string | Promise<string>;
  symbols?(file: string, text: string): DocumentSymbol[];
  definition?(ctx: DocContext): { file: string; offset: number } | null | Promise<{ file: string; offset: number } | null>;
  references?(ctx: DocContext): Promise<{ file: string; from: number; to: number }[]>;
  rename?(ctx: DocContext, newName: string): Promise<WorkspaceEdit | null>;
  /** refactor actions offered for the selection (extract function, convert to local...) */
  codeActions?(ctx: DocContext & { selFrom: number; selTo: number }): { title: string; run(): Promise<WorkspaceEdit | null> }[];
}

/* ------------------------------------------------------------------ runtime */

export interface RuntimeCapabilities {
  hotReload: boolean;
  breakpoints: boolean;
  stepping: boolean;
  variables: boolean;
  evaluate: boolean;
  touch: boolean;
  audio: boolean;
  shaders: boolean;
  profiler: { fps: boolean; frameTime: boolean; memory: boolean; drawCalls: boolean; functionTimings: boolean };
}

export interface RuntimeDescriptor {
  capabilities: RuntimeCapabilities;
  /** human readable compatibility notes shown in the preview "i" sheet */
  notes?: string;
}

export interface Breakpoint { file: string; line: number; condition?: string; logMessage?: string; enabled: boolean }

export interface StackFrame { id: number; name: string; file: string; line: number; col?: number }

export interface Variable {
  name: string;
  value: string;
  type: string;
  /** >0 when the value has children, fetch with getVariables(ref) */
  ref: number;
}

export interface Scope { name: string; ref: number }

export interface RuntimeMetrics {
  fps: number;
  frameTime: number; // ms
  updateTime?: number;
  drawTime?: number;
  memoryKB?: number;
  drawCalls?: number;
  textureMemoryKB?: number;
  /** function name -> {calls, totalMs, selfMs} for the last sampling window */
  functions?: Record<string, { calls: number; totalMs: number; selfMs?: number }>;
  custom?: Record<string, number>;
}

export type LogLevel = 'log' | 'info' | 'warn' | 'error' | 'debug';

/** Events a runtime sends to the IDE (through the preview frame). */
export type RuntimeEvent =
  | { type: 'ready' }
  | { type: 'started' }
  | { type: 'stopped'; reason?: string }
  | { type: 'log'; level: LogLevel; message: string; file?: string; line?: number }
  | { type: 'error'; message: string; file?: string; line?: number; stack?: StackFrame[]; fatal: boolean }
  | { type: 'metrics'; metrics: RuntimeMetrics }
  | { type: 'paused'; reason: 'breakpoint' | 'step' | 'pause' | 'exception'; file?: string; line?: number; stack: StackFrame[]; scopes?: Scope[] }
  | { type: 'resumed' }
  | { type: 'hotReloaded'; ok: boolean; message?: string };

export interface RuntimeHost {
  emit(ev: RuntimeEvent): void;
  /** absolute base URL for static runtime assets (wasm, fonts) */
  assetBase: string;
  /** Web preview only: simulated insets in backing resolution units. */
  previewSafeInsets?(): { left: number; top: number; right: number; bottom: number };
}

export interface RuntimeStartOptions {
  canvas: HTMLCanvasElement;
  /** project-relative path -> bytes */
  files: Map<string, Uint8Array>;
  manifest: ProjectManifest;
  resolution: Resolution;
  breakpoints: Breakpoint[];
  host: RuntimeHost;
  /** start paused on first line when debugging */
  stopOnEntry?: boolean;
  debug: boolean;
}

/** Instance living inside the preview iframe. Optional methods follow capabilities. */
export interface GameRuntime {
  start(opts: RuntimeStartOptions): Promise<void>;
  stop(): void;
  pause(): void;
  resume(): void;
  /** called when the preview viewport/resolution changes */
  resize?(res: Resolution): void;
  hotReload?(changed: { path: string; data: Uint8Array }[]): Promise<boolean>;
  setBreakpoints?(bps: Breakpoint[]): void;
  continue?(): void;
  step?(kind: 'over' | 'into' | 'out'): void;
  getScopes?(frameId: number): Promise<Scope[]>;
  getVariables?(ref: number): Promise<Variable[]>;
  evaluate?(expr: string, frameId?: number): Promise<Variable>;
  /** inject text into the running game console / REPL */
  repl?(code: string): Promise<string>;
}

export type RuntimeFactory = () => GameRuntime | Promise<GameRuntime>;

/* -------------------------------------------------------------- scene model */

export interface SceneCollider {
  shape: 'rect' | 'circle' | 'polygon' | 'edge';
  body: 'static' | 'dynamic' | 'kinematic';
  width?: number; height?: number; radius?: number;
  points?: number[]; // flat x,y list relative to object origin
  offsetX?: number; offsetY?: number;
  sensor?: boolean;
  friction?: number; restitution?: number; density?: number;
  fixedRotation?: boolean;
  category?: number; mask?: number;
}

export interface SceneObject {
  id: string;
  name: string;
  type: 'sprite' | 'rect' | 'circle' | 'text' | 'tilemap' | 'emitter' | 'empty' | 'camera' | 'sound' | (string & {});
  x: number; y: number;
  rotation: number; // degrees
  scaleX: number; scaleY: number;
  originX: number; originY: number; // 0..1
  width?: number; height?: number;
  opacity: number;
  visible: boolean;
  color?: string; // #rrggbbaa
  sprite?: { asset: string; frame?: string | number; animation?: string; flipX?: boolean; flipY?: boolean };
  text?: { value: string; font?: string; size?: number; align?: 'left' | 'center' | 'right' };
  tilemap?: { asset: string };
  emitter?: { asset: string };
  collider?: SceneCollider;
  /** script/module attached to this object (behaviour) */
  script?: string;
  tags: string[];
  props: Record<string, string | number | boolean>;
  children?: SceneObject[];
}

export interface SceneLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  parallaxX: number; parallaxY: number;
  objects: SceneObject[];
}

export interface SceneDocument {
  format: 'gameide-scene';
  version: 1;
  name: string;
  width: number; height: number;
  background: string;
  gravity?: { x: number; y: number };
  camera: { x: number; y: number; zoom: number; rotation: number; follow?: string; bounds?: boolean };
  layers: SceneLayer[];
}

export interface SceneCodegen {
  /** returns generated files (paths relative to project root) */
  generate(scene: SceneDocument, scenePath: string, project: ProjectContext): Promise<FileTemplate[]> | FileTemplate[];
  /** short snippet showing how to load the generated scene from user code */
  usage(scene: SceneDocument, scenePath: string): string;
}

/* -------------------------------------------------------------------- build */

export interface BuildArtifact { name: string; data: Blob; mime: string }

export interface BuildContext {
  project: ProjectContext;
  options: Record<string, unknown>;
  log(line: string, level?: LogLevel): void;
  progress(fraction: number, label?: string): void;
  signal: AbortSignal;
  /** remote build service configured in settings (null when not configured) */
  server: BuildServerClient | null;
  /** motores pré-compilados (modo Rápido); fornecido pela ferramenta build */
  runners?: RunnerService;
}

/** Pacote Android a partir de um runner: o serviço baixa/cacheia o runner, ajusta o manifesto e assina. */
export interface RunnerAndroidJob {
  /** id no catálogo (ex.: 'love-android-apk') */
  runner: string;
  /** caminho dentro do APK → conteúdo (ex.: 'assets/game.love') */
  files: Record<string, Uint8Array>;
  /** remove entradas do runner (caminhos relativos ao APK) */
  remove?: (path: string) => boolean;
  orientation?: string;
  metaData?: Record<string, string>;
  /** só APK: mantém apenas lib/<abi>/ (ex.: 'armeabi-v7a'); vazio = universal */
  abi?: string;
}

/** Pacote desktop a partir de um runner (zip ou tar.gz). */
export interface RunnerDesktopJob {
  runner: string;
  output: 'zip' | 'tar.gz';
  /** pasta raiz do pacote */
  root: string;
  map?: (path: string) => string | null;
  edit?: Record<string, (data: Uint8Array) => Uint8Array | Promise<Uint8Array>>;
  add?: { path: string; data: Uint8Array; mode?: number }[];
  /** nome do arquivo sem extensão (padrão: nome-versão-plataforma) */
  name?: string;
}

export interface RunnerService {
  /** usa nome, ID do pacote, versão, versionCode, ícone e keystore das opções do build */
  android(job: RunnerAndroidJob): Promise<BuildArtifact>;
  desktop(job: RunnerDesktopJob): Promise<BuildArtifact>;
  /** ícone escolhido nas opções (PNG/JPG) ou null */
  icon(): Promise<Blob | null>;
  /** bytes de um runner do catálogo (baixado uma vez, conferido e guardado em cache) */
  fetch(id: string): Promise<Uint8Array>;
  /** baixa (com cache) um asset de release do GitHub, ex.: plugin do Solar2D */
  download(url: string): Promise<Uint8Array>;
  /** troca o ícone de um .exe (recurso PE) pela imagem */
  exeIcon(exe: Uint8Array, image: Blob): Promise<Uint8Array>;
  /** .icns (macOS) a partir de uma imagem */
  icns(image: Blob): Promise<Uint8Array>;
}

export interface BuildServerClient {
  url: string;
  /** upload a zip of the project and wait for artifacts */
  submit(job: { target: string; framework: string; zip: Blob; options: Record<string, unknown> }, ctx: { log(l: string): void; progress(f: number): void; signal: AbortSignal }): Promise<BuildArtifact[]>;
}

export interface BuildOption {
  key: string; label: string;
  type: 'string' | 'number' | 'boolean' | 'select' | 'file';
  default?: unknown; options?: string[]; help?: string;
}

export interface BuildTarget {
  id: string;
  label: string;
  platform: 'android' | 'ios' | 'windows' | 'linux' | 'macos' | 'web' | 'any';
  format: string; // apk, aab, love, zip, exe, html...
  /** where it can run: inside the app (wasm/js), local toolchain bridge, or remote server */
  mode: 'in-app' | 'server' | 'local-toolchain';
  /** 'fast' = runner pronto (padrão no painel); 'advanced' = servidor/toolchain. Sem valor: deduzido do mode */
  tier?: 'fast' | 'advanced';
  requirements?: string[];
  options?: BuildOption[];
  build(ctx: BuildContext): Promise<BuildArtifact[]>;
}

/* ----------------------------------------------------------- contributions */

export interface PanelContribution {
  id: string;
  title: string;
  /** emoji / svg string */
  icon: string;
  /** 'nav' = bottom navigation bar, 'more' = More sheet */
  location: 'nav' | 'more';
  order?: number;
  mount(el: HTMLElement, ctx: ExtensionContext): Disposable | void;
  /** called when panel becomes visible again */
  onShow?(): void;
}

/** Custom editor for a file type (pixel art for .png, scene editor for .scene.json...) */
export interface EditorContribution {
  id: string;
  title: string;
  icon?: string;
  /** suffix match: '.png', '.scene.json', '.particles.json' */
  extensions: string[];
  /** higher wins when several match */
  priority?: number;
  open(el: HTMLElement, file: string, ctx: ExtensionContext): Disposable;
  /** "New ..." entries for the file explorer */
  newFile?: { label: string; defaultName: string; create(): Uint8Array | string }[];
}

export interface CommandContribution {
  id: string;
  title: string;
  category?: string;
  keybinding?: string; // e.g. Mod-s
  run(ctx: ExtensionContext, ...args: unknown[]): unknown;
}

export interface Notifier {
  info(msg: string, action?: { label: string; run(): void }): void;
  warn(msg: string, action?: { label: string; run(): void }): void;
  error(msg: string, action?: { label: string; run(): void }): void;
  progress(label: string): { update(f: number, label?: string): void; done(msg?: string): void };
  confirm(msg: string, okLabel?: string): Promise<boolean>;
  prompt(msg: string, initial?: string): Promise<string | null>;
  pick<T>(title: string, items: { label: string; detail?: string; value: T }[]): Promise<T | null>;
}

/** API given to every extension. Implemented in src/core/context.ts */
export interface ExtensionContext {
  readonly extensionId: string;
  fs: import('./fs').VFS;
  events: import('./events').EventBus;
  project: import('./project').ProjectService;
  workbench: import('./workbench').Workbench;
  preview: import('./preview-controller').PreviewController;
  debug: import('./debug').DebugController;
  settings: import('./settings').Settings;
  registry: import('./registry').Registry;
  notify: Notifier;
  registerPanel(p: PanelContribution): Disposable;
  registerEditor(e: EditorContribution): Disposable;
  registerCommand(c: CommandContribution): Disposable;
  registerLanguageService(s: LanguageService): Disposable;
  registerBuildTarget(framework: string, t: BuildTarget): Disposable;
  registerTemplate(framework: string, t: ProjectTemplate): Disposable;
  registerDocs(framework: string, docs: ApiDoc[]): Disposable;
}

/* -------------------------------------------------------------- extensions */

export interface ExtensionInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  author?: string;
  icon?: string;
  /** brand color used in badges */
  color?: string;
}

export interface FrameworkExtension extends ExtensionInfo {
  kind: 'framework';
  language: LanguageId;
  /** extensions of source files: ['.lua'] / ['.cs'] */
  sourceExtensions: string[];
  defaultEntry: string;
  defaultResolution: Resolution;
  templates: ProjectTemplate[];
  /** integrated docs, used by core for completion/hover/docs browser */
  docs?: ApiDoc[] | (() => Promise<ApiDoc[]>);
  languageServices?: LanguageService[];
  runtime: RuntimeDescriptor;
  sceneCodegen?: SceneCodegen;
  buildTargets?: BuildTarget[];
  /** snippets offered by completion: prefix -> body with ${n:} fields */
  snippets?: { prefix: string; label: string; body: string; description?: string }[];
  /** called once when the IDE starts; register extra panels/commands here */
  activate?(ctx: ExtensionContext): void | Disposable;
}

export interface ToolExtension extends ExtensionInfo {
  kind: 'tool';
  activate(ctx: ExtensionContext): void | Disposable;
}

export type Extension = FrameworkExtension | ToolExtension;
