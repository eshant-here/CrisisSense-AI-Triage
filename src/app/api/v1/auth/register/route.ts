import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { registerSchema } from "@/lib/validators/auth";
import { hashPassword, issueSessionCookies } from "@/server/security/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, getClientIp, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const rl = await enforceRateLimitDistributed(`auth:register:${getClientIp(request.headers)}`, 10);

    const body = await request.json();
    const input = registerSchema.parse(body);

    const existing = await db.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists.");
    }

    const passwordHash = await hashPassword(input.password);

    // Least-privilege default: self-registration always assigns OPERATOR role
    const user = await db.user.create({
      data: {
        email: input.email,
        passwordHash,
        fullName: input.full_name,
        role: "OPERATOR",
        preferredLocale: input.preferred_locale,
      },
    });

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
      { status: 201 }
    );

    await issueSessionCookies(response, user);
    return withRateLimitHeaders(response, rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
