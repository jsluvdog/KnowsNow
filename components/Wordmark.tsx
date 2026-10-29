"use client";

import { close } from "@/lib/experience";
import { useI18n } from "./I18nProvider";

// Already on the page: go "home" in place (close any source, scroll up) instead of
// reloading. The href still works without JavaScript. The letters carry a static
// brushed-metal finish (see .metal-text); they are real text, so screen readers read them.
export function Wordmark({ path }: { path: string }) {
  const { lang } = useI18n();
  return (
    <a
      href={`/${lang}/${path}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        close();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className="metal-text shrink-0 text-[22px] leading-none min-[380px]:text-[24px] font-semibold tracking-[-0.04em] desk:text-[30px]"
    >
      KnowsNow
    </a>
  );
}
