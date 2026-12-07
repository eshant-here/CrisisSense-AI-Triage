import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { auditLogsQuerySchema } from "@/lib/validators/triage";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["SUPERVISOR", "AUDITOR", "ADMIN"]);
    const rl = enforceRateLimit(`read:audit:${user.sub}`, 180);
    const sp = request.nextUrl.searchParams;
    const query = auditLogsQuerySchema.parse({
      action_type: sp.get("action_type") || undefined,
      page: sp.get("page") ?? undefined,
      page_size: sp.get("page_size") ?? undefined,
    });

    const where = query.action_type ? { actionType: query.action_type } : {};

    const [totalItems, logs] = await Promise.all([
      db.verificationAction.count({ where }),
      db.verificationAction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
        include: {
          actor: { select: { id: true, fullName: true, role: true, email: true } },
          incident: { select: { id: true, shortCode: true, urgency: true } },
        },
      }),
    ]);

    return withRateLimitHeaders(
      NextResponse.json({
        data: logs,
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
