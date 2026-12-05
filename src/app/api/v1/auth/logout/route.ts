import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import {
  clearSessionCookies,
  hashToken,
  REFRESH_COOKIE,
  requireAuth,
  verifyCsrfHeader,
} from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    await requireAuth();
    await verifyCsrfHeader(request);

    const cookieStore = await cookies();
    const rawRefresh = cookieStore.get(REFRESH_COOKIE)?.value;
    if (rawRefresh) {
      await db.refreshToken.updateMany({
        where: { tokenHash: hashToken(rawRefresh), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    const response = NextResponse.json({ data: { logged_out: true } }, { status: 200 });
    clearSessionCookies(response);
    return response;
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
