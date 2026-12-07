import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { passwordResetConfirmSchema } from "@/lib/validators/auth";
import { hashPassword, hashToken, verifyPasswordResetJwt } from "@/server/security/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, getClientIp, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const rl = await enforceRateLimitDistributed(`auth:reset-confirm:${getClientIp(request.headers)}`, 10);
    const body = await request.json();
    const input = passwordResetConfirmSchema.parse(body);

    const decoded = await verifyPasswordResetJwt(input.token);
    const user = await db.user.findUnique({ where: { id: decoded.sub } });

    if (!user || !user.isActive || user.deletedAt || user.email !== decoded.email) {
      throw new AppError(400, "RESET_TOKEN_INVALID", "Reset token is invalid or expired.");
    }

    const currentFp = hashToken(user.passwordHash).slice(0, 16);
    const matchesFingerprint =
      currentFp.length === decoded.pwfp.length &&
      crypto.timingSafeEqual(Buffer.from(currentFp, "utf8"), Buffer.from(decoded.pwfp, "utf8"));
    if (!matchesFingerprint) {
      throw new AppError(400, "RESET_TOKEN_INVALID", "Reset token has already been used.");
    }

    const newPasswordHash = await hashPassword(input.new_password);
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return withRateLimitHeaders(
      NextResponse.json({ data: { password_reset: true } }, { status: 200 }),
      rl
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
