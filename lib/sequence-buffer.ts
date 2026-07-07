import type { ServerEvent } from "./protocol";

/** Orders events globally and makes replay/duplicates idempotent. */
export class SequenceBuffer {
  private pending = new Map<number, ServerEvent>();
  constructor(private committed = 0) {}
  get lastCommitted() { return this.committed; }
  reset() { this.committed = 0; this.pending.clear(); }
  push(event: ServerEvent): ServerEvent[] {
    if (event.seq <= this.committed || this.pending.has(event.seq)) return [];
    this.pending.set(event.seq, event);
    const ready: ServerEvent[] = [];
    while (this.pending.has(this.committed + 1)) {
      const next = this.pending.get(this.committed + 1);
      if (!next) break;
      this.pending.delete(next.seq); this.committed = next.seq; ready.push(next);
    }
    return ready;
  }
}
