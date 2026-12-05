import { NextResponse } from "next/server";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { getEarlyWarningSummary } from "@/server/services/early-warning.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:early-warning:${user.sub}`, 120);

    const data = await getEarlyWarningSummary();
    return NextResponse.json({ data }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
