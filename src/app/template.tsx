"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function RootTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="cs-page-3d relative">
      {/* Brief top telemetry sweep indicator on page transitions */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[33px] z-50 h-[2px] overflow-hidden"
      >
        <div
          className="cs-route-sweep h-full w-full"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, var(--color-primary) 50%, transparent 100%)",
          }}
        />
      </div>
      {children}
    </div>
  );
}
