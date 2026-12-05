import crypto from "crypto";
import argon2 from "argon2";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { AppError } from "./errors";

export type UserRole = "OPERATOR" | "SUPERVISOR" | "AUDITOR" | "ADMIN";

export const ACCESS_COOKIE = "cs_access";
export const REFRESH_COOKIE = "cs_refresh";
export const CSRF_COOKIE = "cs_csrf";

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 7;

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  full_name: string;
  preferred_locale: string;
}

function getAccessSecret(): Uint8Array {
  const secret = process.env.JWT_ACCESS_SECRET?.trim();
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_ACCESS_SECRET must be set to at least 32 characters in production.");
    }
    return new TextEncoder().encode("dev-only-insecure-access-secret-replace-in-prod-32bytes");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function signAccessJwt(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    role: payload.role,
    full_name: payload.full_name,
    preferred_locale: payload.preferred_locale,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(getAccessSecret());
}

export async function verifyAccessJwt(token: string): Promise<AccessTokenPayload> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecret());
    if (!payload.sub || !payload.role || !payload.email) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid authentication token.");
    }
    return {
      sub: String(payload.sub),
      email: String(payload.email),
      role: String(payload.role) as UserRole,
      full_name: String(payload.full_name ?? ""),
      preferred_locale: String(payload.preferred_locale ?? "en"),
    };
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required or session expired.");
  }
}

export async function issueSessionCookies(
  response: NextResponse,
  user: {
    id: string;
    email: string;
    role: string;
    fullName: string;
    preferredLocale: string;
  }
): Promise<string> {
  const accessToken = await signAccessJwt({
    sub: user.id,
    email: user.email,
    role: user.role as UserRole,
    full_name: user.fullName,
    preferred_locale: user.preferredLocale,
  });

  const refreshRaw = generateOpaqueToken();
  const refreshHash = hashToken(refreshRaw);
  const csrfToken = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: refreshHash,
      expiresAt,
    },
  });

  const isProd = process.env.NODE_ENV === "production";

  response.cookies.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });

  response.cookies.set(REFRESH_COOKIE, refreshRaw, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/api/v1/auth",
    maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60,
  });

  // Readable by same-origin JS to populate X-CSRF-Token header for double-submit protection
  response.cookies.set(CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60,
  });

  return csrfToken;
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { path: "/api/v1/auth", maxAge: 0 });
  response.cookies.set(CSRF_COOKIE, "", { path: "/", maxAge: 0 });
}

export async function requireAuth(allowedRoles?: UserRole[]): Promise<AccessTokenPayload> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }

  const session = await verifyAccessJwt(token);
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to perform this action.");
  }

  return session;
}

export async function verifyCsrfHeader(request: Request): Promise<void> {
  // Enforce same-origin check when Origin header is present on state-changing requests
  const origin = request.headers.get("origin");
  const expectedOrigin = process.env.NEXT_PUBLIC_APP_URL;
  if (origin && expectedOrigin) {
    try {
      const originHost = new URL(origin).origin;
      const expectedHost = new URL(expectedOrigin).origin;
      if (originHost !== expectedHost) {
        throw new AppError(403, "ORIGIN_FORBIDDEN", "Cross-origin state mutation is forbidden.");
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(403, "ORIGIN_FORBIDDEN", "Invalid Origin header.");
    }
  }

  const cookieStore = await cookies();
  const cookieCsrf = cookieStore.get(CSRF_COOKIE)?.value;
  const headerCsrf = request.headers.get("x-csrf-token");

  if (!cookieCsrf || !headerCsrf || cookieCsrf.length !== headerCsrf.length) {
    throw new AppError(403, "CSRF_INVALID", "Missing or invalid CSRF token.");
  }

  const valid = crypto.timingSafeEqual(
    Buffer.from(cookieCsrf, "utf8"),
    Buffer.from(headerCsrf, "utf8")
  );
  if (!valid) {
    throw new AppError(403, "CSRF_INVALID", "Missing or invalid CSRF token.");
  }
}
