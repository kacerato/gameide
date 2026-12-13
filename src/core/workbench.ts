import type { DocumentSymbol } from './types';

/** All paths handed to the workbench are PROJECT-RELATIVE (main.lua, assets/hero.png). */
export interface OpenOptions { line?: number; col?: number; offset?: number; /** force text editor even if a custom editor matches */ asText?: boolean; preview?: boolean }

export interface ActiveEditorInfo {
  path: string;
  text(): string;
  selection(): { from: number; to: number; text: string };
  insert(text: string): void;
  replace(from: number, to: number, text: string): void;
  symbols(): DocumentSymbol[];
}

/**
 * UI façade. Implemented by the shell (src/ui/shell.ts) and handed to
 * extensions so they can open files/panels without touching DOM internals.
 */
export interface Workbench {
  showPanel(id: string): void;
  activePanel(): string;
  openFile(path: string, opts?: OpenOptions): Promise<void>;
  closeFile(path: string): void;
  openFiles(): string[];
  activeEditor(): ActiveEditorInfo | null;
  saveAll(): Promise<void>;
  /** full-screen sheet over the UI, returns close() */
  sheet(title: string, build: (el: HTMLElement, close: () => void) => void): () => void;
  /** show docs for a symbol in the docs browser */
  showDocs(query: string): void;
  revealInExplorer(path: string): void;
  runCommand(id: string, ...args: unknown[]): Promise<unknown>;
}

class WorkbenchProxy implements Workbench {
  impl: Workbench | null = null;
  private get w(): Workbench { if (!this.impl) throw new Error('workbench not ready'); return this.impl; }
  showPanel(id: string) { this.w.showPanel(id); }
  activePanel() { return this.w.activePanel(); }
  openFile(p: string, o?: OpenOptions) { return this.w.openFile(p, o); }
  closeFile(p: string) { this.w.closeFile(p); }
  openFiles() { return this.w.openFiles(); }
  activeEditor() { return this.w.activeEditor(); }
  saveAll() { return this.w.saveAll(); }
  sheet(t: string, b: (el: HTMLElement, close: () => void) => void) { return this.w.sheet(t, b); }
  showDocs(q: string) { this.w.showDocs(q); }
  revealInExplorer(p: string) { this.w.revealInExplorer(p); }
  runCommand(id: string, ...a: unknown[]) { return this.w.runCommand(id, ...a); }
}

export const workbench = new WorkbenchProxy();
