"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function RootTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="cs-page-3d relative">
      {children}
    </div>
  );
}
