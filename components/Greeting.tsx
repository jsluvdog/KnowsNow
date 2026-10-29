"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { useExperience } from "@/lib/experience";
import { useIntroStage } from "@/lib/intro";
import { PixelHandHeart } from "./icons/PixelHandHeart";
import { useI18n } from "./I18nProvider";

// A line can end with the pixel heart icon, which "types" as one extra character.
// The words come from the dictionary; the last line carries the heart.
type Line = { text: string; icon?: boolean };
const CHAR_MS = 38;
const LINE_PAUSE_MS = 280;

const lineLength = (l: Line) => l.text.length + (l.icon ? 1 : 0);
const splitLastWord = (text: string): [string, string] => {
  const i = text.lastIndexOf(" ");
  return i < 0 ? ["", text] : [text.slice(0, i + 1), text.slice(i + 1)];
};
const length = (lines: Line[]) => lines.reduce((n, l) => n + lineLength(l), 0);

// Terminal text next to the character. Types itself out line by line, then hands the
// cursor to the search prompt below it. Decorative; the real content is elsewhere.
export function Greeting({ onDone }: { onDone?: () => void }) {
  const { phase, edition } = useExperience();
  const { t } = useI18n();
  const base = useMemo<Line[]>(
    () => t.greeting.lines.map((text, i, all) => ({ text, icon: i === all.length - 1 })),
    [t],
  );
  const lines = useMemo(() => (edition === "weekly" ? [...base, { text: t.greeting.weekly }] : base), [edition, base, t]);
  const total = length(lines);
  const [shown, setShown] = useState(0);
  const [ready, setReady] = useState(false);

  // Types itself out on every page load; with reduced motion it appears at once.
  // During the opening sequence, typing waits for its turn (after the bubbles).
  const intro = useIntroStage();
  const introAllows = intro === "off" || intro === "greet" || intro === "done";
  useEffect(() => {
    if (!introAllows) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) setShown(length(base));
    const t = setTimeout(() => setReady(true), reduced || intro !== "off" ? 0 : 600);
    return () => clearTimeout(t);
  }, [introAllows, intro, base]);

  // Type towards the current target; removing the weekly line trims instantly.
  useEffect(() => {
    if (!ready) return;
    if (shown > total) return setShown(total);
    if (shown === total) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(total);
    let acc = 0;
    const atLineStart = lines.some((l) => (acc += lineLength(l)) === shown);
    const delay = (shown === 0 || atLineStart ? LINE_PAUSE_MS : 0) + CHAR_MS + Math.random() * 30;
    const t = setTimeout(() => setShown((n) => n + 1), delay);
    return () => clearTimeout(t);
  }, [ready, shown, total, lines]);

  let left = shown;
  const rendered = lines
    .map((line) => {
      const part = { text: line.text.slice(0, Math.max(0, left)), icon: !!line.icon && left > line.text.length };
      left -= lineLength(line);
      return part;
    })
    .filter((part, i) => part.text.length > 0 || i === 0);

  const done = shown >= total;
  // Once typed, the blinking cursor moves down to the search prompt.
  useEffect(() => {
    if (done && ready) onDone?.();
  }, [done, ready, onDone]);
  const text = rendered.map((part, i) => (
    <div key={i} className="flex gap-[0.5em]">
      <span className="shrink-0">{">"}</span>
      <span>
        {splitLastWord(part.text)[0]}
        {/* Keep the last word, icon and cursor together so they never wrap apart. */}
        <span className="whitespace-nowrap">
          {splitLastWord(part.text)[1]}
          {part.icon && <PixelHandHeart className="heart-icon ml-[0.35em] inline-block size-[21px] align-baseline" />}
          {i === rendered.length - 1 && !done && <span>_</span>}
        </span>
      </span>
    </div>
  ));

  // Two stacked copies of the same text: the glyphs, and a lighter sweep on top that
  // passes over the letters once typing is done.
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      animate={{ opacity: phase === "idle" && ready ? 1 : 0 }}
      transition={{ duration: 0.4 }}
      className="terminal relative font-terminal text-[23px] leading-[1.25] desk:text-[29px]"
    >
      <div className="terminal-core">{text}</div>
      {done && <div className="terminal-sweep">{text}</div>}
    </motion.div>
  );
}
