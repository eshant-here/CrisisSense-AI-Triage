import crypto from "crypto";

export interface PiiMaskResult {
  maskedText: string;
  piiDetected: boolean;
  contentHash: string;
}

const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
// Matches international/Indian phone numbers (+91 / 0 / 10-digit mobile) BEFORE 12-digit national IDs
const PHONE_REGEX = /(?:\+\d{1,3}[\s.-]?)(?:\(?\d{2,5}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4,6}\b|\b(?:\+?91[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}\b/g;
// Matches 12-digit Aadhaar-like numbers (with optional spaces or hyphens) not already masked as phones
const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;

/**
 * Masks citizen phone numbers, emails, and 12-digit national IDs before storing display text
 * or returning API responses to standard control-room operators.
 */
export function maskCitizenPii(sanitizedText: string): PiiMaskResult {
  let piiDetected = false;
  let masked = sanitizedText;

  masked = masked.replace(EMAIL_REGEX, () => {
    piiDetected = true;
    return "[EMAIL_MASKED]";
  });

  masked = masked.replace(PHONE_REGEX, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 10) return match;
    piiDetected = true;
    const last4 = digits.slice(-4);
    return `[PHONE_MASKED_${last4}]`;
  });

  masked = masked.replace(AADHAAR_REGEX, () => {
    piiDetected = true;
    return "[ID_MASKED]";
  });

  const envSalt = process.env.PII_HASH_SALT?.trim();
  if (!envSalt && process.env.NODE_ENV === "production") {
    throw new Error("PII_HASH_SALT must be configured in production.");
  }
  const salt = envSalt || "crisissense-dev-salt";
  const contentHash = crypto
    .createHash("sha256")
    .update(`${salt}:${sanitizedText.trim().toLowerCase()}`)
    .digest("hex");

  return {
    maskedText: masked,
    piiDetected,
    contentHash,
  };
}
