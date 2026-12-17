import { describe, expect, it } from "vitest";
import { isOpen, localTime, toAutoReplies } from "./autoReplies.js";

describe("business hours", () => {
  // Monday 15 June 2026, 14:30 UTC = 09:30 in Bogotá.
  const monday = new Date("2026-06-15T14:30:00Z");

  it("reads the weekday and time in the account's zone", () => {
    expect(localTime(monday, "America/Bogota")).toEqual({ day: 1, time: "09:30" });
    expect(localTime(monday, "Asia/Tokyo")).toEqual({ day: 1, time: "23:30" });
  });

  it("is open only inside a stretch of that day, the end left out", () => {
    const hours = [{ day: 1, from: "08:00", to: "09:30" }];
    expect(isOpen(hours, "America/Bogota", new Date("2026-06-15T14:29:00Z"))).toBe(true);
    expect(isOpen(hours, "America/Bogota", monday)).toBe(false);
    expect(isOpen([{ day: 2, from: "08:00", to: "18:00" }], "America/Bogota", monday)).toBe(false);
    expect(isOpen([], "America/Bogota", monday)).toBe(false);
  });

  it("fills in what was never set", () => {
    expect(toAutoReplies(undefined)).toEqual({
      greeting: { enabled: false, text: "" },
      away: { enabled: false, text: "" },
      hours: [],
    });
  });
});
