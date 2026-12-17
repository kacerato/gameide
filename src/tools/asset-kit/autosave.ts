/** Serial, debounced writes. A revision becomes clean only after the write succeeds. */
export class AutoSaver {
  private timer: number | undefined;
  private revision = 0;
  private written = 0;
  private busy?: { revision: number; done: Promise<void> };
  private closed = false;
  onSaved?: () => void;
  private static live = new Set<AutoSaver>();
  private static hooked = false;

  constructor(private save: () => Promise<void>, private ms = 700, private onError?: (e: unknown) => void) {
    AutoSaver.live.add(this);
    if (!AutoSaver.hooked) {
      AutoSaver.hooked = true;
      const all = () => { for (const s of AutoSaver.live) void s.flush(); };
      window.addEventListener('pagehide', all);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') all(); });
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    AutoSaver.live.delete(this);
    // Wait for an active write, then give any still-pending revision one last attempt.
    await this.busy?.done;
    await this.flush();
  }

  touch(): void {
    if (this.closed) return;
    this.revision++;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), this.ms);
  }

  get dirty(): boolean { return this.revision !== this.written; }

  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.busy) {
      const active = this.busy;
      await active.done;
      if (this.revision !== active.revision && this.dirty) await this.flush();
      return;
    }
    if (!this.dirty) return;
    const revision = this.revision;
    const done = Promise.resolve().then(() => this.save()).then(() => {
      this.written = revision;
      if (!this.dirty) this.onSaved?.();
    }, (e) => {
      // Preserve the revision on failure. A later flush can retry without another edit.
      this.onError?.(e);
      console.error(e);
    }).finally(() => { this.busy = undefined; });
    this.busy = { revision, done };
    await done;
  }
}
