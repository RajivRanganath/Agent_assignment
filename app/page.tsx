"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AgentClient } from "../lib/agent-client";
import { addUserMessage, initialState, reduceEvent, type AppState } from "../lib/store";
import type { ServerEvent } from "../lib/protocol";
import { Chat } from "../components/Chat";
import { ContextInspector } from "../components/ContextInspector";
import { TraceTimeline } from "../components/TraceTimeline";

const WS_URL = process.env.NEXT_PUBLIC_AGENT_WS_URL ?? "ws://localhost:4747/ws";
export default function Page() {
  const [state, setState] = useState<AppState>(initialState); const client = useRef<AgentClient | undefined>(undefined); const queue = useRef<ServerEvent[]>([]); const frame = useRef<number | undefined>(undefined);
  useEffect(() => {
    const flush = () => {
      frame.current = undefined; const events = queue.current.splice(0); if (!events.length) return;
      // A synchronous commit makes the recovery watermark mean DOM-consumed,
      // rather than merely received or queued in React's scheduler.
      flushSync(() => setState(current => events.reduce((next, event) => reduceEvent(next, event), current)));
      const c = client.current; if (!c) return;
      for (const event of events) { c.markDisplayed(event.seq); if (event.type === "TOOL_CALL") c.acknowledge(event.call_id); }
    };
    const instance = new AgentClient(WS_URL, {
      onEvents(events) { queue.current.push(...events); if (frame.current === undefined) frame.current = requestAnimationFrame(flush); },
      onStatus(connection, attempt) { setState(s => ({ ...s, connection, attempt })); },
      onMalformed(raw) { setState(s => ({ ...s, malformed: s.malformed + 1, traces: [...s.traces, { id: `malformed-${s.malformed}`, type: "MALFORMED", label: "Malformed frame ignored", content: raw.slice(0, 500), startedAt: performance.now(), endedAt: performance.now() }] })); },
      onOutgoing() { /* PONG is traced beside its ordered PING in the reducer. */ }
    });
    client.current = instance; instance.start(); return () => { instance.stop(); if (frame.current !== undefined) cancelAnimationFrame(frame.current); client.current = undefined; };
  }, []);
  const selectTrace = useCallback((id: string, target?: string) => { setState(s => ({ ...s, selected: id, selectedTarget: target })); if (target) document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "center" }); }, []);
  const selectChat = useCallback((target: string, seq: number) => { const trace = state.traces.find(t => t.seq === seq || t.target === target); if (trace) { setState(s => ({ ...s, selected: trace.id, selectedTarget: target })); document.getElementById(`trace-${trace.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); } }, [state.traces]);
  const send = useCallback((content: string) => { setState(s => addUserMessage(s, content)); client.current?.sendUser(content); }, []);
  const reconnecting = state.connection === "reconnecting";
  return <div className="app-shell">
    {reconnecting && <div className="reconnect" role="status"><span className="spinner"/>Reconnecting · attempt {state.attempt}</div>}
    <div className="workspace"><Chat streams={state.streams} streamOrder={state.streamOrder} userMessages={state.userMessages} connected={state.connection === "connected"} selectedTarget={state.selectedTarget} send={send} select={selectChat}/><TraceTimeline traces={state.traces} selected={state.selected} select={selectTrace}/><ContextInspector contexts={state.contexts} selectedTarget={state.selectedTarget}/></div>
  </div>;
}
