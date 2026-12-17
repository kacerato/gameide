import type { PreviewInsets } from './preview-safe-area';
import type { Breakpoint, ProjectManifest, Resolution, RuntimeEvent } from './types';

/** Everything needed to boot a game, regardless of transport. */
export interface BootRequest {
  framework: string;
  files: Map<string, Uint8Array>;
  manifest: ProjectManifest;
  resolution: Resolution;
  /** Synthetic bezel geometry for web adapters; not native device insets. */
  safeInsets?: PreviewInsets;
  breakpoints: Breakpoint[];
  debug: boolean;
  stopOnEntry: boolean;
}

/** IDE -> runtime commands (same shape for web iframe and native transports). */
export type PreviewCommand =
  | { type: 'pause' } | { type: 'resume' } | { type: 'stop' }
  | { type: 'continue' }
  | { type: 'step'; kind: 'over' | 'into' | 'out' }
  | { type: 'setBreakpoints'; breakpoints: Breakpoint[] }
  | { type: 'hotReload'; changed: { path: string; data: Uint8Array }[] }
  | { type: 'resize'; resolution: Resolution; safeInsets?: PreviewInsets }
  | { type: 'input'; device: 'key' | 'gamepad'; name: string; down: boolean }
  | { type: 'getScopes'; frameId: number; id: number }
  | { type: 'getVariables'; ref: number; id: number }
  | { type: 'evaluate'; expr: string; frameId?: number; id: number }
  | { type: 'repl'; code: string; id: number };

/** runtime -> IDE: runtime events plus request responses */
export type PreviewMessage =
  | { type: 'runtime'; event: RuntimeEvent }
  | { type: 'response'; id: number; result?: unknown; error?: string };

/**
 * A transport runs a game somewhere: the web iframe (emulated APIs via
 * WASM/JS), or a native engine (real LÖVE / Solar2D / MonoGame) through the
 * Tauri bridge, a USB/Wi-Fi device, etc. Transports are contributed by
 * extensions with PreviewController.registerTransport.
 */
export interface PreviewTransport {
  id: string;
  label: string;
  /** 'embedded' renders inside the preview panel element, 'external' shows elsewhere (native window/activity/device) */
  presentation: 'embedded' | 'external';
  /** frameworks this transport can run ('*' = any with a runtime) */
  readonly frameworks: string[] | '*';
  available(): Promise<boolean>;
  /** compatibility notes for the info sheet */
  notes?: string;
  boot(req: BootRequest, host: { el: HTMLElement; onMessage(m: PreviewMessage): void }): Promise<void>;
  send(cmd: PreviewCommand): void;
  dispose(): void;
}
