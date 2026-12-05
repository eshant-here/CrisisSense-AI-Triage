import { NextResponse } from "next/server";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { createReplaySession } from "@/server/services/replay.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    enforceRateLimit(`replay:create:${user.sub}`, 20);
    const body = await request.json().catch(() => ({}));

    const session = await createReplaySession({
      startedById: user.sub,
      speedMultiplier: Number(body?.speed_multiplier ?? 1),
      scenarioName: typeof body?.scenario_name === "string" ? body.scenario_name : undefined,
    });

    return NextResponse.json({ data: session }, { status: 201 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
