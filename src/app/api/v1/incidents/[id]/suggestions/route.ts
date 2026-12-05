import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth } from "@/server/security/auth";
import { assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:suggestions:${user.sub}`, 180);
    const { id } = await context.params;
    assertValidUuid(id, "incident_id");

    const suggestions = await db.resourceSuggestion.findMany({
      where: { incidentId: id, deletedAt: null },
      orderBy: { priorityRank: "asc" },
    });

    return NextResponse.json({ data: suggestions }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
