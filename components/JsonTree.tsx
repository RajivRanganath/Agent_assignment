"use client";
import { memo, useState } from "react";
import type { DiffMap } from "../lib/diff";
import type { JsonValue } from "../lib/protocol";

const expandable = (v: JsonValue) => typeof v === "object" && v !== null;
function Node({ name, value, path, diff, depth = 0 }: { name: string; value: JsonValue; path: string; diff: DiffMap; depth?: number }) {
  // Only the root starts open. A wide 500KB snapshot therefore mounts at most
  // one page of children rather than thousands of nested DOM nodes at once.
  const [open, setOpen] = useState(depth < 1); const [limit, setLimit] = useState(100);
  const change = diff.get(path); const entries = expandable(value) ? Object.entries(value) : [];
  return <div className={`json-node ${change ? `diff-${change}` : ""}`}>
    <div className="json-line" style={{ paddingLeft: depth * 14 }}>
      {expandable(value) ? <button className="twisty" onClick={() => setOpen(v => !v)} aria-label={`${open ? "Collapse" : "Expand"} ${name}`}>{open ? "▾" : "▸"}</button> : <span className="twisty" />}
      <span className="json-key">{name}</span>{expandable(value) ? <span className="muted"> {Array.isArray(value) ? `[${value.length}]` : `{${entries.length}}`}</span> : <><span>: </span><span className={`json-${typeof value}`}>{JSON.stringify(value)}</span></>}
      {change && <span className="change-badge">{change}</span>}
    </div>
    {open && entries.slice(0, limit).map(([k, v]) => <Node key={k} name={k} value={v} path={`${path}.${k}`} diff={diff} depth={depth + 1} />)}
    {open && entries.length > limit && <button className="more" onClick={() => setLimit(n => n + 100)}>Show 100 more ({entries.length - limit} hidden)</button>}
  </div>;
}
export const JsonTree = memo(function JsonTree({ value, diff }: { value: JsonValue; diff: DiffMap }) { return <div className="json-tree"><Node name="$" value={value} path="$" diff={diff} /></div>; });
