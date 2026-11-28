import { describe, expect, it } from "vitest";
import { canonicalize, sortKeys } from "./canonical";

describe("canonical JSON", () => {
  it("sorts object keys recursively", () => {
    const value = { b: 1, a: { d: 2, c: 3 } };
    expect(canonicalize(value)).toBe('{"a":{"c":3,"d":2},"b":1}');
    expect(sortKeys({ z: 1, a: 2 })).toEqual({ a: 2, z: 1 });
  });

  it("omits undefined and keeps null", () => {
    expect(canonicalize({ a: undefined, b: null })).toBe('{"b":null}');
  });

  it("keeps array order", () => {
    expect(canonicalize({ list: [2, 1] })).toBe('{"list":[2,1]}');
  });

  it("rejects prototype keys", () => {
    const sneaky = { b: 1, ["__proto__"]: { x: 1 } };
    expect(() => canonicalize(sneaky)).toThrow(/prototype/);
    expect(() => canonicalize({ constructor: { name: "Object" } })).toThrow(/prototype/);
  });
});
