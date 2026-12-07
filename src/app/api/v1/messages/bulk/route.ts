import { NextResponse } from "next/server";
import { bulkTriageRequestSchema } from "@/lib/validators/triage";
import { requireAuth, verifyCsrfHeader } from "@/server/security/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimitDistributed, withRateLimitHeaders } from "@/server/security/rate-limit";
import { ingestBulkMessages } from "@/server/services/triage.service";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["OPERATOR", "SUPERVISOR", "ADMIN"]);
    await verifyCsrfHeader(request);
    const rl = await enforceRateLimitDistributed(`triage:bulk:${user.sub}`, 10);

    const body = await request.json();
    if (Array.isArray(body?.messages) && body.messages.length > 50) {
      throw new AppError(400, "BATCH_LIMIT_EXCEEDED", "Bulk batches cannot exceed 50 messages.");
    }

    const input = bulkTriageRequestSchema.parse(body);
    const result = await ingestBulkMessages({
      messages: input.messages,
      sourceChannel: input.source_channel,
      userId: user.sub,
    });

    return withRateLimitHeaders(NextResponse.json({ data: result }, { status: 201 }), rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
