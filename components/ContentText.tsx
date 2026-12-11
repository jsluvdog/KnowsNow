import type { Dict, Lang } from "@/lib/i18n";
import { PostTime } from "./PostTime";

// Shared by the plain HTML page (DayContent) and the glass panel (PanelContent).
// `week` is set on week pages: the days of that week that have their own page.
export type L = { lang: Lang; t: Dict; week?: { pages: string[] } };

/** Week pages: the day an item was first pushed, linked to that day's page when it has one. */
export function DayTag({ day, l, linkClass = "underline underline-offset-2" }: { day?: string; l: L; linkClass?: string }) {
  if (!day) return null;
  const label = <time dateTime={day}>{l.t.content.day(day)}</time>;
  return l.week?.pages.includes(day) ? (
    <a className={linkClass} href={`/${l.lang}/d/${day}/`}>{label}</a>
  ) : (
    label
  );
}

/** Day pages: "No new picks today. These are from <day>." when a source shows an earlier day's picks. */
export function CarriedFrom({ from, l, className, linkClass = "underline underline-offset-2" }: { from?: string; l: L; className: string; linkClass?: string }) {
  if (!from) return null;
  const [before, after] = l.t.content.carried;
  return (
    <p className={className}>
      {before}
      <a className={linkClass} href={`/${l.lang}/d/${from}/`}><time dateTime={from}>{l.t.content.day(from)}</time></a>
      {after}
    </p>
  );
}

export const unavailable =(name: string, l: L) => (l.week ? l.t.content.unavailableWeek : l.t.content.unavailable)(name);
export const emptyGroup = (l: L) => (l.week ? l.t.content.emptyGroupWeek : l.t.content.emptyGroup);

// One piece of news text in the page's language. /zh always shows the Chinese field;
// /en shows the English field, or the Chinese one with a small "Chinese only" tag.
export function Txt({ zh, en, l }: { zh: string; en?: string; l: L }) {
  if (l.lang === "zh" || en) return <>{l.lang === "zh" ? zh : en}</>;
  return (
    <>
      <span lang="zh-Hans">{zh}</span>
      <ChineseOnly t={l.t} />
    </>
  );
}

// Project and model names are usually Latin already; only a name with Chinese in it
// needs a name_en.
const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
export const nameEn = (it: { name: string; name_en?: string }) => it.name_en ?? (CJK.test(it.name) ? undefined : it.name);

export function ChineseOnly({ t }: { t: Dict }) {
  return (
    <span className="ml-2 inline-block rounded border border-ink/15 px-1.5 py-px align-[1px] text-[11px] leading-4 text-ink-2">
      {t.content.chineseOnly}
    </span>
  );
}

export function Tags({ tags, en, l, className = "mt-2" }: { tags: string[]; en?: string[]; l: L; className?: string }) {
  const shown = l.lang === "en" && en?.length ? en : tags;
  if (!shown?.length) return null;
  const zhOnly = l.lang === "en" && !en?.length;
  return (
    <ul className={`${className} flex flex-wrap gap-2 text-xs text-ink-2`} aria-label={l.t.content.tags} lang={zhOnly ? "zh-Hans" : undefined}>
      {shown.map((tag) => (
        <li key={tag} className="rounded border border-ink/15 px-1.5 py-0.5">{tag}</li>
      ))}
      {zhOnly && (
        <li lang="en" className="self-center">
          <ChineseOnly t={l.t} />
        </li>
      )}
    </ul>
  );
}

/** An X item's time line on any page. Week pages show the item's day and its New York
 *  time exactly as in the data, never converted, so the time always matches the day. */
export function XTime({ it, date, l }: { it: { ts?: number; time: string; day?: string }; date: string; l: L }) {
  if (!l.week) return <PostTime ts={it.ts} time={it.time} date={date} />;
  return (
    <>
      <DayTag day={it.day} l={l} />
      {it.day && " · "}
      <time dateTime={it.ts !== undefined ? new Date(it.ts).toISOString() : undefined}>{it.time}</time>
    </>
  );
}
