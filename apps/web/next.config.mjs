import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  return {
    transpilePackages: ["@messages/shared-types"],
    // The dev server keeps its files apart, so a build (pnpm build, or turbo's
    // ^build before typecheck and test) never overwrites what it is serving.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    // The customers' own door and inbox were joined to the one of everyone; old links and installed apps still use them.
    async redirects() {
      return [
        { source: "/c", destination: "/entrar", permanent: false },
        { source: "/c/conversations", destination: "/conversations", permanent: false },
        { source: "/c/conversations/:id", destination: "/conversations/recibidos/:id", permanent: false },
      ];
    },
  };
}
