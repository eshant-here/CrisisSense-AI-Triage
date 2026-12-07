export interface SendEmailResult {
  sent: boolean;
  reason?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Transactional email wrapper using Resend REST API (zero extra runtime dependencies).
 * Degrades cleanly in local/prototype environments when RESEND_API_KEY is unset.
 */
export async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  resetUrl: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "RESEND_NOT_CONFIGURED" };
  }

  const from = process.env.EMAIL_FROM?.trim() || "noreply@crisissense.local";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const safeName = escapeHtml(params.fullName);
    const safeUrl = escapeHtml(params.resetUrl);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: "CrisisSense Password Reset (Valid 15 minutes)",
        text: `Hello ${params.fullName},\n\nUse this single-use link within 15 minutes to reset your CrisisSense password:\n${params.resetUrl}\n\nIf you did not request this, ignore this email.`,
        html: `<p>Hello ${safeName},</p><p>Use this single-use link within 15 minutes to reset your CrisisSense password:</p><p><a href="${safeUrl}">Reset CrisisSense Password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { sent: false, reason: `RESEND_HTTP_${res.status}` };
    }
    return { sent: true };
  } catch {
    clearTimeout(timer);
    return { sent: false, reason: "RESEND_NETWORK_ERROR" };
  }
}
