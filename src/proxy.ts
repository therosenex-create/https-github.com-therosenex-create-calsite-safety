import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";
import { legacyRouteHidden } from "./lib/feature-flags";
import { isMarketingPath, isSpanishPath, stripLocalePrefix } from "./lib/locale-path";
import { contentSecurityPolicyFor } from "./lib/security-headers";

const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicyFor(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-search", request.nextUrl.search);
  const path = request.nextUrl.pathname;
  if (isSpanishPath(path) && isMarketingPath(path)) {
    const rewritten = request.nextUrl.clone();
    rewritten.pathname = stripLocalePrefix(path);
    requestHeaders.set("x-pathname", path);
    requestHeaders.set("x-locale", "es");
    const response = NextResponse.rewrite(rewritten, { request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    response.cookies.set("locale", "es", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
    return response;
  }
  if (legacyRouteHidden(path)) {
    const hidden = request.nextUrl.clone();
    hidden.pathname = "/legacy-hidden";
    hidden.search = "";
    const response = NextResponse.rewrite(hidden, { request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  if (path.startsWith("/k/") || path.startsWith("/api/sign/")) {
    response.headers.set("Cache-Control", "no-store");
  }
  if (path.startsWith("/k/") && !request.cookies.get("calsite_device")?.value) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    response.cookies.set("calsite_device", id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|icons/|icon.svg|favicon.ico|sw.js|manifest.webmanifest|offline.html).*)"],
};