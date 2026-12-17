import { readFile } from "node:fs/promises";
import { messagePreview, translatePreview, type AttachmentType, type Language } from "@messages/shared-types";
import { expect, it } from "vitest";

const file = (type: AttachmentType) => ({ type });

it("describes a message in one line", () => {
  const photo = file("image");
  expect(messagePreview({ text: "Hola", attachments: [photo] })).toBe("Hola");
  expect(messagePreview({ attachments: [photo] })).toBe("📷 Foto");
  expect(messagePreview({ attachments: [photo, photo] })).toBe("📷 2 fotos");
  expect(messagePreview({ attachments: [photo, file("audio")] })).toBe("📎 2 archivos");
  expect(messagePreview({ attachments: [], sticker: { label: "¡Hola!" } })).toBe("Sticker: ¡Hola!");
});

it("turns the stored Spanish line into the other languages, and leaves what people wrote", () => {
  const photo = file("image");
  const messages = [
    { attachments: [photo] },
    { attachments: [photo, photo] },
    { attachments: [photo, file("audio")] },
    { attachments: [{ ...file("audio"), waveform: [1] }] },
    { attachments: [file("document"), file("document")] },
    { attachments: [{ ...file("document"), fileName: "Foto.pdf" }] },
    { attachments: [], deletedAt: "2026-01-01" },
    { attachments: [], sticker: { label: "¡Hola!" } },
    { attachments: [] },
    { text: "Foto", attachments: [] },
  ];
  for (const language of ["es", "en", "pt"] satisfies Language[]) {
    for (const message of messages) {
      expect(translatePreview(messagePreview(message), language)).toBe(messagePreview(message, language));
    }
  }
});

it("names the place or the person, and translates the plain word", () => {
  expect(messagePreview({ attachments: [], location: {} })).toBe("📍 Ubicación");
  expect(messagePreview({ attachments: [], location: { name: "Sede norte" } })).toBe("📍 Sede norte");
  expect(messagePreview({ attachments: [], contact: { name: "Ana" } })).toBe("👤 Ana");
  expect(translatePreview("📍 Ubicación", "en")).toBe("📍 Location");
  expect(translatePreview("📍 Sede norte", "en")).toBe("📍 Sede norte");
});

// The same cases are checked against the Android port (apps/android, `PreviewTest`): change both together.
it("matches the shared fixture the apps are tested against", async () => {
  const fixture = new URL("../../../../packages/shared-types/fixtures/preview.json", import.meta.url);
  const cases = JSON.parse(await readFile(fixture, "utf8")) as {
    message: Parameters<typeof messagePreview>[0];
    expected: Record<Language, string>;
  }[];
  for (const { message, expected } of cases) {
    for (const language of ["es", "en", "pt"] satisfies Language[]) {
      expect(messagePreview(message, language)).toBe(expected[language]);
      expect(translatePreview(expected.es, language)).toBe(expected[language]);
    }
  }
});
