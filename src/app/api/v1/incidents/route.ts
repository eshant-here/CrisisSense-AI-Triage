import { NextRequest, NextResponse } from "next/server";
import { incidentsQuerySchema } from "@/lib/validators/triage";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";
import { listQueuedIncidents } from "@/server/services/incident.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    const rl = enforceRateLimit(`read:incidents:${user.sub}`, 180);
    const sp = request.nextUrl.searchParams;

    const query = incidentsQuerySchema.parse({
      urgency: sp.get("urgency") || undefined,
      verification_status: sp.get("verification_status") || undefined,
      needs_human_verification: sp.get("needs_human_verification") || undefined,
      status: sp.get("status") || undefined,
      search: sp.get("search") || undefined,
      page: sp.get("page") ?? undefined,
      page_size: sp.get("page_size") ?? undefined,
    });

    const result = await listQueuedIncidents({
      urgency: query.urgency,
      verificationStatus: query.verification_status,
      needsHumanVerification: query.needs_human_verification,
      status: query.status,
      search: query.search,
      page: query.page,
      pageSize: query.page_size,
    });

    return withRateLimitHeaders(NextResponse.json(result, { status: 200 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
