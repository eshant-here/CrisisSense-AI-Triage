import { NextResponse } from "next/server";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { stepReplaySession } from "@/server/services/replay.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    enforceRateLimit(`replay:step:${user.sub}`, 60);
    const { id } = await context.params;
    assertValidUuid(id, "session_id");
    const body = await request.json().catch(() => ({}));
    const count = Number(body?.count ?? 1);

    const result = await stepReplaySession(id, user.sub, count);
    return NextResponse.json({ data: result }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
