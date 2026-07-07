import { describe, expect, it } from "vitest";
import { SequenceBuffer } from "./sequence-buffer";
import type { ServerEvent } from "./protocol";
const token = (seq: number): ServerEvent => ({ type: "TOKEN", seq, text: String(seq), stream_id: "s" });
describe("SequenceBuffer", () => {
  it("emits ordered events", () => { const b = new SequenceBuffer(); expect(b.push(token(2))).toEqual([]); expect(b.push(token(1)).map(x => x.seq)).toEqual([1, 2]); });
  it("deduplicates pending and committed events", () => { const b = new SequenceBuffer(); b.push(token(2)); expect(b.push(token(2))).toEqual([]); b.push(token(1)); expect(b.push(token(1))).toEqual([]); });
  it("handles fully reversed input", () => { const b = new SequenceBuffer(); [4,3,2].forEach(n => b.push(token(n))); expect(b.push(token(1)).map(x => x.seq)).toEqual([1,2,3,4]); });
  it("supports a resumed baseline", () => { const b = new SequenceBuffer(8); expect(b.push(token(9)).map(x => x.seq)).toEqual([9]); });
});
