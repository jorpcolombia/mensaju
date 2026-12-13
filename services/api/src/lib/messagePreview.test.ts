import { messagePreview, type AttachmentType } from "@messages/shared-types";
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
