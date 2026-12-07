import { NextResponse } from "next/server";
import { verifyIncidentSchema } from "@/lib/validators/triage";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";
import { verifyIncidentAction } from "@/server/services/incident.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = enforceRateLimit(`mutation:verify:${user.sub}`, 60);
    const { id } = await context.params;
    assertValidUuid(id, "incident_id");

    const body = await request.json();
    const input = verifyIncidentSchema.parse(body);

    const result = await verifyIncidentAction({
      incidentId: id,
      actorId: user.sub,
      input,
    });

    return withRateLimitHeaders(NextResponse.json({ data: result }, { status: 200 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
