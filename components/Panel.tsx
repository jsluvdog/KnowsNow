"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { Issue } from "@/lib/data";
import { close, useExperience, type Src } from "@/lib/experience";
import { type Counts } from "./Bubbles";
import { useI18n } from "./I18nProvider";
import { PanelContent } from "./PanelContent";

// Full-viewport glass panel shown while viewing: the day's (or week's) items for the selected source.
// Switching source crossfades the body; the panel itself stays put.
export function Panel({ counts, day }: { counts: Counts; day: Issue }) {
  const { lang, t } = useI18n();
  const { panel, src } = useExperience();
  const [top, setTop] = useState(0);
  const lastSrc = useRef<Src | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  if (src) lastSrc.current = src;

  // On narrow screens the panel starts below the bubble row so bubbles stay usable.
  useLayoutEffect(() => {
    if (!panel) return;
    const measure = () => {
      const narrow = window.innerWidth < 861;
      const b = document.getElementById("bubbles")?.getBoundingClientRect();
      setTop(narrow && b ? Math.round(b.bottom + 12) : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [panel]);

  // The page behind neither scrolls nor takes focus while the panel is open, so Tab
  // runs bubbles -> panel and never reaches the hidden copy of the same items.
  useEffect(() => {
    document.documentElement.style.overflow = panel ? "hidden" : "";
    const content = document.getElementById("content");
    if (content) content.inert = panel;
  }, [panel]);

  // Closing from inside the panel returns focus to the bubble that opened it.
  const closeAndRefocus = () => {
    const from = lastSrc.current;
    close();
    if (from) document.querySelector<HTMLButtonElement>(`#bubbles [data-src="${from}"]`)?.focus();
  };

  useEffect(() => {
    if (panel) return;
    const panelEl = document.getElementById("panel");
    if (panelEl?.contains(document.activeElement) && lastSrc.current) {
      document.querySelector<HTMLButtonElement>(`#bubbles [data-src="${lastSrc.current}"]`)?.focus();
    }
  }, [panel]);

  const shown = src ?? lastSrc.current;

  // A new source starts at its top.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [shown]);

  return (
    // Reduced motion: transforms are dropped, opacity fades remain.
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {panel && shown && (
          <motion.section
            id="panel"
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.22 } }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ top }}
            className="glass fixed inset-x-2 bottom-2 z-20 overflow-hidden rounded-[28px] desk:inset-3 desk:!top-3"
          >
            <button
              type="button"
              aria-label={t.panel.close}
              onClick={closeAndRefocus}
              className="absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full bg-ink text-white transition-transform hover:scale-105"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
            {/* Focusable so the keyboard can scroll it; links inside take focus as usual. */}
            <div
              ref={scroller}
              tabIndex={0}
              role="region"
              aria-label={t.panel.region(t.sources.labels[shown])}
              className="panel-scroll h-full overflow-y-auto overscroll-contain px-5 pb-16 pt-6 desk:pl-[calc(var(--bubbles-x)+256px+56px)] desk:pr-16 desk:pt-24"
            >
              {/* Two layers in one grid cell, so the old source fades out while the new one fades in. */}
              <div className="grid max-w-[1040px] [&>*]:col-start-1 [&>*]:row-start-1">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={shown}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.2, delay: 0.06 } }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    className="min-w-0"
                  >
                    <p className="pr-14 font-terminal text-[20px] leading-none text-ink-2 desk:pr-0">
                      {day.kind === "week"
                        ? // Narrow screens wrap only between the parts, never inside a date.
                          t.panel.week(day.week, t.content.range(day.from, day.to), counts[shown]).split(" · ").map((part, i) => (
                            <Fragment key={i}>{i > 0 && " · "}<span className="whitespace-nowrap">{part}</span></Fragment>
                          ))
                        : t.panel.today(counts[shown])}
                    </p>
                    <h2 className="mt-4 pr-14 font-terminal text-[56px] leading-[0.95] desk:pr-0 desk:text-[92px]">
                      {t.sources.labels[shown]}
                    </h2>
                    <div>
                      <PanelContent day={day} src={shown} l={{ lang, t, week: day.kind === "week" ? { pages: day.pages } : undefined }} />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
