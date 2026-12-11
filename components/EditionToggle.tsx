"use client";

import { useState } from "react";
import { setEdition, useExperience, type Edition } from "@/lib/experience";
import { GlassFilter } from "./ui/liquid-radio";
import { useI18n } from "./I18nProvider";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";

const OPTIONS: Edition[] = ["daily", "weekly"];

// The selected pill is the group's ::after, sliding by data-state.
const GROUP = "group relative inline-grid grid-cols-[1fr_1fr] items-center gap-0 text-[13px] font-medium tracking-[-0.01em] after:absolute after:inset-y-0 after:w-1/2 after:rounded-[11px] after:bg-white after:shadow-[0_0_6px_rgba(0,0,0,0.03),0_2px_6px_rgba(0,0,0,0.08),inset_3px_3px_0.5px_-3px_rgba(0,0,0,0.9),inset_-3px_-3px_0.5px_-3px_rgba(0,0,0,0.85),inset_1px_1px_1px_-0.5px_rgba(0,0,0,0.6),inset_-1px_-1px_1px_-0.5px_rgba(0,0,0,0.6),inset_0_0_6px_6px_rgba(0,0,0,0.12),inset_0_0_2px_2px_rgba(0,0,0,0.06),0_0_12px_rgba(255,255,255,0.15)] after:transition-transform after:duration-300 after:[transition-timing-function:cubic-bezier(0.16,1,0.3,1)] has-[:focus-visible]:after:outline has-[:focus-visible]:after:outline-2 has-[:focus-visible]:after:outline-ink/60 data-[state=daily]:after:translate-x-0 data-[state=weekly]:after:translate-x-full";
// Each label keeps the English width (73.1px) so the header does not move between
// languages; phones drop that and the padding shrinks, so the language links fit on a 320px screen.
const ITEM =
  "relative z-10 inline-flex h-full cursor-pointer select-none items-center justify-center whitespace-nowrap px-2.5 sm:min-w-[73.1px] sm:px-4 transition-colors duration-300";
const tone = (on: boolean) => (on ? "text-ink" : "text-[#8f9096] hover:text-ink-2");

function Glass() {
  return (
    <div
      className="absolute top-0 left-0 isolate -z-10 h-full w-full overflow-hidden rounded-[11px]"
      style={{ filter: 'url("#radio-glass")' }}
    />
  );
}

type Links = { daily: string; weekly: string | null };

// White liquid-glass segmented control. Once a week exists it is navigation: two links
// between this page's day and week (BRIEF 4a), keeping ?src= so the open source stays
// open. Before that, Weekly is a Radix radio that only shows "coming soon" in the greeting.
export function EditionToggle({ current, links }: { current: Edition; links: Links }) {
  return links.weekly ? <EditionLinks current={current} links={{ ...links, weekly: links.weekly }} /> : <ComingSoon />;
}

function EditionLinks({ current, links }: { current: Edition; links: Record<Edition, string> }) {
  const { lang, t } = useI18n();
  // The pill starts sliding at once; the next page then loads with it in place.
  const [shown, setShown] = useState(current);
  return (
    <div className="inline-flex h-10 rounded-[14px] bg-[#f1f1f2] p-[3px]">
      {/* Each link draws its own focus ring; the pill's ring is for the radio version. */}
      <nav aria-label={t.header.edition} data-state={shown} className={GROUP.replace(/has-\[:focus-visible\]:\S+/g, "")}>
        <Glass />
        {OPTIONS.map((id) => (
          <a
            key={id}
            href={`/${lang}/${links[id]}`}
            aria-current={id === current ? "page" : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              if (id === current) return;
              setShown(id);
              window.location.href = `/${lang}/${links[id]}${window.location.search}`;
            }}
            className={`${ITEM} ${tone(shown === id)} rounded-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink/60`}
          >
            {t.header[id]}
          </a>
        ))}
        <GlassFilter />
      </nav>
    </div>
  );
}

function ComingSoon() {
  const { edition } = useExperience();
  const { t } = useI18n();
  return (
    <div className="inline-flex h-10 rounded-[14px] bg-[#f1f1f2] p-[3px]">
      <RadioGroup
        aria-label={t.header.edition}
        value={edition}
        onValueChange={(v) => setEdition(v as Edition)}
        data-state={edition}
        className={GROUP}
      >
        <Glass />
        {OPTIONS.map((id) => (
          <label key={id} className={`${ITEM} ${tone(edition === id)}`}>
            {t.header[id]}
            <RadioGroupItem value={id} className="sr-only" />
          </label>
        ))}
        <GlassFilter />
      </RadioGroup>
    </div>
  );
}
