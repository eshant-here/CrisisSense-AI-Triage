import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { adminUsersQuerySchema } from "@/lib/validators/auth";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const admin = await requireAuth(["ADMIN"]);
    const rl = enforceRateLimit(`admin:users:list:${admin.sub}`, 120);
    const sp = request.nextUrl.searchParams;
    const query = adminUsersQuerySchema.parse({
      role: sp.get("role") || undefined,
      page: sp.get("page") ?? undefined,
      page_size: sp.get("page_size") ?? undefined,
    });

    const where = {
      deletedAt: null,
      ...(query.role ? { role: query.role } : {}),
    };

    const [totalItems, users] = await Promise.all([
      db.user.count({ where }),
      db.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          preferredLocale: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return withRateLimitHeaders(
      NextResponse.json({
        data: users.map((u) => ({
          id: u.id,
          email: u.email,
          full_name: u.fullName,
          role: u.role,
          preferred_locale: u.preferredLocale,
          is_active: u.isActive,
          created_at: u.createdAt.toISOString(),
          updated_at: u.updatedAt.toISOString(),
        })),
        meta: {
          page: query.page,
          page_size: query.page_size,
          total_items: totalItems,
          total_pages: Math.max(1, Math.ceil(totalItems / query.page_size)),
        },
      }),
      rl
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
