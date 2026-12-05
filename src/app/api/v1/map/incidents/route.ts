import { NextResponse } from "next/server";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { listVerifiedMapIncidents } from "@/server/services/incident.service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:map:${user.sub}`, 180);
    const data = await listVerifiedMapIncidents();
    return NextResponse.json({ data }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
