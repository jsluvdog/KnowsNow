"use client";

import { createContext, useContext } from "react";
import { DICT, DEFAULT_LANG, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>(DEFAULT_LANG);

// The page's language comes from the route (/en or /zh); client components read it here.
export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useI18n() {
  const lang = useContext(LangContext);
  return { lang, t: DICT[lang] };
}
