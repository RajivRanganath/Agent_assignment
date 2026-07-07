import { describe, expect, it } from "vitest";
import { addUserMessage, initialState, reduceEvent } from "./store";
describe("stream reducer", () => {
  it("preserves text/tool/text boundaries and stacked calls", () => {
    let s = reduceEvent(initialState, { type: "TOKEN", seq: 1, stream_id: "s", text: "before " }, 0);
    s = reduceEvent(s, { type: "TOOL_CALL", seq: 2, stream_id: "s", call_id: "a", tool_name: "first", args: {} }, 1);
    s = reduceEvent(s, { type: "TOOL_CALL", seq: 3, stream_id: "s", call_id: "b", tool_name: "second", args: {} }, 2);
    s = reduceEvent(s, { type: "TOOL_RESULT", seq: 4, stream_id: "s", call_id: "a", result: { ok: true } }, 3);
    s = reduceEvent(s, { type: "TOKEN", seq: 5, stream_id: "s", text: "after" }, 4);
    expect(s.streams[0]?.parts.map(p => p.kind)).toEqual(["text", "tool", "tool", "text"]);
    expect(s.streams[0]?.parts[1]).toMatchObject({ kind: "tool", callId: "a", result: { ok: true } });
  });
  it("interleaves user messages and newly discovered streams", () => {
    let s = addUserMessage(initialState, "first");
    s = reduceEvent(s, { type: "TOKEN", seq: 1, stream_id: "s1", text: "reply" }, 0);
    s = addUserMessage(s, "second");
    s = reduceEvent(s, { type: "TOKEN", seq: 2, stream_id: "s2", text: "reply" }, 1);
    expect(s.userMessages.map(message => message.order)).toEqual([0, 2]);
    expect(s.streamOrder).toEqual({ s1: 1, s2: 3 });
  });
  it("places a PONG trace directly after its PING", () => {
    const s = reduceEvent(initialState, { type: "PING", seq: 1, challenge: "" }, 0);
    expect(s.traces.map(trace => trace.type)).toEqual(["PING", "PONG"]);
    expect(s.traces[1]?.content).toBe("empty challenge");
  });
});
