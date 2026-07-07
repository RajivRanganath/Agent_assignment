import type { JsonObject, JsonValue, ServerEvent } from "./protocol";

export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "offline";
export type TextPart = { kind: "text"; id: string; seqStart: number; seqEnd: number; text: string; tokens: number };
export type ToolPart = { kind: "tool"; id: string; seq: number; callId: string; name: string; args: JsonObject; result?: JsonObject };
export type Stream = { id: string; parts: (TextPart | ToolPart)[]; ended: boolean };
export type UserMessage = { id: string; content: string; order: number };
export type StreamOrder = Record<string, number>;
export type Snapshot = { seq: number; data: JsonValue };
export type Trace = { id: string; type: ServerEvent["type"] | "PONG" | "MALFORMED"; seq?: number; label: string; content: string; target?: string; callId?: string; count?: number; startedAt: number; endedAt: number };
export type AppState = { connection: ConnectionStatus; attempt: number; streams: Stream[]; streamOrder: StreamOrder; userMessages: UserMessage[]; nextOrder: number; contexts: Record<string, Snapshot[]>; traces: Trace[]; selected?: string; selectedTarget?: string; malformed: number };
export const initialState: AppState = { connection: "connecting", attempt: 0, streams: [], streamOrder: {}, userMessages: [], nextOrder: 0, contexts: {}, traces: [], malformed: 0 };

function traceFor(event: ServerEvent, now: number): Trace {
  const base = { id: `seq-${event.seq}`, type: event.type, seq: event.seq, startedAt: now, endedAt: now };
  switch (event.type) {
    case "TOKEN": return { ...base, label: "Streamed 1 token", content: event.text, target: `text-${event.stream_id}-${event.seq}`, count: 1 };
    case "TOOL_CALL": return { ...base, label: `${event.tool_name} called`, content: JSON.stringify(event.args), target: `tool-${event.call_id}`, callId: event.call_id };
    case "TOOL_RESULT": return { ...base, label: `${event.call_id} returned`, content: JSON.stringify(event.result), target: `tool-${event.call_id}`, callId: event.call_id };
    case "CONTEXT_SNAPSHOT": return { ...base, label: `Context ${event.context_id}`, content: `${JSON.stringify(event.data).length.toLocaleString()} bytes`, target: `context-${event.context_id}` };
    case "PING": return { ...base, label: event.challenge ? "Heartbeat" : "Corrupt heartbeat handled", content: event.challenge || "empty challenge" };
    case "STREAM_END": return { ...base, label: `Stream ${event.stream_id} ended`, content: "Complete", target: `stream-${event.stream_id}` };
    case "ERROR": return { ...base, label: `${event.code}: ${event.message}`, content: event.message };
  }
}

export function reduceEvent(state: AppState, event: ServerEvent, now = performance.now()): AppState {
  let streams = state.streams;
  let streamOrder = state.streamOrder;
  let nextOrder = state.nextOrder;
  let contexts = state.contexts;
  const idx = "stream_id" in event ? streams.findIndex(s => s.id === event.stream_id) : -1;
  if ("stream_id" in event && streamOrder[event.stream_id] === undefined) {
    streamOrder = { ...streamOrder, [event.stream_id]: nextOrder };
    nextOrder += 1;
  }
  if (event.type === "TOKEN") {
    const stream: Stream = idx < 0 ? { id: event.stream_id, parts: [], ended: false } : streams[idx];
    const parts = [...stream.parts]; const last = parts.at(-1);
    if (last?.kind === "text") parts[parts.length - 1] = { ...last, text: last.text + event.text, seqEnd: event.seq, tokens: last.tokens + 1 };
    else parts.push({ kind: "text", id: `text-${event.stream_id}-${event.seq}`, seqStart: event.seq, seqEnd: event.seq, text: event.text, tokens: 1 });
    const next = { ...stream, parts }; streams = idx < 0 ? [...streams, next] : streams.map((s, i) => i === idx ? next : s);
  } else if (event.type === "TOOL_CALL") {
    const stream: Stream = idx < 0 ? { id: event.stream_id, parts: [], ended: false } : streams[idx];
    const next = { ...stream, parts: [...stream.parts, { kind: "tool" as const, id: `tool-${event.call_id}`, seq: event.seq, callId: event.call_id, name: event.tool_name, args: event.args }] };
    streams = idx < 0 ? [...streams, next] : streams.map((s, i) => i === idx ? next : s);
  } else if (event.type === "TOOL_RESULT") {
    streams = streams.map(s => ({ ...s, parts: s.parts.map(p => p.kind === "tool" && p.callId === event.call_id ? { ...p, result: event.result } : p) }));
  } else if (event.type === "STREAM_END") {
    streams = streams.map(s => s.id === event.stream_id ? { ...s, ended: true } : s);
  } else if (event.type === "CONTEXT_SNAPSHOT") {
    contexts = { ...contexts, [event.context_id]: [...(contexts[event.context_id] ?? []), { seq: event.seq, data: event.data }] };
  }
  const nextTrace = traceFor(event, now);
  const prior = state.traces.at(-1);
  let traces: Trace[];
  if (event.type === "TOKEN" && prior?.type === "TOKEN" && idx >= -1 && prior.target?.startsWith(`text-${event.stream_id}-`)) {
    const merged = { ...prior, label: `Streamed ${(prior.count ?? 1) + 1} tokens`, content: prior.content + event.text, count: (prior.count ?? 1) + 1, endedAt: now };
    traces = [...state.traces.slice(0, -1), merged];
  } else traces = [...state.traces, nextTrace];
  if (event.type === "PING") {
    traces = [...traces, { id: `pong-${event.seq}`, type: "PONG", label: "PONG sent", content: event.challenge || "empty challenge", startedAt: now, endedAt: now }];
  }
  return { ...state, streams, streamOrder, nextOrder, contexts, traces };
}

export function addUserMessage(state: AppState, content: string): AppState {
  const message = { id: `user-${state.nextOrder}`, content, order: state.nextOrder };
  return { ...state, userMessages: [...state.userMessages, message], nextOrder: state.nextOrder + 1 };
}
