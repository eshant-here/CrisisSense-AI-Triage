import { NextResponse } from "next/server";
import { requireAuth } from "@/server/security/auth";
import { createRequestId, errorResponse } from "@/server/security/errors";

export async function GET() {
  const requestId = createRequestId();
  try {
    const user = await requireAuth();
    return NextResponse.json(
      {
        data: {
          id: user.sub,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          preferred_locale: user.preferred_locale,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
