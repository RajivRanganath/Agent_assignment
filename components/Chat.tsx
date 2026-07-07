"use client";
import { memo, useState } from "react";
import type { Stream, StreamOrder, UserMessage } from "../lib/store";
export const Chat = memo(function Chat({ streams, streamOrder, userMessages, connected, selectedTarget, send, select }: { streams: Stream[]; streamOrder: StreamOrder; userMessages: UserMessage[]; connected: boolean; selectedTarget?: string; send(text: string): void; select(target: string, seq: number): void }) {
  const [text, setText] = useState("");
  const conversation = [
    ...userMessages.map(message => ({ kind: "user" as const, order: message.order, message })),
    ...streams.map(stream => ({ kind: "stream" as const, order: streamOrder[stream.id] ?? Number.MAX_SAFE_INTEGER, stream }))
  ].sort((a, b) => a.order - b.order);
  return <main className="panel chat-panel"><header><div><span className="eyebrow">Conversation</span><h1>Agent Console</h1></div><span className={`status ${connected ? "online" : ""}`}>{connected ? "Connected" : "Unavailable"}</span></header>
    <div className="messages">{conversation.length === 0 && <div className="empty"><b>Start a resilient agent session.</b><span>Streaming responses, tool activity, and context changes appear here.</span></div>}{conversation.map(item => item.kind === "user" ? <article className="user-message" key={item.message.id}>{item.message.content}</article> : <article className={`message ${selectedTarget === `stream-${item.stream.id}` ? "target-selected" : ""}`} id={`stream-${item.stream.id}`} key={item.stream.id}>{item.stream.parts.map(part => part.kind === "text" ? <span id={part.id} key={part.id} className={`text-part ${selectedTarget === part.id ? "target-selected" : ""}`} onClick={() => select(part.id, part.seqStart)}>{part.text}</span> : <button id={part.id} key={part.id} className={`tool-card ${part.result ? "done" : "waiting"} ${selectedTarget === part.id ? "target-selected" : ""}`} onClick={() => select(part.id, part.seq)}><span className="tool-icon">⌁</span><span><small>{part.result ? "Tool completed" : "Tool running"}</small><b>{part.name}</b><code>{JSON.stringify(part.args, null, 2)}</code>{part.result && <><small>Result</small><code>{JSON.stringify(part.result, null, 2)}</code></>}</span><span className="tool-state">{part.result ? "Done" : "Waiting…"}</span></button>)}{!item.stream.ended && <span className="cursor"/>}</article>)}</div>
    <form className="composer" onSubmit={e => { e.preventDefault(); const value = text.trim(); if (value && connected) { send(value); setText(""); } }}><textarea value={text} onChange={e => setText(e.target.value)} placeholder="Message the agent…" onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) e.currentTarget.form?.requestSubmit(); }}/><button disabled={!connected || !text.trim()}>Send</button></form>
  </main>;
});
