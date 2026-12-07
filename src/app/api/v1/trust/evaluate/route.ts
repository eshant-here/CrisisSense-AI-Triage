import { NextResponse } from "next/server";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";
import { runTrustEvaluation } from "@/server/services/trust.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["SUPERVISOR", "AUDITOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = enforceRateLimit(`trust:eval:${user.sub}`, 6);

    const result = await runTrustEvaluation(user.sub);
    return withRateLimitHeaders(NextResponse.json({ data: result }, { status: 201 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
