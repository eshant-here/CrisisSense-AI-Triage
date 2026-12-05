import { NextResponse } from "next/server";
import { requireAuth } from "@/server/security/auth";
import { assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { getReplaySession } from "@/server/services/replay.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:replay:${user.sub}`, 180);
    const { id } = await context.params;
    assertValidUuid(id, "session_id");
    const session = await getReplaySession(id);
    return NextResponse.json({ data: session }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
