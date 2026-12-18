import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { en } from "./texts/en";
import { enServer } from "./texts/en.server";

/**
 * The browser only gets `texts/en.ts` (and `pt.ts`); `en.server.ts` stays on the server. A text there
 * that a client module shows would appear in Spanish, so this finds the client modules (files marked
 * "use client" and everything they import) and checks which texts each kind of file uses.
 */
const WEB = fileURLToPath(new URL("..", import.meta.url));

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "texts" ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes(".test.") ? [path] : [];
  });
}

const files = ["app", "components", "lib"].flatMap((dir) => sources(join(WEB, dir)));
const code = new Map(files.map((file) => [file, readFileSync(file, "utf8")]));

function resolve(from: string, spec: string): string | undefined {
  const base = join(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find(
    (candidate) => code.has(candidate) && existsSync(candidate),
  );
}

const IMPORTS = /(?:from\s+|import\s*\(\s*|import\s+)"(\.[^"]+)"/g;
const client = new Set(files.filter((file) => /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(code.get(file)!)));
for (const pending = [...client]; pending.length; ) {
  const file = pending.pop()!;
  for (const [, spec] of code.get(file)!.matchAll(IMPORTS)) {
    const target = resolve(file, spec!);
    if (target && !client.has(target)) {
      client.add(target);
      pending.push(target);
    }
  }
}

/** The files that write a text, as a string literal. */
const usedIn = (text: string) => {
  const literal = JSON.stringify(text);
  return files.filter((file) => code.get(file)!.includes(literal));
};
const name = (file: string) => relative(WEB, file).replaceAll("\\", "/");

describe("dictionaries", () => {
  it("finds the client modules", () => {
    expect(client.has(join(WEB, "components", "Thread.tsx"))).toBe(true);
    expect(client.has(join(WEB, "components", "ApiDocs.tsx"))).toBe(false);
  });

  it("keep the texts of client modules in the browser's dictionary", () => {
    const wrong = Object.keys(enServer).flatMap((text) =>
      usedIn(text)
        .filter((file) => client.has(file))
        .map((file) => `${text} (${name(file)})`),
    );
    expect(wrong, "move these from en.server.ts/pt.server.ts to en.ts/pt.ts").toEqual([]);
  });

  it("leave out of it the texts only server components show", () => {
    const serverOnly = Object.keys(en).filter((text) => {
      const files = usedIn(text);
      return files.length > 0 && files.every((file) => !client.has(file));
    });
    expect(serverOnly, "move these from en.ts/pt.ts to en.server.ts/pt.server.ts").toEqual([]);
  });

  it("have no text in both", () => {
    expect(Object.keys(enServer).filter((text) => text in en)).toEqual([]);
  });
});
