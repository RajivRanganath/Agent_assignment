export type ServerEvent =
  | { type: "TOKEN"; seq: number; text: string; stream_id: string }
  | { type: "TOOL_CALL"; seq: number; call_id: string; tool_name: string; args: JsonObject; stream_id: string }
  | { type: "TOOL_RESULT"; seq: number; call_id: string; result: JsonObject; stream_id: string }
  | { type: "CONTEXT_SNAPSHOT"; seq: number; context_id: string; data: JsonValue }
  | { type: "PING"; seq: number; challenge: string }
  | { type: "STREAM_END"; seq: number; stream_id: string }
  | { type: "ERROR"; seq: number; code: string; message: string };
export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export type JsonObject = { [key: string]: JsonValue };
export type ClientEvent = { type: "USER_MESSAGE"; content: string } | { type: "PONG"; echo: string } | { type: "RESUME"; last_seq: number } | { type: "TOOL_ACK"; call_id: string };

const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const jsonValue = (v: unknown): v is JsonValue => v === null || ["string", "number", "boolean"].includes(typeof v) || (Array.isArray(v) && v.every(jsonValue)) || (object(v) && Object.values(v).every(jsonValue));
export function parseServerEvent(raw: string): ServerEvent | null {
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return null; }
  if (!object(v) || typeof v.type !== "string" || !Number.isSafeInteger(v.seq) || (v.seq as number) < 0) return null;
  const seq = v.seq as number;
  switch (v.type) {
    case "TOKEN": return typeof v.text === "string" && typeof v.stream_id === "string" ? { type: v.type, seq, text: v.text, stream_id: v.stream_id } : null;
    case "TOOL_CALL": return typeof v.call_id === "string" && typeof v.tool_name === "string" && object(v.args) && jsonValue(v.args) && typeof v.stream_id === "string" ? { type: v.type, seq, call_id: v.call_id, tool_name: v.tool_name, args: v.args, stream_id: v.stream_id } : null;
    case "TOOL_RESULT": return typeof v.call_id === "string" && object(v.result) && jsonValue(v.result) && typeof v.stream_id === "string" ? { type: v.type, seq, call_id: v.call_id, result: v.result, stream_id: v.stream_id } : null;
    case "CONTEXT_SNAPSHOT": return typeof v.context_id === "string" && jsonValue(v.data) ? { type: v.type, seq, context_id: v.context_id, data: v.data } : null;
    case "PING": return typeof v.challenge === "string" ? { type: v.type, seq, challenge: v.challenge } : null;
    case "STREAM_END": return typeof v.stream_id === "string" ? { type: v.type, seq, stream_id: v.stream_id } : null;
    case "ERROR": return typeof v.code === "string" && typeof v.message === "string" ? { type: v.type, seq, code: v.code, message: v.message } : null;
    default: return null;
  }
}
