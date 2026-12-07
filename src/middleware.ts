import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const PROTECTED_PATHS = ["/ingest", "/incidents", "/map", "/trust", "/audit"];
const isProd = process.env.NODE_ENV === "production";

function isProtectedPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PROTECTED_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function buildCspHeader(nonce: string): string {
  return [
    "default-src 'self'",
    isProd
      ? `script-src 'self' 'nonce-${nonce}'`
      : `script-src 'self' 'nonce-${nonce}' 'unsafe-eval'`,
    // Style attributes on UI primitives rely on CSS custom properties
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function withSecurityCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCspHeader(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  if (!isProtectedPath(pathname)) {
    return withSecurityCsp(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  const token = request.cookies.get("cs_access")?.value;
  if (!token) {
    return withSecurityCsp(NextResponse.redirect(new URL("/login", request.url)), csp);
  }

  try {
    const envSecret = process.env.JWT_ACCESS_SECRET?.trim();
    if ((!envSecret || envSecret.length < 32) && isProd) {
      return withSecurityCsp(NextResponse.redirect(new URL("/login", request.url)), csp);
    }
    const secret = new TextEncoder().encode(
      envSecret && envSecret.length >= 32
        ? envSecret
        : "dev-only-insecure-access-secret-replace-in-prod-32bytes"
    );
    await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return withSecurityCsp(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  } catch {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("cs_access");
    return withSecurityCsp(response, csp);
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
