import fs from "node:fs";
import path from "node:path";

// Shapes of one day's or one week's KnowsNow output (see BRIEF.md sections 4 and 4a).
// Optional English fields sit next to the Chinese ones, same name with an _en suffix.
// They come from data/<date>.en.json, merged at build time (see mergeEnglish below).
type GhEn = { name_en?: string; tagline_en?: string; desc_en?: string; tags_en?: string[] };
export type GhItem = {
  n: string; name: string; tagline: string; desc: string; tags: string[];
  url: string; stars: string; lang: string; owner: string; repo: string;
  /** Week files only: the day (New York date) the item was first pushed. */
  day?: string;
} & GhEn;
export type HfItem = {
  n: string; name: string; tagline: string; desc: string; tags: string[];
  url: string; meta: string[]; metaline: string; day?: string;
} & GhEn;
export type XHot = { n: string; text: string; url: string; text_en?: string; day?: string };
export type XItem = {
  /** `ago` is absent from week files. */
  n: string; time: string; ago?: string; title: string; note: string; url: string;
  title_en?: string; note_en?: string; day?: string;
  /** Posting time in ms since epoch, read from the post's id (see postTime). */
  ts?: number;
};
export type XGroup = { title: string; title_en?: string; items: XItem[] };

// `from`: set by withLatest when a day page shows an earlier day's picks.
export type GhSource = { headline: string; headline_en?: string; items: GhItem[]; from?: string };
export type HfSource = { headline: string; headline_en?: string; items: HfItem[]; from?: string };
export type XSource = {
  headline: string; headline_en?: string; footer: string; footer_en?: string; hot: XHot[]; groups: XGroup[];
};

// A missing or malformed source is null, so the page can say "unavailable today".
export type Sources = {
  gh: GhSource | null;
  hf: HfSource | null;
  x: XSource | null;
};
export type Day = Sources & { kind: "day"; date: string };
export type Week = Sources & {
  kind: "week";
  /** ISO week id, "2026-W44". */
  week: string;
  /** Monday and Sunday, New York dates. */
  from: string;
  to: string;
  /** Days of this week that have a day page, newest first. */
  pages: string[];
};
/** What a day or week page shows. */
export type Issue = Day | Week;

const DATA_DIR = path.join(process.cwd(), "data");
const WEEK_DIR = path.join(DATA_DIR, "week");
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEK_RE = /^\d{4}-W\d{2}$/;

export function listDates(): string[] {
  return fs
    .readdirSync(DATA_DIR)
    .map((f) => f.replace(/\.json$/, ""))
    .filter((d) => DATE_RE.test(d))
    .sort()
    .reverse();
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : null;

function parseGh(v: unknown): GhSource | null {
  const o = obj(v);
  return o ? { headline: str(o.headline), headline_en: o.headline_en as string | undefined, items: arr<GhItem>(o.items) } : null;
}

function parseHf(v: unknown): HfSource | null {
  const o = obj(v);
  return o ? { headline: str(o.headline), headline_en: o.headline_en as string | undefined, items: arr<HfItem>(o.items) } : null;
}

// X post ids carry their creation time: the top bits are ms since X's epoch
// (2010-11-04). No id in the link means no timestamp.
const X_EPOCH = 1288834974657n;
function postTime(url: unknown): number | undefined {
  const id = typeof url === "string" ? url.match(/\/status\/(\d{15,20})/)?.[1] : undefined;
  return id ? Number((BigInt(id) >> 22n) + X_EPOCH) : undefined;
}

function parseX(v: unknown): XSource | null {
  const o = obj(v);
  if (!o) return null;
  return {
    headline: str(o.headline),
    headline_en: o.headline_en as string | undefined,
    footer: str(o.footer),
    footer_en: o.footer_en as string | undefined,
    hot: arr<XHot>(o.hot),
    groups: arr<XGroup>(o.groups).map((g) => ({
      title: str(g.title),
      items: arr<XItem>(g.items).map((it) => ({ ...it, ts: postTime(it.url) })),
    })),
  };
}

function readJson(file: string): Record<string, unknown> | null {
  try {
    return obj(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return null;
  }
}

// Copy only *_en fields from an overlay entry onto its base entry; Chinese fields are
// never touched. Entries are matched by url, so order in the overlay does not matter.
function copyEn(target: object, from: unknown) {
  const src = obj(from);
  if (!src) return;
  for (const [k, v] of Object.entries(src)) if (k.endsWith("_en")) (target as Record<string, unknown>)[k] = v;
}
function mergeList(items: { url: string }[], overlay: unknown) {
  const byUrl = new Map(arr<{ url?: string }>(overlay).map((e) => [e.url, e]));
  for (const it of items) copyEn(it, byUrl.get(it.url));
}

function mergeEnglish(day: Sources, en: Record<string, unknown> | null) {
  if (!en) return;
  const gh = obj(en.gh), hf = obj(en.hf), x = obj(en.x);
  if (day.gh && gh) { copyEn(day.gh, gh); mergeList(day.gh.items, gh.items); }
  if (day.hf && hf) { copyEn(day.hf, hf); mergeList(day.hf.items, hf.items); }
  if (day.x && x) {
    copyEn(day.x, x);
    mergeList(day.x.hot, x.hot);
    mergeList(day.x.groups.flatMap((g) => g.items), x.items);
    const groups = new Map(arr<{ title?: string }>(x.groups).map((g) => [g.title, g]));
    for (const g of day.x.groups) copyEn(g, groups.get(g.title));
  }
}

function loadSources(dir: string, name: string): { raw: Record<string, unknown>; sources: Sources } {
  // Whole file missing or unreadable: every source shows as unavailable.
  const raw = readJson(path.join(dir, `${name}.json`)) ?? {};
  const sources: Sources = { gh: parseGh(raw.gh), hf: parseHf(raw.hf), x: parseX(raw.x) };
  mergeEnglish(sources, readJson(path.join(dir, `${name}.en.json`)));
  return { raw, sources };
}

export function loadDay(date: string): Day {
  if (!DATE_RE.test(date)) throw new Error(`Bad date: ${date}`);
  return { kind: "day", date, ...loadSources(DATA_DIR, date).sources };
}

// GitHub and Hugging Face are pushed once a day, and a morning run can be cut short. A day
// page without them shows the newest earlier picks from up to a week back, marked with `from`.
// Only for display: the search archive keeps each item on the day it was pushed.
const CARRY_DAYS = 7;

export function withLatest(day: Day): Day {
  const reach = new Date(`${day.date}T00:00:00Z`);
  reach.setUTCDate(reach.getUTCDate() - CARRY_DAYS);
  const earlier = listDates().filter((d) => d < day.date && d >= iso(reach));
  const out: Day = { ...day };
  if (!out.gh?.items.length) {
    for (const d of earlier) {
      const gh = loadDay(d).gh;
      if (gh?.items.length) { out.gh = { ...gh, from: d }; break; }
    }
  }
  if (!out.hf?.items.length) {
    for (const d of earlier) {
      const hf = loadDay(d).hf;
      if (hf?.items.length) { out.hf = { ...hf, from: d }; break; }
    }
  }
  return out;
}

/** Week ids that have a file in data/week/, newest first. */
export function listWeeks(): string[] {
  if (!fs.existsSync(WEEK_DIR)) return [];
  return fs
    .readdirSync(WEEK_DIR)
    .map((f) => f.replace(/\.json$/, ""))
    .filter((w) => WEEK_RE.test(w))
    .sort()
    .reverse();
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

// The ISO week a New York date belongs to: weeks run Monday to Sunday, and week 1 is
// the one with the year's first Thursday. Dates are calendar days, so UTC maths is exact.
export function weekOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const thursday = new Date(d);
  thursday.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const year = thursday.getUTCFullYear();
  const n = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 / 7) + 1;
  return `${year}-W${String(n).padStart(2, "0")}`;
}

// Monday and Sunday of an ISO week.
function weekRange(week: string): { from: string; to: string } {
  const [year, n] = week.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(4 - ((jan4.getUTCDay() + 6) % 7) + (n - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { from: iso(monday), to: iso(sunday) };
}

export function loadWeek(week: string): Week {
  if (!WEEK_RE.test(week)) throw new Error(`Bad week: ${week}`);
  const { raw, sources } = loadSources(WEEK_DIR, week);
  const range = weekRange(week);
  // The file's own range wins when it is well formed; the week id fills any gap.
  const from = DATE_RE.test(str(raw.from)) ? str(raw.from) : range.from;
  const to = DATE_RE.test(str(raw.to)) ? str(raw.to) : range.to;
  const pages = listDates().filter((d) => d >= from && d <= to);
  // `day` is optional (an item never pushed in a daily has none); a malformed one counts as missing.
  const all: { day?: unknown }[] = [
    ...(sources.gh?.items ?? []), ...(sources.hf?.items ?? []),
    ...(sources.x?.hot ?? []), ...(sources.x?.groups.flatMap((g) => g.items) ?? []),
  ];
  for (const it of all) if (typeof it.day !== "string" || !DATE_RE.test(it.day)) delete it.day;
  return { kind: "week", week, from, to, pages, ...sources };
}

/**
 * Paths (after /<lang>/) the Daily / Weekly toggle goes to; null = no week yet.
 * Live pages (/<lang>/ and /<lang>/w/) link to live targets, dated pages to dated ones.
 */
export function editionLinks(issue: Issue, live = false): { daily: string; weekly: string | null } {
  const weeks = listWeeks();
  const latestDay = listDates()[0];
  if (issue.kind === "week") {
    const day = issue.pages[0] ?? latestDay;
    const daily = live && day === latestDay ? "" : `d/${day}/`;
    return { daily, weekly: live ? "w/" : `w/${issue.week}/` };
  }
  // A week file that exists for this day, else the newest week.
  const own = weekOf(issue.date);
  const week = weeks.includes(own) ? own : weeks[0];
  return { daily: live ? "" : `d/${issue.date}/`, weekly: week ? (live ? "w/" : `w/${week}/`) : null };
}

export { xGroupLabel } from "./x-groups";

export const counts = (day: Sources) => {
  const x = day.x ? day.x.groups.reduce((s, g) => s + g.items.length, 0) : 0;
  const github = day.gh?.items.length ?? 0;
  const hf = day.hf?.items.length ?? 0;
  return { x, github, hf, all: x + github + hf };
};
