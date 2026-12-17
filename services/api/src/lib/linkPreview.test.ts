import { describe, expect, it } from "vitest";
import { firstLink, summarizePage } from "./linkPreview.js";

describe("firstLink", () => {
  it("finds the first address and leaves the sentence's end out", () => {
    expect(firstLink("mira https://example.com/a?b=1. y luego")).toBe("https://example.com/a?b=1");
    expect(firstLink("en www.example.com, ok")).toBe("https://www.example.com/");
    expect(firstLink("sin enlaces")).toBeNull();
    expect(firstLink(undefined)).toBeNull();
  });
});

describe("summarizePage", () => {
  it("prefers Open Graph and resolves the picture against the page", () => {
    const html = `<html><head><title>Plain &amp; simple</title>
      <meta property="og:title" content="Tienda &#233;xito">
      <meta name="description" content="Lo mejor">
      <meta content="/img/a.png" property="og:image">
      </head><body><meta property="og:title" content="no"></body></html>`;
    expect(summarizePage(html, "https://shop.example.com/p/1")).toEqual({
      title: "Tienda éxito",
      description: "Lo mejor",
      siteName: undefined,
      image: "https://shop.example.com/img/a.png",
    });
  });

  it("falls back to the <title>", () => {
    expect(summarizePage("<head><title> Hola\n mundo </title></head>", "https://a.co").title).toBe("Hola mundo");
  });
});
