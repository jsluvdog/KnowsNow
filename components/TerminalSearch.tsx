"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useExperience } from "@/lib/experience";
import { HTML_LANG, isLang, type Dict } from "@/lib/i18n";
import { switchLang } from "@/lib/lang-switch";
import { search, type Hit, type Line } from "@/lib/search";
import { lookAt } from "./scene/gaze";
import { useI18n } from "./I18nProvider";

// The prompt under the greeting: a real text field in the same pixel face, and the
// answers printed below it as terminal lines. Searching happens only on Enter.

type Seg = { text: string; href?: string; cls?: string; lang?: string };
type Out = { id: number; segs: Seg[]; cls?: string; shown: number };
type Printed = Seg[] | { segs: Seg[]; cls: string };

const CHARS_PER_FRAME = 5;
const MAX_LINES = 240;
const MAX_ROWS = 5; // the field grows to this many lines, then scrolls

const len = (segs: Seg[]) => segs.reduce((n, s) => n + s.text.length, 0);
const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const oneSpace = (s: string) => s.replace(/\s+/g, " ").trim();

function hitLines(h: Hit, t: Dict): Printed[] {
  const s = t.search;
  const where = h.live ? `${s.sources[h.source]} · ${s.live}` : s.sources.archive;
  const head: Seg[] = [
    { text: `[${where}] `, cls: "term-tag" },
    { text: h.name, cls: "term-name", lang: h.zhOnly ? HTML_LANG.zh : undefined },
    // The count never splits from its star or heart.
    ...(h.meta ? [{ text: "  " }, { text: h.meta.replace(/ /g, "\u00a0"), cls: "term-dim" }] : []),
  ];
  // Description (or, from the AI search, why it fits) and link are indented; a wrapped
  // line keeps the indent.
  const lines: Printed[] = [head];
  if (h.reason) {
    lines.push({ cls: "term-indent term-hang term-reason", segs: [{ text: "↳ ", cls: "term-dim" }, { text: h.reason }] });
  } else if (h.line) {
    lines.push({
      cls: "term-indent",
      segs: [
        { text: h.line, lang: h.zhOnly ? HTML_LANG.zh : undefined },
        ...(h.zhOnly ? [{ text: ` (${t.content.chineseOnly})`, cls: "term-dim" }] : []),
      ],
    });
  }
  lines.push({ cls: "term-indent term-hang", segs: [{ text: "→ ", cls: "term-dim" }, { text: displayUrl(h.url), href: h.url }] });
  return lines;
}

// Besides results, only a few things get a line: what was actually searched (the AI's
// searches, or the translated keywords), why the AI step was skipped, and a source that
// failed. An empty source says nothing; one line at the end covers "nothing found".
function failureText(l: Exclude<Line, { type: "hit" }>, t: Dict) {
  if (l.type === "searching") return t.search.searchingFor(l.terms);
  if (l.type === "ai-searching") return t.search.aiSearching(l.queries);
  if (l.type === "notice") return t.search.notice[l.notice];
  const name = t.search.names[l.source];
  if (l.type === "limited") return t.search.limited(name, l.seconds);
  if (l.type === "offline") return t.search.offline(name);
  if (l.type === "timeout") return t.search.timeout(name);
  return null;
}

export function TerminalSearch({ visible }: { visible: boolean }) {
  const { lang, t } = useI18n();
  const { phase } = useExperience();
  const [value, setValue] = useState("");
  const [out, setOut] = useState<Out[]>([]);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const [caretAtEnd, setCaretAtEnd] = useState(true);
  const field = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLSpanElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const current = useRef<AbortController | null>(null); // the running query, if any
  const follow = useRef(true); // keep the newest line in view until the reader scrolls

  // Ids are handed out here, not inside the state update: React may run an updater
  // late or (in development) twice, and the ids must match what was printed.
  // A new query (or command) wipes the previous answer; only its own lines remain. The
  // query itself is shown as a fixed line above them, so it never scrolls out of view.
  const [asked, setAsked] = useState<string | null>(null);
  const fresh = useCallback((q: string | null) => {
    setAsked(q);
    setOut([]);
    if (log.current) log.current.scrollTop = 0;
  }, []);

  const print = useCallback((lines: Printed[], cls?: string) => {
    const instant = reduced();
    const added = lines.map((l) => {
      const segs = Array.isArray(l) ? l : l.segs;
      const c = [cls, Array.isArray(l) ? undefined : l.cls].filter(Boolean).join(" ") || undefined;
      return { id: nextId.current++, segs, cls: c, shown: instant ? len(segs) : 0 };
    });
    setOut((o) => [...o, ...added].slice(-MAX_LINES));
  }, []);

  // Typewriter: reveal the first unfinished line a few characters per frame, faster
  // when a lot is waiting. Every line is in the DOM whole from the start (the rest is
  // transparent), so nothing reflows while it types and screen readers get full lines.
  const typing = out.some((l) => l.shown < len(l.segs));
  useEffect(() => {
    if (!typing) return;
    let raf = requestAnimationFrame(function step() {
      setOut((o) => {
        const backlog = o.reduce((n, l) => n + len(l.segs) - l.shown, 0);
        let budget = Math.max(CHARS_PER_FRAME, Math.ceil(backlog / 45));
        return o.map((l) => {
          const rest = len(l.segs) - l.shown;
          if (!budget || rest <= 0) return l;
          const step = Math.min(rest, budget);
          budget -= step;
          return { ...l, shown: l.shown + step };
        });
      });
      raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [typing]);

  // The newest line (the one being typed, or the last) stays in view: inside the
  // results column on desktop, in the page on phones. Scrolling by hand stops this
  // until the next query.
  useLayoutEffect(() => {
    const el = log.current;
    if (!el || !follow.current || !out.length) return;
    const target = out.find((l) => l.shown < len(l.segs)) ?? out[out.length - 1];
    const line = el.querySelector<HTMLElement>(`[data-line="${target.id}"]`);
    if (!line) return;
    const b = line.getBoundingClientRect();
    if (el.scrollHeight > el.clientHeight) {
      const box = el.getBoundingClientRect();
      if (b.bottom > box.bottom) el.scrollTop += b.bottom - box.bottom;
    } else if (b.bottom > window.innerHeight - 8) {
      window.scrollBy(0, b.bottom - window.innerHeight + 8);
    }
  }, [out]);
  useEffect(() => {
    const stop = () => (follow.current = false);
    const el = log.current;
    el?.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
    return () => {
      el?.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
    };
  }, []);

  // Back to the field after every answer, unless the reader has moved on to a link.
  const refocus = () => {
    const a = document.activeElement;
    if (!a || a === document.body || a === field.current) field.current?.focus({ preventScroll: true });
  };

  const runQuery = useCallback(
    async (q: string) => {
      // A new Enter replaces the running query: its requests are aborted, its
      // remaining lines are never printed.
      current.current?.abort();
      const ctl = new AbortController();
      current.current = ctl;
      follow.current = true;
      setBusy(true);
      fresh(q);
      let hits = 0;
      try {
        for await (const l of search(q, lang, ctl.signal)) {
          if (ctl.signal.aborted) return;
          if (l.type === "hit") {
            hits++;
            print(hitLines(l.hit, t));
          } else {
            const text = failureText(l, t);
            if (text) print([[{ text }]], "term-dim");
          }
        }
        if (!ctl.signal.aborted) print([[{ text: t.search.done(hits) }]], "term-dim");
      } catch {
        if (!ctl.signal.aborted) print([[{ text: t.search.offline(t.search.names.archive) }]], "term-dim");
      } finally {
        if (current.current === ctl) {
          current.current = null;
          setBusy(false);
          refocus();
        }
      }
    },
    [fresh, lang, print, t],
  );

  const submit = (raw: string) => {
    const q = oneSpace(raw);
    if (!q) return;
    setValue("");
    setCaretAtEnd(true);
    if (!q.startsWith("/")) return void runQuery(q);
    const [cmd, arg] = q.toLowerCase().split(" ");
    follow.current = true;
    if (cmd !== "/lang") {
      current.current?.abort();
      current.current = null;
      setBusy(false);
      fresh(cmd === "/clear" ? null : q);
    }
    if (cmd === "/help") return print(t.search.help.map((h) => [{ text: h }]));
    if (cmd === "/clear") return;
    if (cmd === "/lang") return switchLang(arg && isLang(arg) ? arg : lang === "en" ? "zh" : "en");
    print([[{ text: t.search.unknown(cmd) }]]);
  };

  // The field grows with its text up to MAX_ROWS lines (fewer when the desktop column
  // has less room left), then scrolls. The mirror behind it wraps the same text the same
  // way, so the blinking underscore sits after the last character even on a wrapped line.
  const fit = useCallback(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    const line = parseFloat(getComputedStyle(el).lineHeight);
    const slot = el.closest<HTMLElement>(".greeting-slot");
    const room = slot && getComputedStyle(slot).position === "absolute"
      ? slot.getBoundingClientRect().bottom - el.getBoundingClientRect().top
      : Infinity;
    const rows = Math.max(2, Math.min(MAX_ROWS, Math.floor(room / line)));
    const h = `${Math.min(el.scrollHeight, line * rows)}px`;
    el.style.height = h;
    if (mirror.current) {
      mirror.current.style.height = h;
      mirror.current.scrollTop = el.scrollTop;
    }
  }, []);
  useLayoutEffect(fit, [value, fit, t]);
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const ro = new ResizeObserver(fit);
    ro.observe(el.parentElement ?? el);
    return () => ro.disconnect();
  }, [fit]);

  const syncCaret = () => {
    const el = field.current;
    if (!el) return;
    if (mirror.current) mirror.current.scrollTop = el.scrollTop;
    setCaretAtEnd(el.selectionStart === el.value.length && el.selectionEnd === el.value.length);
  };

  // While the field has focus the character looks at it.
  useEffect(() => {
    lookAt.el = focused ? field.current : null;
    return () => {
      lookAt.el = null;
    };
  }, [focused]);

  // A query still running when the page goes away is cancelled.
  useEffect(() => () => current.current?.abort(), []);

  const shown = visible && phase === "idle";
  return (
    <motion.div
      initial={false}
      animate={{ opacity: shown ? 1 : 0 }}
      transition={{ duration: 0.4 }}
      inert={!shown}
      className="under-panel terminal-search flex min-h-0 min-w-0 flex-1 flex-col font-terminal"
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
        className="terminal-core term-prompt relative mt-[0.35em] flex items-start gap-[0.5em] text-[24px] leading-[1.25] desk:text-[29px]"
      >
        <span aria-hidden="true" className="shrink-0">{">"}</span>
        <span className="term-field relative grid min-w-0 flex-1">
          <textarea
            ref={field}
            rows={1}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={500}
            aria-label={t.search.label}
            placeholder={t.search.placeholder}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              requestAnimationFrame(syncCaret);
            }}
            onSelect={syncCaret}
            onScroll={syncCaret}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            // Keys typed here belong to the field: Esc, arrows and letters must not reach
            // the page's own shortcuts (closing the panel, skipping the intro).
            onKeyDown={(e) => {
              e.stopPropagation();
              // Enter sends; Shift+Enter is a new line; Enter that confirms an IME
              // candidate (Chinese input) is left to the IME.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                submit(value);
              }
              if (e.key === "Escape") {
                if (value) setValue("");
                else field.current?.blur();
              }
            }}
            onKeyUp={(e) => e.stopPropagation()}
            data-typing={value ? "" : undefined}
            className={`term-input col-start-1 row-start-1 block w-full resize-none overflow-y-auto bg-transparent p-0 outline-none ${
              caretAtEnd ? "caret-transparent" : ""
            }`}
          />
          {/* The mirror draws the placeholder (in exactly the greeting's style, which the
              browser's own placeholder cannot take) and the blinking underscore after the
              text or the placeholder. */}
          <span
            ref={mirror}
            aria-hidden="true"
            className="term-mirror pointer-events-none col-start-1 row-start-1 overflow-hidden"
          >
            {value ? <span className="invisible">{value}</span> : <span>{t.search.placeholder}</span>}
            {caretAtEnd && <span className={busy ? "" : "caret"}>_</span>}
          </span>
        </span>
      </form>
      <div
        role="log"
        aria-live="polite"
        aria-label={t.search.results}
        className="term-out mt-2 flex min-h-0 min-w-0 flex-1 flex-col text-[18px] leading-[1.2] desk:text-[20px]"
      >
        {asked && <p className="term-line term-echo shrink-0">{`> ${asked}`}</p>}
        <div ref={log} className="term-log min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
        {out.map((l) => {
          let left = l.shown;
          return (
            <p key={l.id} data-line={l.id} className={`term-line ${l.cls ?? ""}`}>
              {l.segs.map((s, i) => {
                const vis = Math.max(0, Math.min(s.text.length, left));
                left -= s.text.length;
                const body = (
                  <>
                    <span className="typed">{s.text.slice(0, vis)}</span>
                    {vis < s.text.length && <span className="untyped">{s.text.slice(vis)}</span>}
                  </>
                );
                return s.href ? (
                  <a key={i} href={s.href} target="_blank" rel="noopener noreferrer" className={`term-link ${s.cls ?? ""}`}>
                    {body}
                  </a>
                ) : (
                  <span key={i} lang={s.lang} className={s.cls}>
                    {body}
                  </span>
                );
              })}
            </p>
          );
        })}
        </div>
      </div>
    </motion.div>
  );
}
