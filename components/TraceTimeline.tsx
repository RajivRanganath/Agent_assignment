"use client";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Trace } from "../lib/store";
const TYPES = ["TOKEN","TOOL_CALL","TOOL_RESULT","CONTEXT_SNAPSHOT","PING","PONG","STREAM_END","ERROR","MALFORMED"] as const;
export const TraceTimeline = memo(function TraceTimeline({ traces, selected, select }: { traces: Trace[]; selected?: string; select(id: string, target?: string): void }) {
  const [open, setOpen] = useState(true); const [query, setQuery] = useState(""); const [type, setType] = useState("ALL"); const deferred = useDeferredValue(query); const end = useRef<HTMLDivElement>(null); const userScrolled = useRef(false);
  const filtered = useMemo(() => traces.filter(t => (type === "ALL" || t.type === type) && `${t.label} ${t.content}`.toLowerCase().includes(deferred.toLowerCase())), [traces, type, deferred]);
  useEffect(() => { if (!userScrolled.current) end.current?.scrollIntoView({ block: "nearest" }); }, [filtered.length, filtered.at(-1)?.content]);
  return <aside className={`panel trace-panel ${open ? "" : "collapsed"}`}><header><div><span className="eyebrow">Protocol</span><h2>Agent trace</h2></div><button onClick={() => setOpen(v => !v)}>{open ? "Hide" : "Show"}</button></header>{open && <>
    <div className="filters"><input placeholder="Search events" value={query} onChange={e => setQuery(e.target.value)}/><select value={type} onChange={e => setType(e.target.value)}><option>ALL</option>{TYPES.map(t => <option key={t}>{t}</option>)}</select></div>
    <div className="trace-list" onScroll={e => { const el = e.currentTarget; userScrolled.current = el.scrollHeight - el.scrollTop - el.clientHeight > 50; }}>
      {filtered.map(t => <TraceRow key={t.id} trace={t} active={selected === t.id} onClick={() => select(t.id, t.target)}/>)}<div ref={end}/>
    </div></> }</aside>;
});
const TraceRow = memo(function TraceRow({ trace: t, active, onClick }: { trace: Trace; active: boolean; onClick(): void }) {
  const [expanded, setExpanded] = useState(false); const duration = Math.max(0, t.endedAt - t.startedAt);
  return <button id={`trace-${t.id}`} className={`trace-row type-${t.type} ${t.callId ? "tool-linked" : ""} ${active ? "selected" : ""}`} onClick={() => { setExpanded(v => !v); onClick(); }}><span className="trace-dot"/><span className="trace-main"><b>{t.label}{t.type === "TOKEN" ? ` (${(duration / 1000).toFixed(1)}s)` : ""}</b><small>{t.type}{t.seq !== undefined ? ` · seq ${t.seq}` : ""}{t.callId ? ` · ${t.callId}` : ""}</small>{expanded && <code>{t.content}</code>}</span></button>;
});
