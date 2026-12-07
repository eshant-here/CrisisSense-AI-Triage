import type { Metadata } from "next";
import { headers } from "next/headers";
import { Inter, JetBrains_Mono, Noto_Sans_Bengali, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { LocaleProvider } from "@/components/layout/LocaleProvider";
import { PrototypeBanner } from "@/components/layout/PrototypeBanner";
import { Navbar } from "@/components/layout/Navbar";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CrisisSense - AI Emergency Triage Command Center",
  description:
    "Decision-support prototype for ranking, explaining, and verifying multilingual disaster control-room reports.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading x-nonce opts SSR into per-request dynamic rendering so Next.js injects the CSP nonce on hydration scripts
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      data-theme="dark"
      data-csp-nonce={nonce ? "active" : undefined}
      className={`${inter.variable} ${devanagari.variable} ${bengali.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          <LocaleProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[var(--radius-md)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
              style={{
                backgroundColor: "var(--color-primary)",
                color: "#F8FAFC",
              }}
            >
              Skip to main content
            </a>
            <PrototypeBanner />
            <Navbar />
            <main id="main-content" className="mx-auto min-h-[calc(100vh-93px)] max-w-[1360px] px-4 py-6">
              {children}
            </main>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
