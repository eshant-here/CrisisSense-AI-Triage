export function getClientCsrfToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|; )cs_csrf=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}
