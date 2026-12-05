import { NextResponse } from "next/server";
import { passwordResetRequestSchema } from "@/lib/validators/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, getClientIp } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    enforceRateLimit(`auth:reset-req:${getClientIp(request.headers)}`, 10);
    const body = await request.json();
    passwordResetRequestSchema.parse(body);

    // Always return generic message to prevent account enumeration (AUTH_SECURITY.md)
    return NextResponse.json(
      {
        data: {
          message: "If the account exists, reset instructions have been sent.",
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
