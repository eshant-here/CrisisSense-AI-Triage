import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:messages:${user.sub}`, 180);

    const incidentId = request.nextUrl.searchParams.get("incident_id") ?? undefined;
    const batchId = request.nextUrl.searchParams.get("batch_id") ?? undefined;
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? "1"));
    const pageSize = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("page_size") ?? "20")));

    const where = {
      deletedAt: null,
      ...(incidentId ? { incidentId } : {}),
      ...(batchId ? { batchId } : {}),
    };

    const [totalItems, items] = await Promise.all([
      db.rawMessage.count({ where }),
      db.rawMessage.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          incidentId: true,
          sourceChannel: true,
          batchId: true,
          maskedText: true,
          detectedLanguage: true,
          piiDetected: true,
          injectionFlagged: true,
          ingestionStatus: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      data: items,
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
