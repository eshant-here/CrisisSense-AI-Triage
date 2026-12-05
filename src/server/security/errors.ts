import crypto from "crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Array<{ field: string; issue: string }>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Array<{ field: string; issue: string }>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertValidUuid(value: string, field = "id"): string {
  if (!UUID_REGEX.test(value)) {
    throw new AppError(400, "VALIDATION_ERROR", `Invalid UUID format for ${field}.`, [
      { field, issue: "Must be a valid UUID" },
    ]);
  }
  return value;
}

export function createRequestId(): string {
  return `req_${crypto.randomBytes(6).toString("hex")}`;
}

export function errorResponse(err: unknown, requestId = createRequestId()): NextResponse {
  const timestamp = new Date().toISOString();

  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          details: err.details ?? [],
          request_id: requestId,
          timestamp,
        },
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: err.issues.map((issue) => ({
            field: issue.path.join(".") || "body",
            issue: issue.message,
          })),
          request_id: requestId,
          timestamp,
        },
      },
      { status: 400 }
    );
  }

  console.error(`[${requestId}] Unhandled error:`, err);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected internal error occurred.",
        details: [],
        request_id: requestId,
        timestamp,
      },
    },
    { status: 500 }
  );
}
