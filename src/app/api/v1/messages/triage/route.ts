import { NextResponse } from "next/server";
import { singleTriageRequestSchema } from "@/lib/validators/triage";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, withRateLimitHeaders } from "@/server/security/rate-limit";
import { ingestSingleMessage } from "@/server/services/triage.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = await enforceRateLimitDistributed(`triage:single:${user.sub}`, 60);

    const body = await request.json();
    const input = singleTriageRequestSchema.parse(body);

    const result = await ingestSingleMessage({
      rawText: input.text,
      sourceChannel: input.source_channel,
      userId: user.sub,
    });

    return withRateLimitHeaders(NextResponse.json({ data: result }, { status: 201 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
