import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth } from "@/server/security/auth";
import { assertValidUuid, AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:traces:${user.sub}`, 180);
    const { id } = await context.params;
    assertValidUuid(id, "incident_id");

    const extraction = await db.triageExtraction.findFirst({
      where: { incidentId: id },
      orderBy: { createdAt: "desc" },
      include: { agentTraces: { orderBy: { stageOrder: "asc" } } },
    });

    if (!extraction) {
      throw new AppError(404, "TRACES_NOT_FOUND", "No agent traces found for this incident.");
    }

    return NextResponse.json({ data: extraction.agentTraces }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
