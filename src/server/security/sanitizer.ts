/**
 * Strips HTML/script payloads and unsafe control characters before storage or AI ingestion.
 * Prevents stored/reflected XSS from hostile citizen messages.
 */
export function sanitizeCitizenText(rawInput: string, maxLength = 4000): string {
  // Remove script/style blocks completely first
  const withoutScripts = rawInput
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ");

  // Strip remaining HTML tags
  const withoutHtml = withoutScripts.replace(/<\/?[^>]+(>|$)/g, " ");

  // Strip ASCII control chars except newline and tab, normalize Unicode NFC
  const cleaned = withoutHtml
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .normalize("NFC")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned.slice(0, maxLength);
}
