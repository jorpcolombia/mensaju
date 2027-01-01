import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { clerkFrontendApi, contentSecurityPolicy, newNonce, scriptHash } from "./lib/contentSecurityPolicy";
import { THEME_SCRIPT } from "./lib/theme";

const CSP_HEADER = "Content-Security-Policy-Report-Only";
const clerkHost = clerkFrontendApi(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const themeScriptHash = scriptHash(THEME_SCRIPT);

// The one Clerk app (CLERK_SECRET_KEY / NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY), shared with the API.
// Each page also gets its Content-Security-Policy here: Next.js puts the nonce it finds in the request's
// header on its own inline scripts. The other security headers are in next.config.mjs.
export default clerkMiddleware(async (_auth, request) => {
  const policy = contentSecurityPolicy({
    nonce: newNonce(),
    themeScriptHash: await themeScriptHash,
    clerkHost,
    dev: process.env.NODE_ENV !== "production",
  });
  const headers = new Headers(request.headers);
  headers.set(CSP_HEADER, policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(CSP_HEADER, policy);
  return response;
});

// Pages only: /api is the Express app's, which Next.js never sees, and files (with a dot) need no session.
export const config = {
  matcher: ["/((?!_next|api/|.*\\..*).*)"],
};
