import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { messagesQuerySchema } from "@/lib/validators/triage";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    const rl = enforceRateLimit(`read:messages:${user.sub}`, 180);
    const sp = request.nextUrl.searchParams;

    const query = messagesQuerySchema.parse({
      incident_id: sp.get("incident_id") || undefined,
      batch_id: sp.get("batch_id") || undefined,
      page: sp.get("page") ?? undefined,
      page_size: sp.get("page_size") ?? undefined,
    });

    const where = {
      deletedAt: null,
      ...(query.incident_id ? { incidentId: query.incident_id } : {}),
      ...(query.batch_id ? { batchId: query.batch_id } : {}),
    };

    const [totalItems, items] = await Promise.all([
      db.rawMessage.count({ where }),
      db.rawMessage.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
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

    return withRateLimitHeaders(
      NextResponse.json({
        data: items,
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
