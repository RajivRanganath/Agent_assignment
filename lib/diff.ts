import type { JsonValue } from "./protocol";
export type Change = "added" | "removed" | "changed";
export type DiffMap = Map<string, Change>;
const isObj = (v: JsonValue): v is { [k: string]: JsonValue } => typeof v === "object" && v !== null && !Array.isArray(v);
export function diffJson(before: JsonValue | undefined, after: JsonValue): DiffMap {
  const out: DiffMap = new Map();
  const walk = (a: JsonValue | undefined, b: JsonValue | undefined, path: string) => {
    if (a === undefined) { out.set(path, "added"); return; }
    if (b === undefined) { out.set(path, "removed"); return; }
    if (isObj(a) && isObj(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], path ? `${path}.${k}` : k);
    } else if (Array.isArray(a) && Array.isArray(b)) {
      const length = Math.max(a.length, b.length);
      for (let index = 0; index < length; index += 1) walk(a[index], b[index], `${path}.${index}`);
    } else if (!Object.is(a, b)) out.set(path, "changed");
  };
  walk(before, after, "$"); return out;
}
