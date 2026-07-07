import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentClient } from "./agent-client";
import type { ClientEvent, ServerEvent } from "./protocol";

class FakeWebSocket {
  static readonly OPEN = 1;
  static instances: FakeWebSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(readonly url: string) { FakeWebSocket.instances.push(this); }
  send(value: string) { this.sent.push(value); }
  close() { this.readyState = 3; }
  open() { this.readyState = FakeWebSocket.OPEN; this.onopen?.(new Event("open")); }
  message(value: unknown) { this.onmessage?.({ data: value } as MessageEvent<unknown>); }
  disconnect() { this.readyState = 3; this.onclose?.(new Event("close") as CloseEvent); }
}

describe("AgentClient", () => {
  beforeEach(() => { vi.useFakeTimers(); FakeWebSocket.instances = []; vi.stubGlobal("WebSocket", FakeWebSocket); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("answers even an empty heartbeat challenge verbatim", () => {
    const outgoing: ClientEvent[] = []; const received: ServerEvent[] = [];
    const client = new AgentClient("ws://test", { onEvents: events => received.push(...events), onStatus: () => undefined, onMalformed: () => undefined, onOutgoing: event => outgoing.push(event) });
    client.start(); const socket = FakeWebSocket.instances[0]; socket?.open();
    socket?.message(JSON.stringify({ type: "PING", seq: 1, challenge: "" }));
    expect(socket?.sent.map(value => JSON.parse(value) as unknown)).toEqual([{ type: "PONG", echo: "" }]);
    expect(outgoing).toEqual([{ type: "PONG", echo: "" }]);
    expect(received.map(event => event.seq)).toEqual([1]);
    client.stop();
  });

  it("uses backoff and makes RESUME the first replacement frame", () => {
    const statuses: string[] = [];
    const client = new AgentClient("ws://test", { onEvents: () => undefined, onStatus: (status, attempt) => statuses.push(`${status}:${attempt}`), onMalformed: () => undefined, onOutgoing: () => undefined });
    client.start(); const first = FakeWebSocket.instances[0]; first?.open(); client.markDisplayed(7); first?.disconnect();
    vi.advanceTimersByTime(499); expect(FakeWebSocket.instances).toHaveLength(1);
    vi.advanceTimersByTime(1); const replacement = FakeWebSocket.instances[1]; replacement?.open();
    expect(replacement?.sent.map(value => JSON.parse(value) as unknown)).toEqual([{ type: "RESUME", last_seq: 7 }]);
    expect(statuses).toContain("reconnecting:1");
    client.stop();
  });
});
