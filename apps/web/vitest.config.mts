import { defineConfig } from "vitest/config";

// Unit tests of the web's logic (lib/, and pure functions of components/), in Node: no browser.
export default defineConfig({
  // tsconfig keeps JSX for Next.js to compile; the tests need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["**/node_modules/**", "**/.next/**", "**/.next-dev/**"],
  },
});
