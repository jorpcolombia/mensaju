import { readFile, readdir } from "node:fs/promises";
import { DOCUMENT_TYPES } from "@messages/shared-types";
import { describe, expect, it } from "vitest";

// The Android app (apps/android) keeps hand-made copies of a few things the server decides. These
// checks run with the API's tests, so a change on one side fails here until the other follows.

const android = new URL("../../../apps/android/app/src/main/", import.meta.url);
const read = (path: string) => readFile(new URL(path, android), "utf8");

describe("android app", () => {
  it("offers the same document types as limits.ts", async () => {
    const source = await read("java/com/mensaju/app/media/DocumentTypes.kt");
    const block = /DOCUMENT_TYPES = mapOf\(([\s\S]*?)\n\)/.exec(source)?.[1];
    expect(block, "DOCUMENT_TYPES not found in DocumentTypes.kt").toBeDefined();
    const kotlin = Object.fromEntries([...block!.matchAll(/"([^"]+)" to "([^"]+)"/g)].map((m) => [m[1], m[2]]));
    expect(kotlin).toEqual(DOCUMENT_TYPES);
  });

  it("has every string in Spanish, English and Portuguese", async () => {
    const names = async (folder: string) => {
      const files = (await readdir(new URL(`res/${folder}/`, android))).filter((file) => file.endsWith(".xml"));
      const xml = (await Promise.all(files.map((file) => read(`res/${folder}/${file}`)))).join("\n");
      return [...xml.matchAll(/<(?:string|plurals|string-array) name="([^"]+)"/g)].map((m) => m[1]).sort();
    };
    const spanish = await names("values");
    expect(await names("values-en")).toEqual(spanish);
    expect(await names("values-pt")).toEqual(spanish);
  });
});
