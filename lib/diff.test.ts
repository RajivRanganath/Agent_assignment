import { describe, expect, it } from "vitest";
import { diffJson } from "./diff";
describe("diffJson", () => {
  it("finds nested changes", () => { const d = diffJson({ a: 1, gone: true }, { a: 2, new: "x" }); expect(d.get("$.a")).toBe("changed"); expect(d.get("$.gone")).toBe("removed"); expect(d.get("$.new")).toBe("added"); });
  it("reports array entries without serializing the whole collection", () => {
    const d = diffJson({ rows: [1, 2] }, { rows: [1, 3, 4] });
    expect(d.get("$.rows.1")).toBe("changed");
    expect(d.get("$.rows.2")).toBe("added");
    expect(d.has("$.rows")).toBe(false);
  });
});
