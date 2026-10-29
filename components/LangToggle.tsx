"use client";

import { Fragment } from "react";
import { HTML_LANG, LANGS, type Lang } from "@/lib/i18n";
import { switchLang } from "@/lib/lang-switch";
import { useI18n } from "./I18nProvider";

const LABEL: Record<Lang, { short: string; name: string }> = {
  en: { short: "EN", name: "English" },
  zh: { short: "中", name: "中文" },
};

// "EN / 中": plain links to the same page in the other language (so it works without JS).
// With JS, clicking keeps the current ?src= state and remembers the choice; this toggle is
// the only thing that sets the remembered language (the browser language is never used).
export function LangToggle({ path }: { path: string }) {
  const { lang, t } = useI18n();
  return (
    // 44px tap targets, but -my-0.5 keeps the row at the 40px of the Daily/Weekly control.
    <nav aria-label={t.header.language} className="flex h-10 items-center text-[13px] font-medium tracking-[-0.01em]">
      {LANGS.map((to, i) => {
        const href = `/${to}/${path}`;
        const current = to === lang;
        return (
          <Fragment key={to}>
            {i > 0 && <span aria-hidden="true" className="px-0.5 text-ink-2/60">/</span>}
            <a
              href={href}
              hrefLang={HTML_LANG[to]}
              lang={HTML_LANG[to]}
              aria-current={current ? "true" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                switchLang(to);
              }}
              className={`-my-0.5 inline-flex min-h-11 min-w-8 items-center justify-center rounded-md px-1.5 transition-colors ${
                current ? "text-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              {LABEL[to].short}
              {/* Spoken as "EN (English)": the accessible name starts with the visible text. */}
              <span className="sr-only"> ({LABEL[to].name})</span>
            </a>
          </Fragment>
        );
      })}
    </nav>
  );
}
