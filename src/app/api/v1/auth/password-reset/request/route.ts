import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { passwordResetRequestSchema } from "@/lib/validators/auth";
import { sendPasswordResetEmail } from "@/server/integrations/email";
import { signPasswordResetJwt } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, getClientIp, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const rl = await enforceRateLimitDistributed(`auth:reset-req:${getClientIp(request.headers)}`, 10);
    const body = await request.json();
    const input = passwordResetRequestSchema.parse(body);

    const user = await db.user.findUnique({
      where: { email: input.email },
      select: { id: true, email: true, fullName: true, passwordHash: true, isActive: true, deletedAt: true },
    });

    if (user && user.isActive && !user.deletedAt) {
      const token = await signPasswordResetJwt(user);
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
      const resetUrl = `${baseUrl.replace(/\/$/, "")}/login?reset_token=${encodeURIComponent(token)}`;
      await sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        resetUrl,
      });
    }

    // Always return generic message to prevent account enumeration (AUTH_SECURITY.md)
    return withRateLimitHeaders(
      NextResponse.json(
        {
          data: {
            message: "If the account exists, reset instructions have been sent.",
          },
        },
        { status: 200 }
      ),
      rl
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
