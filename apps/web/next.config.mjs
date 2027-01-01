import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  const production = phase !== PHASE_DEVELOPMENT_SERVER;
  return {
    poweredByHeader: false,
    transpilePackages: ["@messages/shared-types"],
    // The dev server keeps its files apart, so a build (pnpm build, or turbo's
    // ^build before typecheck and test) never overwrites what it is serving.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    // Routes are in English; these addresses were in Spanish, or belonged to the customers' own door
    // and inbox, and old links, sent notifications and installed apps still use them.
    // Every page. The Content-Security-Policy is built per request in middleware.ts (it needs a nonce).
    async headers() {
      const security = [
        // No site may show these pages in a frame (clickjacking); frame-ancestors is the modern form.
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Voice notes, photos and locations need the microphone, camera and position; nothing else does.
        {
          key: "Permissions-Policy",
          value:
            "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), serial=(), hid=(), " +
            "bluetooth=(), midi=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()",
        },
        ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
      ];
      return [{ source: "/:path*", headers: security }];
    },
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
