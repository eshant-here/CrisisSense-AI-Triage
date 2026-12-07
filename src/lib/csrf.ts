export function getClientCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|; )cs_csrf=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = fetch("/api/v1/auth/refresh", { method: "POST" })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

/**
 * Wrapper around fetch that automatically attaches X-CSRF-Token on state-changing
 * requests and performs a single silent token refresh on 401 before retrying.
 */
export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const needsCsrf = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";

  const buildHeaders = (): Headers => {
    const headers = new Headers(init.headers);
    if (needsCsrf && !headers.has("X-CSRF-Token")) {
      headers.set("X-CSRF-Token", getClientCsrfToken());
    }
    return headers;
  };

  const res = await fetch(input, { ...init, headers: buildHeaders() });
  if (res.status !== 401) {
    return res;
  }

  const refreshed = await tryRefreshSession();
  if (!refreshed) {
    return res;
  }

  return fetch(input, { ...init, headers: buildHeaders() });
}
