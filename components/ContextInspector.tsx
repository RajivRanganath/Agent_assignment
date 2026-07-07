"use client";
import { memo, useMemo, useState } from "react";
import { diffJson } from "../lib/diff";
import type { Snapshot } from "../lib/store";
import { JsonTree } from "./JsonTree";
export const ContextInspector = memo(function ContextInspector({ contexts, selectedTarget }: { contexts: Record<string, Snapshot[]>; selectedTarget?: string }) {
  const ids = Object.keys(contexts); const [chosen, setChosen] = useState<string>(); const id = chosen && contexts[chosen] ? chosen : ids[0];
  const history = id ? contexts[id] : []; const [position, setPosition] = useState<number>(-1); const index = position < 0 || position >= history.length ? history.length - 1 : position;
  const current = history[index]; const previous = history[index - 1];
  const diff = useMemo(() => current ? diffJson(previous?.data, current.data) : new Map(), [current, previous]);
  const target = id ? `context-${id}` : undefined;
  return <section className={`panel context-panel ${target && selectedTarget === target ? "target-selected" : ""}`} id={target}>
    <header><div><span className="eyebrow">Live state</span><h2>Context inspector</h2></div>{ids.length > 0 && <select value={id} onChange={e => { setChosen(e.target.value); setPosition(-1); }}>{ids.map(x => <option key={x}>{x}</option>)}</select>}</header>
    {!current ? <div className="empty">Context snapshots will appear here.</div> : <>
      <div className="scrubber"><button disabled={index === 0} onClick={() => setPosition(Math.max(0, index - 1))}>←</button><input aria-label="Snapshot history" type="range" min="0" max={history.length - 1} value={index} onChange={e => setPosition(Number(e.target.value))}/><button disabled={index === history.length - 1} onClick={() => setPosition(Math.min(history.length - 1, index + 1))}>→</button><span>{index + 1}/{history.length} · seq {current.seq}</span></div>
      <div className="diff-legend"><span className="added">added</span><span className="changed">changed</span><span className="removed">removed</span><b>{diff.size} changes</b></div>
      {[...diff].some(([, change]) => change === "removed") && <div className="removed-paths">Removed: {[...diff].filter(([, change]) => change === "removed").map(([path]) => <code key={path}>{path}</code>)}</div>}
      <JsonTree value={current.data} diff={diff}/>
    </>}
  </section>;
});
