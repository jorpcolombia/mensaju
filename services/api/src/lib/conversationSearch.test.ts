import { describe, expect, it } from "vitest";
import { searchPattern, snippet } from "./conversationSearch.js";

const matches = (query: string, text: string) => new RegExp(searchPattern(query), "i").test(text);

describe("searchPattern", () => {
  it("ignores case and accents in both directions", () => {
    expect(matches("jose", "José Peña")).toBe(true);
    expect(matches("PEÑA", "jose pena")).toBe(true);
    expect(matches("arbol", "ÁRBOL")).toBe(true);
  });

  it("treats special characters as text", () => {
    expect(matches("$5.00 (c/u)", "vale $5.00 (c/u)")).toBe(true);
    expect(matches(".*", "hola")).toBe(false);
    expect(matches("a-b]", "a-b]")).toBe(true);
  });
});

describe("snippet", () => {
  it("keeps the match visible in a long message", () => {
    const text = `${"x".repeat(400)} factura ${"y".repeat(400)}`;
    const cut = snippet(text, searchPattern("factura"));
    expect(cut).toContain("factura");
    expect(cut.length).toBeLessThan(130);
    expect(snippet("corto", searchPattern("cor"))).toBe("corto");
  });
});
