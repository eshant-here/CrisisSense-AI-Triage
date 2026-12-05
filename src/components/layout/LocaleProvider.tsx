"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { DICTIONARIES, LocaleCode, UiDictionary } from "@/lib/i18n/dictionaries";

interface LocaleContextValue {
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
  t: UiDictionary;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  setLocale: () => {},
  t: DICTIONARIES.en,
});

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("crisissense-locale");
    if (saved === "en" || saved === "hi" || saved === "bn") {
      setLocaleState(saved);
    }
  }, []);

  const setLocale = (next: LocaleCode) => {
    setLocaleState(next);
    window.localStorage.setItem("crisissense-locale", next);
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: DICTIONARIES[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
