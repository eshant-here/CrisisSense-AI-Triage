import { passwordResetConfirmSchema } from "@/lib/validators/auth";
import { AppError, createRequestId, errorResponse } from "@/server/security/errors";
import { enforceRateLimit, getClientIp } from "@/server/security/rate-limit";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    enforceRateLimit(`auth:reset-confirm:${getClientIp(request.headers)}`, 10);
    const body = await request.json();
    passwordResetConfirmSchema.parse(body);

    // Email reset token store activates once Resend email wrapper is configured
    throw new AppError(
      400,
      "RESET_TOKEN_INVALID",
      "Reset token is invalid or expired. Configure RESEND_API_KEY to enable email reset links."
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
