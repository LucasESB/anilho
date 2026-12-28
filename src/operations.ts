export type Operation = 'read' | 'write' | 'open' | 'refresh';
export type Failure = {
  kind: Operation;
  error: unknown;
  retry?: () => void;
  cancel: () => void;
  current: () => boolean;
};

// Only reads can be replayed. A failed projection of a committed write
// switches to a separate read, never back to the command.
export class Operations {
  private generation = 0;
  private active?: Operation;
  private abortRead?: () => void;

  get busy() { return !!this.active; }

  cancelRead() {
    if (this.active !== 'read') return false;
    this.reset();
    return true;
  }

  reset() {
    this.generation++;
    this.abortRead?.();
    this.abortRead = undefined;
    this.active = undefined;
  }

  async run<T>(kind: Operation, task: (signal: AbortSignal) => Promise<T>, accept: (value: T) => void,
    loading: (value: boolean) => void, fail: (failure: Failure) => void, refresh: () => void) {
    if (this.active) return;
    const token = ++this.generation;
    this.active = kind;
    const controller = new AbortController();
    if (kind === 'read') this.abortRead = () => controller.abort();
    loading(true);
    const current = () => token === this.generation;
    let resolved = false;
    try {
      const value = await task(controller.signal);
      if (!current()) return;
      resolved = true;
      const applied: unknown = accept(value);
      if (applied instanceof Promise) await applied;
    } catch (error) {
      if (!current()) return;
      this.active = undefined;
      this.abortRead = undefined;
      loading(false);
      if (resolved && kind === 'write') return refresh();
      fail({
        kind, error, current,
        cancel: () => { if (current()) this.reset(); },
        retry: kind === 'write' ? undefined : () => {
          if (current()) void this.run(kind, task, accept, loading, fail, refresh);
        },
      });
      return;
    }
    if (current()) {
      this.active = undefined;
      this.abortRead = undefined;
      loading(false);
    }
  }
}
