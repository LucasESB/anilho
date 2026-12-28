export class DraftWrites {
  private next?: () => Promise<void>;
  private pending?: Promise<boolean>;
  private saved = true;

  submit(write: () => Promise<void>) {
    this.next = write;
    return this.pending ??= this.drain();
  }

  wait() {
    return this.pending ?? Promise.resolve(this.saved);
  }

  private async drain() {
    let saved = true;
    while (this.next) {
      const write = this.next;
      this.next = undefined;
      try {
        await Promise.resolve().then(write);
        saved = true;
      } catch {
        saved = false;
      }
    }
    this.saved = saved;
    this.pending = undefined;
    return saved;
  }
}
