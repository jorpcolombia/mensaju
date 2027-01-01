import { describe, expect, it } from "vitest";
import { editPhone } from "./phoneCountries";

const paste = (text: string, country: string) => editPhone("", text, country);

describe("editPhone", () => {
  it("takes the calling code off a pasted number", () => {
    expect(paste("+12125550147", "US")).toEqual({ phone: "2125550147", country: "US" });
    expect(paste(" +1 (212) 555-0147", "US")).toEqual({ phone: "(212) 555-0147", country: "US" });
    expect(paste("0057 300 123 4567", "CO")).toEqual({ phone: "300 123 4567", country: "CO" });
    expect(paste("573001234567", "CO")).toEqual({ phone: "3001234567", country: "CO" });
  });

  it("chooses the country of the pasted number", () => {
    expect(paste("+12125550147", "CO")).toEqual({ phone: "2125550147", country: "US" });
    expect(paste("+573001234567", "US")).toEqual({ phone: "3001234567", country: "CO" });
  });

  it("keeps the chosen country when several share the code", () => {
    expect(paste("+14165550123", "CA")).toEqual({ phone: "4165550123", country: "CA" });
  });

  it("leaves alone local numbers, countries not offered and numbers that would change", () => {
    for (const text of ["2125550147", "+81 90 1234 5678", "+39 06 1234 5678", "+1"]) {
      expect(paste(text, "US")).toEqual({ phone: text, country: "US" });
    }
  });

  it("takes it off when pasted over another number", () => {
    expect(editPhone("+81 90 1234 5678", "+12125550147", "US")).toEqual({ phone: "2125550147", country: "US" });
  });

  it("does not touch what is typed by hand", () => {
    expect(editPhone("+1212555014", "+12125550147", "US")).toEqual({ phone: "+12125550147", country: "US" });
  });
});
