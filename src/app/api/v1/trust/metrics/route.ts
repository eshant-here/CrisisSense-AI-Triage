import { NextResponse } from "next/server";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { getLatestTrustMetrics } from "@/server/services/trust.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:trust:${user.sub}`, 180);
    const data = await getLatestTrustMetrics();
    return NextResponse.json({ data }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
