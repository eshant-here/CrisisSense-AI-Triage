import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { adminUpdateUserSchema } from "@/lib/validators/auth";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { AppError, assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const admin = await requireAuth(["ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = enforceRateLimit(`admin:users:update:${admin.sub}`, 60);
    const { id } = await context.params;
    assertValidUuid(id, "user_id");

    const body = await request.json();
    const input = adminUpdateUserSchema.parse(body);

    if (id === admin.sub && (input.is_active === false || (input.role && input.role !== "ADMIN"))) {
      throw new AppError(
        409,
        "SELF_MODIFICATION_FORBIDDEN",
        "Administrators cannot disable or demote their own active account."
      );
    }

    const existing = await db.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, role: true, isActive: true },
    });

    if (!existing) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }

    const updated = await db.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.is_active !== undefined ? { isActive: input.is_active } : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          preferredLocale: true,
          isActive: true,
          updatedAt: true,
        },
      });

      // Immediately revoke active refresh sessions when an account is disabled or role changes
      if (input.is_active === false || (input.role && input.role !== existing.role)) {
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return user;
    });

    return withRateLimitHeaders(
      NextResponse.json(
        {
          data: {
            id: updated.id,
            email: updated.email,
            full_name: updated.fullName,
            role: updated.role,
            preferred_locale: updated.preferredLocale,
            is_active: updated.isActive,
            updated_at: updated.updatedAt.toISOString(),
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
