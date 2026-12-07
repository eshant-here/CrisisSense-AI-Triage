import { NextResponse } from "next/server";
import { createReplaySessionSchema } from "@/lib/validators/triage";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";
import { createReplaySession } from "@/server/services/replay.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = enforceRateLimit(`replay:create:${user.sub}`, 20);
    const body = await request.json().catch(() => ({}));
    const input = createReplaySessionSchema.parse(body);

    const session = await createReplaySession({
      startedById: user.sub,
      speedMultiplier: input.speed_multiplier,
      scenarioName: input.scenario_name,
    });

    return withRateLimitHeaders(NextResponse.json({ data: session }, { status: 201 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
