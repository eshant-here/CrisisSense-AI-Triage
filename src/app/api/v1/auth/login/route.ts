import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { loginSchema } from "@/lib/validators/auth";
import { issueSessionCookies, verifyPassword } from "@/server/security/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, getClientIp, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const rl = await enforceRateLimitDistributed(`auth:login:${getClientIp(request.headers)}`, 10);

    const body = await request.json();
    const input = loginSchema.parse(body);

    const user = await db.user.findUnique({ where: { email: input.email } });
    if (!user || user.deletedAt) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    if (!user.isActive) {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled.");
    }

    const valid = await verifyPassword(user.passwordHash, input.password);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    const response = NextResponse.json(
      {
        data: {
          user: {
            id: user.id,
            email: user.email,
            full_name: user.fullName,
            role: user.role,
            preferred_locale: user.preferredLocale,
          },
        },
      },
      { status: 200 }
    );

    await issueSessionCookies(response, user);
    return withRateLimitHeaders(response, rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
