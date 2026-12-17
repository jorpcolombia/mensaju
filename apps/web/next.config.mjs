import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  return {
    transpilePackages: ["@messages/shared-types"],
    // The dev server keeps its files apart, so a build (pnpm build, or turbo's
    // ^build before typecheck and test) never overwrites what it is serving.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    // Routes are in English; these addresses were in Spanish, or belonged to the customers' own door
    // and inbox, and old links, sent notifications and installed apps still use them.
    async redirects() {
      const moved = [
        ["/c", "/login"],
        ["/entrar", "/login"],
        ["/c/conversations", "/conversations"],
        ["/c/conversations/:id", "/conversations/received/:id"],
        ["/conversations/recibidos/:id", "/conversations/received/:id"],
        ["/conversations/difusion", "/conversations/broadcasts"],
        ["/conversations/difusion/:id", "/conversations/broadcasts/:id"],
        ["/conversations/telefono", "/conversations/phone"],
        ["/c/cuenta", "/account"],
        ["/documentacion", "/docs"],
        ["/panel/organizations/:id/api", "/docs"],
        ["/precios", "/pricing"],
        ["/privacidad", "/privacy"],
        ["/terminos", "/terms"],
      ];
      return moved.map(([source, destination]) => ({ source, destination, permanent: true }));
    },
  };
}
