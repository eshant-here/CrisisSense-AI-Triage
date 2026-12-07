import { NextResponse } from "next/server";
import { stepReplaySessionSchema } from "@/lib/validators/triage";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";
import { stepReplaySession } from "@/server/services/replay.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = enforceRateLimit(`replay:step:${user.sub}`, 60);
    const { id } = await context.params;
    assertValidUuid(id, "session_id");
    const body = await request.json().catch(() => ({}));
    const input = stepReplaySessionSchema.parse(body);

    const result = await stepReplaySession(id, user.sub, input.count);
    return withRateLimitHeaders(NextResponse.json({ data: result }, { status: 200 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
