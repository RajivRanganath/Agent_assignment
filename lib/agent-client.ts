import { parseServerEvent, type ClientEvent, type ServerEvent } from "./protocol";
import { SequenceBuffer } from "./sequence-buffer";

export type ClientHooks = { onEvents(events: ServerEvent[]): void; onStatus(status: "connecting" | "connected" | "reconnecting" | "offline", attempt: number): void; onMalformed(raw: string): void; onOutgoing(event: ClientEvent): void };
export class AgentClient {
  private socket?: WebSocket; private buffer = new SequenceBuffer(); private displayedSeq = 0; private stopped = false; private attempt = 0; private timer?: ReturnType<typeof setTimeout>;
  constructor(private url: string, private hooks: ClientHooks) {}
  start() { this.stopped = false; this.connect(false); }
  stop() { this.stopped = true; clearTimeout(this.timer); this.socket?.close(); this.hooks.onStatus("offline", this.attempt); }
  markDisplayed(seq: number) { this.displayedSeq = Math.max(this.displayedSeq, seq); }
  sendUser(content: string) { this.buffer.reset(); this.displayedSeq = 0; this.send({ type: "USER_MESSAGE", content }); }
  private send(event: ClientEvent) { if (this.socket?.readyState === WebSocket.OPEN) { this.socket.send(JSON.stringify(event)); this.hooks.onOutgoing(event); } }
  private connect(resuming: boolean) {
    this.hooks.onStatus(resuming ? "reconnecting" : "connecting", this.attempt);
    const ws = new WebSocket(this.url); this.socket = ws;
    ws.onopen = () => {
      if (this.socket !== ws) return;
      // RESUME must be the first frame on every replacement connection.
      if (resuming) { this.send({ type: "RESUME", last_seq: this.displayedSeq }); }
      else { this.buffer.reset(); this.displayedSeq = 0; }
      this.attempt = 0; this.hooks.onStatus("connected", 0);
    };
    ws.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (typeof data !== "string") { this.hooks.onMalformed("non-text frame"); return; }
      const event = parseServerEvent(data);
      if (!event) { this.hooks.onMalformed(data); return; }
      // Heartbeats bypass ordering: a missing seq must never cause a timeout.
      if (event.type === "PING") this.send({ type: "PONG", echo: event.challenge });
      const ready = this.buffer.push(event);
      if (ready.length) this.hooks.onEvents(ready);
    };
    const reconnect = () => {
      if (this.stopped || this.socket !== ws) return;
      this.socket = undefined; this.attempt += 1; this.hooks.onStatus("reconnecting", this.attempt);
      const delay = Math.min(10_000, 500 * 2 ** (this.attempt - 1));
      this.timer = setTimeout(() => this.connect(true), delay);
    };
    ws.onerror = () => ws.close(); ws.onclose = reconnect;
  }
  acknowledge(callId: string) { this.send({ type: "TOOL_ACK", call_id: callId }); }
}
