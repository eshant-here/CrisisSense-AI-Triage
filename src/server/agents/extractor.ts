import { extractionSchema, TriageExtractionData } from "@/lib/validators/triage";
import {
  GEMINI_EXTRACTION_RESPONSE_SCHEMA,
  generateStructuredJson,
  isGeminiCircuitOpen,
  isGeminiConfigured,
} from "@/server/integrations/gemini";
import { runDeterministicFallback } from "./fallback";
import { loadAgentPrompt } from "./prompt-loader";

export interface ExtractorStageResult {
  extraction: TriageExtractionData;
  modelUsed: string;
  isFallback: boolean;
  latencyMs: number;
  errorMessage: string | null;
}

export async function runExtractorAgent(
  wrappedPayload: string,
  maskedText: string,
  injectionFlagged: boolean
): Promise<ExtractorStageResult> {
  const start = Date.now();
  const systemPrompt = loadAgentPrompt("extractor.v1");

  if (isGeminiConfigured() && !isGeminiCircuitOpen()) {
    try {
      const geminiRes = await generateStructuredJson({
        systemPrompt,
        userPayload: wrappedPayload,
        zodSchema: extractionSchema,
        responseSchema: GEMINI_EXTRACTION_RESPONSE_SCHEMA,
      });

      return {
        extraction: geminiRes.data,
        modelUsed: geminiRes.modelUsed,
        isFallback: false,
        latencyMs: geminiRes.latencyMs,
        errorMessage: null,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gemini extraction failed";
      const fallback = runDeterministicFallback(maskedText, injectionFlagged);
      return {
        extraction: fallback,
        modelUsed: "deterministic-fallback-v1",
        isFallback: true,
        latencyMs: Date.now() - start,
        errorMessage: message,
      };
    }
  }

  const fallback = runDeterministicFallback(maskedText, injectionFlagged);
  return {
    extraction: fallback,
    modelUsed: "deterministic-fallback-v1",
    isFallback: true,
    latencyMs: Date.now() - start,
    errorMessage: isGeminiConfigured() ? "Gemini circuit breaker open" : "GEMINI_API_KEY not configured",
  };
}
