import { describe, expect, it } from "vitest";
import { decodeText, findPeople, splitRows } from "./peopleImport";

const options = { numbersAre: "phone" as const, country: "CO" };

describe("splitRows", () => {
  it("splits Excel's tabs, semicolons and commas, honoring quotes", () => {
    expect(splitRows("a\tb\nc\td")).toEqual([["a", "b"], ["c", "d"]]);
    expect(splitRows("a;b\r\nc;d")).toEqual([["a", "b"], ["c", "d"]]);
    expect(splitRows('"Pérez, Ana",3001234567')).toEqual([["Pérez, Ana", "3001234567"]]);
    expect(splitRows('"say ""hi""",x')).toEqual([['say "hi"', "x"]]);
  });

  it("takes one value per line as a list, not a CSV", () => {
    expect(splitRows("300 123 4567\n\n310 765 4321")).toEqual([["300 123 4567"], ["310 765 4321"]]);
  });
});

describe("findPeople", () => {
  it("reads columns by their titles, in any order", () => {
    const { people, skipped } = findPeople(
      [
        ["Correo", "Nombre", "Celular", "Cédula"],
        ["ana@example.com", "Ana", "300 123 4567", "1.020.304"],
      ],
      options,
    );
    expect(skipped).toBe(0);
    expect(people).toEqual([
      {
        label: "Ana",
        name: "Ana",
        externalId: undefined,
        ids: [
          { type: "email", value: "ana@example.com" },
          { type: "phone", value: "+573001234567" },
          { type: "govId", value: "1.020.304" },
          { type: "govId", value: "1020304" },
        ],
      },
    ]);
  });

  it("recognizes cells by their look without titles, and says some numbers had none", () => {
    const { people, bareNumbers } = findPeople([["Ana Pérez 300 123 4567"], ["+1 415 555 0100"]], options);
    expect(bareNumbers).toBe(true);
    expect(people.map((p) => [p.label, p.ids])).toEqual([
      ["Ana Pérez", [{ type: "phone", value: "+573001234567" }]],
      ["+14155550100", [{ type: "phone", value: "+14155550100" }]],
    ]);
  });

  it("takes bare numbers as documents when told so", () => {
    const { people } = findPeople([["1020304050"]], { ...options, numbersAre: "govId" });
    expect(people[0]!.ids).toEqual([{ type: "govId", value: "1020304050" }]);
  });

  it("keeps the account's own identifier apart, and counts rows that name nobody", () => {
    const rows = [["Código de cliente", "Nombre"], ["C-17", "Ana"], ["", "Luis"]];
    expect(findPeople(rows, options)).toMatchObject({ people: [], skipped: 2 });
    expect(findPeople(rows, { ...options, byExternalId: true }).people).toEqual([
      { label: "Ana", name: "Ana", ids: [], externalId: "C-17" },
    ]);
  });

  it("lists a repeated person once", () => {
    expect(findPeople([["3001234567"], ["300 123 4567"]], options).people).toHaveLength(1);
  });
});

describe("decodeText", () => {
  it("falls back to Windows-1252 when the file is not UTF-8", () => {
    expect(decodeText(new TextEncoder().encode("Peña").buffer as ArrayBuffer)).toBe("Peña");
    expect(decodeText(new Uint8Array([0x50, 0x65, 0xf1, 0x61]).buffer)).toBe("Peña");
  });
});
