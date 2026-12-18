import { describe, expect, it } from "vitest";
import { allApproved, restrictedTerms } from "./restrictedNames.js";

describe("restrictedTerms", () => {
  it("finds brands however they are written", () => {
    expect(restrictedTerms("Bancolombia")).toEqual(["Bancolombia"]);
    expect(restrictedTerms("BANCOLOMBIA Soporte")).toContain("Bancolombia");
    expect(restrictedTerms("bancolombia-oficial")).toContain("Bancolombia");
    expect(restrictedTerms("bancolombiaoficial")).toContain("Bancolombia");
    expect(restrictedTerms("B4nc0l0mb1a")).toContain("Bancolombia");
    expect(restrictedTerms("Mercado-Libre Ofertas")).toContain("Mercado Libre");
    expect(restrictedTerms("mercadolibre")).toContain("Mercado Libre");
    expect(restrictedTerms("Coca Cola Femsa")).toContain("Coca-Cola");
    expect(restrictedTerms("Olimpica")).toContain("Olímpica");
    expect(restrictedTerms("Tiendas D1")).toContain("D1");
    expect(restrictedTerms("Soporte WhatsApp")).toContain("WhatsApp");
    expect(restrictedTerms("mensaju")).toContain("Mensaju");
  });

  it("finds insults as words, with plurals and stretched letters", () => {
    expect(restrictedTerms("puta")).toEqual(["puta"]);
    expect(restrictedTerms("Los Puuutos")).toContain("puto");
    expect(restrictedTerms("hijueputa store")).toContain("hijueputa");
    expect(restrictedTerms("hijodeputa")).toContain("hijo de puta");
    expect(restrictedTerms("Malparidos SAS")).toContain("malparido");
    expect(restrictedTerms("caralho")).toContain("caralho");
    expect(restrictedTerms("Fuck This")).toContain("fuck");
  });

  it("leaves ordinary names alone", () => {
    for (const name of [
      "Clínica Norte",
      "Computadora Express",
      "Panadería La Espiga",
      "acme-soporte",
      "Disputa Legal Abogados",
      "Amazonas Viajes",
      "Declaro Contadores",
      "Ferretería El Tornillo",
      "Escuela de Música",
      "Inmobiliaria Santander Bienes",
    ]) {
      expect(restrictedTerms(name), name).toEqual([]);
    }
  });
});

describe("allApproved", () => {
  it("compares the terms simplified", () => {
    expect(allApproved(["Olímpica"], ["olimpica"])).toBe(true);
    expect(allApproved(["Bancolombia", "Nequi"], ["Bancolombia"])).toBe(false);
    expect(allApproved([], undefined)).toBe(true);
  });
});
