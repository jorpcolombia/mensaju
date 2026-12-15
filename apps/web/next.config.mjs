import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  return {
    transpilePackages: ["@messages/shared-types"],
    // The dev server keeps its files apart, so a build (pnpm build, or turbo's
    // ^build before typecheck and test) never overwrites what it is serving.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
  };
}
