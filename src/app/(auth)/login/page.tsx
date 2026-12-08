"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, Radio, ShieldAlert } from "lucide-react";
import { Button, Card, Input, Toast } from "@/components/ui";
import { useLocale } from "@/components/layout/LocaleProvider";

type AuthMode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [authStage, setAuthStage] = useState<"idle" | "authenticating" | "initializing">("idle");
  const [toast, setToast] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    setAuthStage("authenticating");

    try {
      const endpoint = mode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { email, password, full_name: fullName, preferred_locale: locale };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? t.login.authFailed);
        setAuthStage("idle");
        setIsLoading(false);
        return;
      }

      setAuthStage("initializing");
      setToast(mode === "login" ? "Signed in to CrisisSense." : "Operator account created.");
      router.push("/");
      router.refresh();
    } catch {
      setError(t.login.networkError);
      setAuthStage("idle");
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100vh-160px)] items-center justify-center overflow-hidden py-8">
      {/* Subtle 3D perspective tactical radar backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="cs-radar-grid-3d relative h-[460px] w-[460px] rounded-full border"
          style={{
            borderColor: "color-mix(in srgb, var(--color-primary) 26%, var(--color-border))",
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-primary) 12%, transparent) 0%, transparent 70%)",
          }}
        >
          <div
            className="absolute inset-12 rounded-full border border-dashed"
            style={{ borderColor: "color-mix(in srgb, var(--color-primary) 28%, transparent)" }}
          />
          <div
            className="absolute inset-24 rounded-full border"
            style={{ borderColor: "color-mix(in srgb, var(--color-border) 80%, transparent)" }}
          />
          <div
            className="cs-radar-sweep absolute inset-0 rounded-full"
            style={{
              background:
                "conic-gradient(from 0deg, color-mix(in srgb, var(--color-primary) 26%, transparent) 0deg, transparent 70deg, transparent 360deg)",
            }}
          />
        </div>
      </div>

      <div
        className="cs-modal-in relative z-10 w-full max-w-[420px] rounded-[var(--radius-lg)]"
        style={{ boxShadow: "var(--shadow-lg)" }}
      >
        <Card accent="Medium">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center text-center">
              <span
                className="mb-3 flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] border"
                style={{
                  background: "linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 75%, #000000))",
                  borderColor: "color-mix(in srgb, var(--color-primary) 70%, #ffffff)",
                  color: "#F8FAFC",
                  boxShadow: "0 8px 20px -4px color-mix(in srgb, var(--color-primary) 50%, transparent)",
                }}
              >
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-text)" }}>
                {t.login.title}
              </h1>
              <p className="mt-1 text-sm" style={{ color: "var(--color-text-muted)" }}>
                {t.login.subtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] p-1"
              style={{ backgroundColor: "var(--color-surface-subtle)" }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="rounded-[var(--radius-sm)] py-2 text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: mode === "login" ? "var(--color-surface)" : "transparent",
                  color: mode === "login" ? "var(--color-text)" : "var(--color-text-muted)",
                }}
              >
                {t.login.signInTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className="rounded-[var(--radius-sm)] py-2 text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: mode === "register" ? "var(--color-surface)" : "transparent",
                  color: mode === "register" ? "var(--color-text)" : "var(--color-text-muted)",
                }}
              >
                {t.login.signUpTab}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[var(--radius-md)] border px-3 py-2 text-sm font-medium"
                style={{
                  backgroundColor: "var(--color-error-bg)",
                  borderColor: "var(--color-error)",
                  color: "var(--color-error)",
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === "register" && (
                <Input
                  label={t.login.fullNameLabel}
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Sharma"
                  disabled={isLoading}
                />
              )}

              <Input
                label={t.login.emailLabel}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya.operator@crisissense.local"
                disabled={isLoading}
              />

              <Input
                label={t.login.passwordLabel}
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.login.passwordPlaceholder}
                helperText={mode === "register" ? t.login.passwordHelper : undefined}
                disabled={isLoading}
              />

              <Button
                type="submit"
                variant="primary"
                isLoading={isLoading}
                loadingLabel={mode === "login" ? t.login.signingInBtn : t.login.creatingBtn}
                className="w-full"
              >
                {mode === "login" ? t.login.signInBtn : t.login.signUpBtn}
              </Button>
            </form>

            <p className="text-center text-xs" style={{ color: "var(--color-text-muted)" }}>
              {t.login.roleNoticePrefix}{" "}
              <span className="font-mono-code font-semibold">OPERATOR</span>{" "}
              {t.login.roleNoticeSuffix}
            </p>
          </div>
        </Card>
      </div>

      {authStage !== "idle" && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Signing in and loading command queue"
          className="cs-glass-panel cs-modal-in fixed inset-x-0 bottom-0 top-[33px] z-50 flex flex-col items-center justify-center p-6"
        >
          <div className="relative mb-6 flex h-32 w-32 items-center justify-center">
            <div
              aria-hidden="true"
              className="cs-orbit-3d absolute inset-0 rounded-full border-2"
              style={{
                borderColor: "color-mix(in srgb, var(--color-primary) 55%, transparent)",
                borderTopColor: "var(--color-primary)",
                boxShadow: "0 0 28px -4px color-mix(in srgb, var(--color-primary) 55%, transparent)",
              }}
            />
            <div
              aria-hidden="true"
              className="cs-radar-sweep absolute inset-3 rounded-full border border-dashed"
              style={{ borderColor: "color-mix(in srgb, var(--color-primary) 45%, transparent)" }}
            />
            <span
              className="relative flex h-14 w-14 items-center justify-center rounded-[var(--radius-md)] border"
              style={{
                background:
                  "linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 72%, #000000))",
                borderColor: "color-mix(in srgb, var(--color-primary) 75%, #ffffff)",
                color: "#F8FAFC",
                boxShadow: "0 10px 24px -4px color-mix(in srgb, var(--color-primary) 60%, transparent)",
              }}
            >
              <ShieldAlert className="h-7 w-7" aria-hidden="true" />
            </span>
          </div>

          <div
            className="w-full max-w-[380px] rounded-[var(--radius-lg)] border p-5"
            style={{
              backgroundColor: "var(--color-surface)",
              borderColor: "color-mix(in srgb, var(--color-primary) 45%, var(--color-border))",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold tracking-tight" style={{ color: "var(--color-text)" }}>
                {authStage === "authenticating"
                  ? "Authenticating Operator Session..."
                  : "Loading Command Queue..."}
              </h2>
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span
                  className="cs-beacon-ring absolute inset-0 rounded-full"
                  style={{
                    backgroundColor:
                      authStage === "initializing" ? "var(--color-success)" : "var(--color-primary)",
                  }}
                />
                <span
                  className="relative inline-flex h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor:
                      authStage === "initializing" ? "var(--color-success)" : "var(--color-primary)",
                  }}
                />
              </span>
            </div>

            <div className="cs-shimmer mb-4 h-1.5 w-full rounded-[var(--radius-full)]" />

            <ul className="flex flex-col gap-2.5 text-xs">
              <li className="flex items-center gap-2" style={{ color: "var(--color-text)" }}>
                {authStage === "initializing" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--color-success)" }} aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0 animate-pulse" style={{ color: "var(--color-primary)" }} aria-hidden="true" />
                )}
                <span>Verifying credentials &amp; operator RBAC</span>
              </li>
              <li
                className="flex items-center gap-2"
                style={{
                  color: authStage === "initializing" ? "var(--color-text)" : "var(--color-text-muted)",
                }}
              >
                <Radio
                  className={`h-4 w-4 shrink-0 ${authStage === "initializing" ? "animate-pulse" : ""}`}
                  style={{
                    color: authStage === "initializing" ? "var(--color-primary)" : "var(--color-text-muted)",
                  }}
                  aria-hidden="true"
                />
                <span>Initializing Live Triage Command Queue</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast tone="success" message={toast} onDismiss={() => setToast(null)} />
        </div>
      )}
    </div>
  );
}
