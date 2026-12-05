import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { assertValidUuid, AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { getIncidentDetail } from "@/server/services/incident.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    enforceRateLimit(`read:incident-detail:${user.sub}`, 180);
    const { id } = await context.params;
    assertValidUuid(id, "incident_id");
    const detail = await getIncidentDetail(id);
    return NextResponse.json({ data: detail }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    enforceRateLimit(`mutation:incident-delete:${user.sub}`, 60);
    const { id } = await context.params;
    assertValidUuid(id, "incident_id");

    const existing = await db.incident.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found.");
    }

    await db.incident.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ data: { id, deleted: true } }, { status: 200 });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
