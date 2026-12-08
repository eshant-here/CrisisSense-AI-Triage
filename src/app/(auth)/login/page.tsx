"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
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
  const [toast, setToast] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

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
        setIsLoading(false);
        return;
      }

      setToast(mode === "login" ? "Signed in to CrisisSense." : "Operator account created.");
      router.push("/");
      router.refresh();
    } catch {
      setError(t.login.networkError);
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

      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast tone="success" message={toast} onDismiss={() => setToast(null)} />
        </div>
      )}
    </div>
  );
}
