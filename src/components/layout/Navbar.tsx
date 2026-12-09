"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, History, ListChecks, LogOut, Map, Menu, Send, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { LocaleToggle } from "./LocaleToggle";
import { useLocale } from "./LocaleProvider";
import { apiFetch } from "@/lib/csrf";

interface HealthState {
  loading: boolean;
  database: "connected" | "disconnected" | "unknown";
  aiEngine: string;
  fallbackActive: boolean;
}

interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [health, setHealth] = useState<HealthState>({
    loading: true,
    database: "unknown",
    aiEngine: "checking",
    fallbackActive: false,
  });

  const navLinks = [
    { href: "/", label: t.nav.queue, icon: ListChecks },
    { href: "/ingest", label: t.nav.ingest, icon: Send },
    { href: "/map", label: t.nav.map, icon: Map },
    { href: "/trust", label: t.nav.trust, icon: ShieldCheck },
    { href: "/audit", label: t.nav.audit, icon: History },
  ];

  useEffect(() => {
    let active = true;
    fetch("/api/v1/health")
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        const payload = json.data ?? {};
        setHealth({
          loading: false,
          database: payload.database ?? "disconnected",
          aiEngine: payload.ai_engine ?? "fallback_ready",
          fallbackActive: Boolean(payload.fallback_active),
        });
      })
      .catch(() => {
        if (!active) return;
        setHealth({
          loading: false,
          database: "disconnected",
          aiEngine: "offline",
          fallbackActive: true,
        });
      });

    apiFetch("/api/v1/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          if (active) setUser(null);
          return;
        }
        const json = await res.json();
        if (active) setUser(json.data ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    await apiFetch("/api/v1/auth/logout", {
      method: "POST",
    });
    setUser(null);
    router.push("/login");
    router.refresh();
  };

  const healthLabel = health.loading
    ? t.common.checking
    : health.database === "connected" && !health.fallbackActive
      ? t.common.geminiLive
      : health.database === "connected"
        ? t.common.fallbackActive
        : t.common.dbUnconfigured;

  const healthColors = health.loading
    ? { bg: "var(--color-surface-subtle)", text: "var(--color-text-muted)", border: "var(--color-border)" }
    : health.database === "connected" && !health.fallbackActive
      ? { bg: "var(--color-success-bg)", text: "var(--color-success)", border: "var(--color-success)" }
      : { bg: "var(--color-warning-bg)", text: "var(--color-warning)", border: "var(--color-warning)" };

  const showAppNav = Boolean(user) && pathname !== "/login";

  return (
    <header
      className="sticky top-[33px] z-40 w-full border-b backdrop-blur-md"
      style={{
        backgroundColor: "color-mix(in srgb, var(--color-surface) 88%, transparent)",
        borderColor: "var(--color-border)",
        boxShadow: "0 4px 20px -6px color-mix(in srgb, var(--color-text) 10%, transparent)",
      }}
    >
      <div className="mx-auto flex h-[60px] max-w-[1360px] items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-6">
          <Link href={showAppNav ? "/" : "/login"} className="flex items-center gap-2 font-bold tracking-tight" style={{ color: "var(--color-text)" }}>
            <span
              className="cs-btn-3d flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border"
              style={{
                background: "linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 75%, #000000))",
                borderColor: "color-mix(in srgb, var(--color-primary) 70%, #ffffff)",
                color: "#F8FAFC",
                boxShadow: "0 4px 12px -2px color-mix(in srgb, var(--color-primary) 45%, transparent)",
              }}
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base sm:text-lg">CrisisSense</span>
          </Link>

          {showAppNav && (
            <nav
              aria-label="Main navigation"
              className="hidden md:flex items-center gap-1 rounded-[var(--radius-lg)] border p-1"
              style={{
                backgroundColor: "var(--color-surface-subtle)",
                borderColor: "var(--color-border)",
              }}
            >
              {navLinks.map((item) => {
                const isActive =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-semibold transition-all"
                    style={{
                      backgroundColor: isActive ? "var(--color-surface)" : "transparent",
                      color: isActive ? "var(--color-primary)" : "var(--color-text-muted)",
                      boxShadow: isActive ? "var(--shadow-sm)" : "none",
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            role="status"
            aria-live="polite"
            className={`hidden sm:inline-flex h-8 items-center gap-2 rounded-[var(--radius-full)] border px-3 text-xs font-semibold ${
              health.loading ? "cs-shimmer" : ""
            }`}
            style={{
              backgroundColor: healthColors.bg,
              color: healthColors.text,
              borderColor: healthColors.border,
            }}
          >
            {!health.loading ? (
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span
                  className="cs-beacon-ring absolute inset-0 rounded-full"
                  style={{ backgroundColor: healthColors.text }}
                />
                <span
                  className="relative inline-flex h-2 w-2 rounded-full"
                  style={{ backgroundColor: healthColors.text }}
                />
              </span>
            ) : null}
            <Activity className={`h-3.5 w-3.5 ${health.loading ? "animate-pulse" : ""}`} aria-hidden="true" />
            <span>{healthLabel}</span>
          </div>

          <LocaleToggle />
          <ThemeToggle />

          {user && (
            <div className="hidden sm:flex items-center gap-2">
              <span
                className="font-mono-code inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--color-primary) 8%, var(--color-surface-subtle))",
                  borderColor: "color-mix(in srgb, var(--color-primary) 30%, var(--color-border))",
                  color: "var(--color-primary)",
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {user.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label={t.nav.signOut}
                className="cs-btn-3d inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-sm font-medium hover:border-[var(--color-secondary)]"
                style={{
                  backgroundColor: "var(--color-surface-subtle)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-text)",
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden lg:inline">{t.nav.signOut}</span>
              </button>
            </div>
          )}

          {showAppNav && (
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border md:hidden"
              style={{
                backgroundColor: "var(--color-surface-subtle)",
                borderColor: "var(--color-border)",
                color: "var(--color-text)",
              }}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {showAppNav && mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t px-4 py-3 md:hidden"
          style={{
            backgroundColor: "var(--color-surface)",
            borderColor: "var(--color-border)",
          }}
        >
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-semibold"
                  style={{
                    backgroundColor: isActive ? "var(--color-surface-subtle)" : "transparent",
                    color: isActive ? "var(--color-primary)" : "var(--color-text)",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2.5 text-left text-sm font-semibold"
                style={{
                  backgroundColor: "var(--color-surface-subtle)",
                  borderColor: "var(--color-border)",
                  color: "var(--color-text)",
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t.nav.signOut} ({user.role})
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
