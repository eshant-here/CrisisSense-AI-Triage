import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { requireAuth } from "@/server/security/auth";
import { AppError, assertValidUuid, createRequestId, errorResponse } from "@/server/security/errors";
import { decryptRawText } from "@/server/security/pii-masker";
import { enforceRateLimit, withRateLimitHeaders } from "@/server/security/rate-limit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const user = await requireAuth(["SUPERVISOR", "AUDITOR", "ADMIN"]);
    const rl = enforceRateLimit(`read:pii-reveal:${user.sub}`, 60);
    const { id } = await context.params;
    assertValidUuid(id, "message_id");

    const message = await db.rawMessage.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        incidentId: true,
        maskedText: true,
        rawTextEncrypted: true,
        piiDetected: true,
        createdAt: true,
      },
    });

    if (!message) {
      throw new AppError(404, "MESSAGE_NOT_FOUND", "Message not found.");
    }

    let unmaskedText = message.maskedText;
    let encryptedOriginalAvailable = false;
    if (message.rawTextEncrypted) {
      unmaskedText = decryptRawText(message.rawTextEncrypted);
      encryptedOriginalAvailable = true;
    }

    // Structured audit event for privileged PII reveal (AUTH_SECURITY.md)
    console.info(
      JSON.stringify({
        event: "PII_REVEAL_AUDIT",
        request_id: requestId,
        actor_id: user.sub,
        actor_role: user.role,
        message_id: message.id,
        incident_id: message.incidentId,
        encrypted_original_available: encryptedOriginalAvailable,
        timestamp: new Date().toISOString(),
      })
    );

    const response = NextResponse.json(
      {
        data: {
          id: message.id,
          incident_id: message.incidentId,
          masked_text: message.maskedText,
          unmasked_text: unmaskedText,
          pii_detected: message.piiDetected,
          encrypted_original_available: encryptedOriginalAvailable,
        },
      },
      { status: 200 }
    );
    response.headers.set("Cache-Control", "no-store");
    return withRateLimitHeaders(response, rl);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
