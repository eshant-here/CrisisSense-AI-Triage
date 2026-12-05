import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["SUPERVISOR", "AUDITOR", "ADMIN"]);
    enforceRateLimit(`read:audit:${user.sub}`, 180);
    const actionType = request.nextUrl.searchParams.get("action_type") ?? undefined;
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? "1"));
    const pageSize = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("page_size") ?? "25")));

    const where = actionType ? { actionType } : {};

    const [totalItems, logs] = await Promise.all([
      db.verificationAction.count({ where }),
      db.verificationAction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          actor: { select: { id: true, fullName: true, role: true, email: true } },
          incident: { select: { id: true, shortCode: true, urgency: true } },
        },
      }),
    ]);

    return NextResponse.json({
      data: logs,
      meta: {
        page,
        page_size: pageSize,
        total_items: totalItems,
        total_pages: Math.max(1, Math.ceil(totalItems / pageSize)),
      },
    });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
