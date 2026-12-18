import { describe, expect, it } from "vitest";
import { missingInProduction, REQUIRED_IN_PRODUCTION } from "./env.js";

describe("missingInProduction", () => {
  const all = Object.fromEntries(REQUIRED_IN_PRODUCTION.map((name) => [name, "x"]));

  it("asks for nothing outside production", () => {
    expect(missingInProduction({ NODE_ENV: "development" })).toEqual([]);
    expect(missingInProduction({})).toEqual([]);
  });

  it("names every required variable production lacks, blank ones included", () => {
    expect(missingInProduction({ NODE_ENV: "production", ...all })).toEqual([]);
    expect(missingInProduction({ NODE_ENV: "production", ...all, CUSTOMER_JWT_SECRET: " ", S3_BUCKET: undefined })).toEqual([
      "CUSTOMER_JWT_SECRET",
      "S3_BUCKET",
    ]);
  });
});
