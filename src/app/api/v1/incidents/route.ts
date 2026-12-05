import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { listQueuedIncidents } from "@/server/services/incident.service";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:incidents:${user.sub}`, 180);
    const sp = request.nextUrl.searchParams;

    const result = await listQueuedIncidents({
      urgency: sp.get("urgency") ?? undefined,
      verificationStatus: sp.get("verification_status") ?? undefined,
      needsHumanVerification: sp.get("needs_human_verification") ?? undefined,
      status: sp.get("status") ?? undefined,
      search: sp.get("search") ?? undefined,
      page: Number(sp.get("page") ?? "1"),
      pageSize: Number(sp.get("page_size") ?? "20"),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
