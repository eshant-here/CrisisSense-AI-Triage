import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { createRequestId } from "@/server/security/errors";
import { isGeminiCircuitOpen, isGeminiConfigured } from "@/server/integrations/gemini";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();
  const configured = isGeminiConfigured();
  const circuitOpen = isGeminiCircuitOpen();
  const aiEngine = configured && !circuitOpen ? "gemini_live" : "fallback_ready";
  const fallbackActive = !configured || circuitOpen;

  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        data: {
          status: "ok",
          database: "connected",
          ai_engine: aiEngine,
          fallback_active: fallbackActive,
          prototype_disclaimer:
            "Decision-support prototype only — not a real emergency service. Never auto-dispatches.",
        },
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "DB_UNAVAILABLE",
          message: "PostgreSQL connection unavailable. Configure DATABASE_URL to enable persistence.",
          details: [],
          request_id: requestId,
          timestamp: new Date().toISOString(),
        },
        data: {
          status: "degraded",
          database: "disconnected",
          ai_engine: aiEngine,
          fallback_active: fallbackActive,
          prototype_disclaimer:
            "Decision-support prototype only — not a real emergency service. Never auto-dispatches.",
        },
      },
      { status: 503 }
    );
  }
}
