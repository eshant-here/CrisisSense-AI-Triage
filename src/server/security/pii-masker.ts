import crypto from "crypto";

export interface PiiMaskResult {
  maskedText: string;
  piiDetected: boolean;
  contentHash: string;
}

const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
// Matches international/Indian phone numbers (+91 / leading 0 / 10-digit mobile including 5-5 and 3-3-4 formats) BEFORE 12-digit national IDs
const PHONE_REGEX =
  /(?:\+\d{1,3}[\s.-]?)(?:\(?\d{2,5}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4,6}\b|\b0[6-9]\d{4}[\s.-]?\d{5}\b|\b(?:\+?91[\s.-]?)?[6-9]\d{4}[\s.-]?\d{5}\b|\b(?:\+?91[\s.-]?)?[6-9]\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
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

function getRawTextEncryptionKey(): Buffer {
  const explicitKey = process.env.RAW_TEXT_ENCRYPTION_KEY?.trim();
  const fallbackSecret =
    explicitKey ||
    process.env.PII_HASH_SALT?.trim() ||
    (process.env.NODE_ENV === "production"
      ? (() => {
          throw new Error(
            "RAW_TEXT_ENCRYPTION_KEY or PII_HASH_SALT must be configured in production."
          );
        })()
      : "crisissense-dev-encryption-key-material");

  return crypto.createHash("sha256").update(`raw-text:${fallbackSecret}`).digest();
}

/**
 * Encrypts sanitized unmasked citizen text with AES-256-GCM before persisting raw_text_encrypted.
 */
export function encryptRawText(plainText: string): string {
  const key = getRawTextEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts raw_text_encrypted strictly for audited Supervisor/Auditor/Admin inspection.
 */
export function decryptRawText(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Unsupported encrypted payload format.");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = getRawTextEncryptionKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64!, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64!, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64!, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
