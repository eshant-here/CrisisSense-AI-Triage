import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { z } from "zod";

const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 60_000;

let consecutiveFailures = 0;
let circuitOpenUntil = 0;

export function isGeminiCircuitOpen(): boolean {
  if (Date.now() < circuitOpenUntil) {
    return true;
  }
  if (circuitOpenUntil !== 0 && Date.now() >= circuitOpenUntil) {
    // Half-open reset once cooldown expires
    circuitOpenUntil = 0;
    consecutiveFailures = 0;
  }
  return false;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export function resetGeminiCircuitForTest(): void {
  consecutiveFailures = 0;
  circuitOpenUntil = 0;
}

function recordFailure(): void {
  consecutiveFailures += 1;
  if (consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
    circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
  }
}

function recordSuccess(): void {
  consecutiveFailures = 0;
  circuitOpenUntil = 0;
}

export const GEMINI_EXTRACTION_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING },
    location: { type: Type.STRING, nullable: true },
    people_count: { type: Type.INTEGER, nullable: true },
    injuries: { type: Type.STRING, nullable: true },
    resources_needed: { type: Type.ARRAY, items: { type: Type.STRING } },
    urgency: { type: Type.STRING, enum: ["Critical", "High", "Medium", "Low"] },
    confidence: { type: Type.NUMBER },
    reason: { type: Type.STRING },
  },
  required: [
    "language",
    "location",
    "people_count",
    "injuries",
    "resources_needed",
    "urgency",
    "confidence",
    "reason",
  ],
};

export interface GeminiCallOptions<T> {
  systemPrompt: string;
  userPayload: string;
  zodSchema: z.ZodType<T>;
  responseSchema?: Schema;
  model?: string;
  timeoutMs?: number;
}

/**
 * Server-only wrapper around Google Gemini (@google/genai).
 * Enforces strict timeout, 1x transient retry, Zod boundary parsing, and circuit breaker.
 */
export async function generateStructuredJson<T>(options: GeminiCallOptions<T>): Promise<{
  data: T;
  modelUsed: string;
  latencyMs: number;
}> {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_NOT_CONFIGURED");
  }
  if (isGeminiCircuitOpen()) {
    throw new Error("GEMINI_CIRCUIT_OPEN");
  }

  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const primaryModel = options.model ?? process.env.GEMINI_MODEL_PRIMARY ?? "gemini-3.5-flash-lite";
  const secondaryModel = options.model ?? process.env.GEMINI_MODEL_FALLBACK ?? "gemini-2.5-flash";
  const timeoutMs = options.timeoutMs ?? Number(process.env.AI_TIMEOUT_MS ?? "8000");
  const ai = new GoogleGenAI({ apiKey });

  const start = Date.now();
  let lastError: unknown;
  let modelUsed = primaryModel;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    modelUsed = attempt === 0 ? primaryModel : secondaryModel;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const result = await Promise.race([
        ai.models.generateContent({
          model: modelUsed,
          contents: options.userPayload,
          config: {
            abortSignal: controller.signal,
            systemInstruction: options.systemPrompt,
            responseMimeType: "application/json",
            responseSchema: options.responseSchema,
            temperature: 0.1,
          },
        }),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener("abort", () => reject(new Error("GEMINI_TIMEOUT")), {
            once: true,
          });
        }),
      ]);

      clearTimeout(timer);

      const rawText = result.text;
      if (!rawText) {
        throw new Error("GEMINI_EMPTY_RESPONSE");
      }

      const parsedJson = JSON.parse(rawText);
      const validated = options.zodSchema.parse(parsedJson);
      recordSuccess();

      return {
        data: validated,
        modelUsed,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }

  recordFailure();
  throw lastError instanceof Error ? lastError : new Error("GEMINI_CALL_FAILED");
}
