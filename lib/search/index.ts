// search(query, lang): the one entry point the terminal calls. It yields lines as each
// source answers: the site's own archive first, then live GitHub and Hugging Face
// results, all fetched straight from the visitor's browser (no key, no server of ours).
// An optional AbortSignal cancels it (the terminal does this when a new query starts).
//
// With an AI endpoint configured (NEXT_PUBLIC_AI_ENDPOINT, the Worker in /worker), the
// question is first turned into searches by the AI, the results are merged and filtered
// here, and the AI picks and explains the best ones. Without it, or whenever the Worker
// cannot answer, the keyword search (glossary + key terms) runs instead.

import type MiniSearch from "minisearch";
import type { Lang } from "@/lib/i18n";
import { INDEX_OPTIONS, SEARCH_OPTIONS, type ArchiveDoc, type ArchiveSrc } from "./archive";
import { keywords, queryTerms, wantsTrending, words as wordsOf } from "./terms";

export type Source = "archive" | "github" | "hf-models" | "hf-spaces" | "hf-datasets";

export type Hit = {
  source: Source;
  live: boolean;
  kind?: ArchiveSrc; // archive hits: which daily section they came from
  date?: string; // archive hits: the day they were pushed
  name: string;
  line: string;
  meta: string; // "★ 1.2k", "♥ 315"…
  url: string;
  zhOnly?: boolean;
  reason?: string; // AI search: why this result fits the question
};

/** Why the AI step was skipped; the terminal says so in one line. */
export type AiNotice = "resting" | "limit-ip" | "limit-global" | "unranked";

export type Line =
  | { type: "searching"; terms: string } // the English words actually searched, when translated
  | { type: "ai-searching"; queries: string[] } // the searches the AI wrote
  | { type: "notice"; notice: AiNotice }
  | { type: "hit"; hit: Hit }
  | { type: "none"; source: Source }
  | { type: "limited"; source: Source; seconds: number }
  | { type: "offline"; source: Source }
  | { type: "timeout"; source: Source }
  | { type: "skipped"; source: Source; reason: "no-keywords" };

const LIMITS = { archive: 5, github: 5, "hf-models": 4, "hf-spaces": 3, "hf-datasets": 3 } as const;
const TIMEOUT_MS = 8000;

// One request per source per query, kept for the session. Failures and cancelled
// requests are dropped from it, so "try again" sends a fresh request. Nothing is
// stored anywhere else.
const cache = new Map<string, Promise<Line[]>>();
const FAILED = new Set<Line["type"]>(["limited", "offline", "timeout"]);
function once(key: string, signal: AbortSignal | undefined, run: (signal: AbortSignal) => Promise<Line[]>) {
  let p = cache.get(key);
  if (!p) {
    const ctl = new AbortController();
    p = run(ctl.signal).catch((e) => {
      cache.delete(key);
      throw e;
    });
    cache.set(key, p);
    p.then((lines) => lines.some((l) => FAILED.has(l.type)) && cache.delete(key), () => {});
    // Cancelling the query that started it: stop the request and forget it at once,
    // so the next query cannot pick up a request that is being torn down.
    signal?.addEventListener("abort", () => {
      if (cache.get(key) === p) cache.delete(key);
      ctl.abort();
    }, { once: true });
  }
  return p;
}

class Limited extends Error {
  constructor(public seconds: number) {
    super("rate limited");
  }
}
class TimedOut extends Error {}
class Cancelled extends Error {}

/** fetch + JSON with a timeout; `signal` cancels it early. */
async function getJson(url: string, signal: AbortSignal, init: RequestInit = {}) {
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, TIMEOUT_MS);
  const cancel = () => ctl.abort();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", ...init, signal: ctl.signal });
    if (r.status === 403 || r.status === 429) throw new Limited(retryAfter(r));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    if (timedOut) throw new TimedOut();
    if (signal.aborted) throw new Cancelled();
    throw e;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

// GitHub: x-ratelimit-reset (epoch seconds). Hugging Face: RateLimit: "api";r=0;t=<s>.
function retryAfter(r: Response) {
  const reset = Number(r.headers.get("x-ratelimit-reset"));
  if (reset) return Math.max(1, Math.round(reset - Date.now() / 1000));
  const t = r.headers.get("ratelimit")?.match(/t=(\d+)/)?.[1] ?? r.headers.get("retry-after");
  return t ? Number(t) : 60;
}

const fail = (source: Source) => (e: unknown): Line[] => {
  if (e instanceof Cancelled) throw e; // nobody is waiting for it any more
  if (e instanceof Limited) return [{ type: "limited", source, seconds: e.seconds }];
  if (e instanceof TimedOut) return [{ type: "timeout", source }];
  return [{ type: "offline", source }];
};
const orNone = (source: Source, lines: Line[]): Line[] => (lines.length ? lines : [{ type: "none", source }]);

// ---- archive ---------------------------------------------------------------------

const indexes = new Map<Lang, Promise<MiniSearch<ArchiveDoc>>>();
function loadIndex(lang: Lang) {
  let p = indexes.get(lang);
  if (!p) {
    // Shared by every query, so no single query's cancel stops it; it still times out.
    p = (async () => {
      const [{ default: MS }, json] = await Promise.all([
        import("minisearch"),
        getJson(`/${lang}/search-index.json`, new AbortController().signal, { credentials: "same-origin" }),
      ]);
      return MS.loadJSON<ArchiveDoc>(JSON.stringify(json), INDEX_OPTIONS);
    })();
    p.catch(() => indexes.delete(lang));
    indexes.set(lang, p);
  }
  return p;
}

// /zh's index is in Chinese, so it is searched with the query as typed; /en's is in
// English, so a Chinese query is searched with its English terms.
async function archive(query: string, lang: Lang, english: string[]): Promise<Line[]> {
  const terms = lang === "en" && english.length ? english : queryTerms(query);
  if (!terms.length) return [{ type: "skipped", source: "archive", reason: "no-keywords" }];
  try {
    const ms = await loadIndex(lang);
    const hits = ms.search(terms.join(" "), SEARCH_OPTIONS).slice(0, LIMITS.archive);
    return orNone(
      "archive",
      hits.map((h) => ({
        type: "hit",
        hit: {
          source: "archive", live: false, kind: h.src, date: h.date,
          name: h.name, line: h.line, meta: h.meta, url: h.url, zhOnly: h.zhOnly,
        },
      })),
    );
  } catch (e) {
    return fail("archive")(e);
  }
}

// ---- GitHub ------------------------------------------------------------------------

type GhRepo = {
  full_name: string; description: string | null; stargazers_count: number; html_url: string;
  fork: boolean; archived?: boolean; topics?: string[];
};

const compact = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n);
const oneLine = (s: string | null | undefined, max = 120) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

// GitHub needs every word to match, so it gets the four most important words, and one
// retry with the two most important if that finds nothing.
async function github(words: string[], trending: boolean, signal: AbortSignal): Promise<Line[]> {
  if (!words.length) return [{ type: "skipped", source: "github", reason: "no-keywords" }];
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const find = async (w: string[]) => {
    const q = [...w, "fork:false", "archived:false", ...(trending ? [`pushed:>=${since}`] : [])].join(" ");
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=10`;
    const j = await getJson(url, signal, { headers: { Accept: "application/vnd.github+json" } });
    return (j.items ?? []) as GhRepo[];
  };
  let repos = await find(words.slice(0, 4));
  if (!repos.length && words.length > 2) repos = await find(words.slice(0, 2));
  // Keyword-stuffed repos (lists of thousands of terms) rank high by stars for any query;
  // repos with almost no stars are mostly tests and empty experiments.
  const real = repos.filter((r) => (r.description ?? "").length <= 350 && r.stargazers_count >= 5);
  return orNone(
    "github",
    real.slice(0, LIMITS.github).map((r) => ({
      type: "hit",
      hit: {
        source: "github", live: true, name: r.full_name, line: oneLine(r.description),
        meta: `★ ${compact(r.stargazers_count)}`, url: r.html_url,
      },
    })),
  );
}

// ---- Hugging Face ------------------------------------------------------------------

// The Hub matches every word against the repo name, so long questions find nothing:
// send at most two words, skipping ones that are in almost every name.
const HF_GENERIC = new Set(["ai", "model", "models", "open", "source", "llm"]);
const hfTerm = (words: string[]) => {
  const specific = words.filter((w) => !HF_GENERIC.has(w));
  return (specific.length ? specific : words).slice(0, 2).join(" ");
};

// Names that match but nobody has liked are mostly empty test uploads.
const liked = <T extends { likes: number }>(list: T[], n: number) => list.filter((x) => x.likes > 0).slice(0, n);

type HfModel = { id: string; likes: number; pipeline_tag?: string; downloads?: number };
type HfSpace = { id: string; likes: number; cardData?: { title?: string; short_description?: string } };

async function hfModels(words: string[], signal: AbortSignal): Promise<Line[]> {
  if (!words.length) return [{ type: "skipped", source: "hf-models", reason: "no-keywords" }];
  const url = `https://huggingface.co/api/models?search=${encodeURIComponent(hfTerm(words))}&sort=trendingScore&limit=20&expand[]=likes&expand[]=pipeline_tag&expand[]=downloads`;
  const list = liked<HfModel>(await getJson(url, signal), LIMITS["hf-models"]);
  return orNone(
    "hf-models",
    list.map((m) => ({
      type: "hit",
      hit: {
        source: "hf-models", live: true, name: m.id,
        line: [m.pipeline_tag, m.downloads ? `${compact(m.downloads)} downloads` : ""].filter(Boolean).join(" · "),
        meta: `♥ ${compact(m.likes)}`, url: `https://huggingface.co/${m.id}`,
      },
    })),
  );
}

async function hfSpaces(words: string[], signal: AbortSignal): Promise<Line[]> {
  if (!words.length) return [{ type: "skipped", source: "hf-spaces", reason: "no-keywords" }];
  const url = `https://huggingface.co/api/spaces?search=${encodeURIComponent(hfTerm(words))}&sort=trendingScore&limit=20&expand[]=likes&expand[]=cardData`;
  const list = liked<HfSpace>(await getJson(url, signal), LIMITS["hf-spaces"]);
  return orNone(
    "hf-spaces",
    list.map((s) => ({
      type: "hit",
      hit: {
        source: "hf-spaces", live: true, name: s.id,
        line: oneLine(s.cardData?.short_description || s.cardData?.title),
        meta: `♥ ${compact(s.likes)}`, url: `https://huggingface.co/spaces/${s.id}`,
      },
    })),
  );
}

// ---- the entry point -----------------------------------------------------------------

async function* keywordSearch(query: string, lang: Lang, signal?: AbortSignal): AsyncGenerator<Line> {
  const q = query.replace(/\s+/g, " ").trim();
  const { terms, translated } = keywords(q);
  const words = wordsOf(terms);
  const trending = wantsTrending(q);
  const key = words.join(" ") + (trending ? " #trending" : "");
  if (translated && words.length) yield { type: "searching", terms: words.slice(0, 4).join(" ") };

  const local = once(`archive|${lang}|${q.toLowerCase()}`, signal, () => archive(q, lang, words));
  // All live requests start now, in parallel. Each one ends within TIMEOUT_MS: with
  // results, or with a one-line reason (rate limited, timed out, offline).
  const live = [
    once(`github|${key}`, signal, (s) => github(words, trending, s).catch(fail("github"))),
    once(`hf-models|${key}`, signal, (s) => hfModels(words, s).catch(fail("hf-models"))),
    once(`hf-spaces|${key}`, signal, (s) => hfSpaces(words, s).catch(fail("hf-spaces"))),
  ];
  // A cancelled query stops here; its requests have already been aborted.
  live.forEach((p) => p.catch(() => {}));

  const seen = new Set<string>();
  for (const l of await local) {
    if (signal?.aborted) return;
    if (l.type === "hit") seen.add(l.hit.url);
    yield l;
  }
  // Printed in a fixed order (GitHub, then Hugging Face) so the screen reads the same
  // every time; a project already shown from the archive is not repeated.
  for (const p of live) {
    const lines = await p.catch(() => null);
    if (!lines || signal?.aborted) return;
    yield* lines.filter((l) => l.type !== "hit" || !seen.has(l.hit.url));
  }
}

// ---- AI search -----------------------------------------------------------------------

const AI_ENDPOINT = (process.env.NEXT_PUBLIC_AI_ENDPOINT ?? "").replace(/\/$/, "");
const AI_TIMEOUT_MS = 25000; // a reasoning model can take 5–10 s per step
const MAX_QUERY = 300;
const MIN_STARS = 20;
const MIN_LIKES = 2;
const TO_RANK = 15;

type Understood = { github: string[]; hf: string[]; kind: "tool" | "library" | "model" | "dataset" | "space" | "list" };
type Candidate = { hit: Hit; desc: string; matches: number; weight: number };

class AiRefused extends Error {
  constructor(public notice: AiNotice) {
    super(notice);
  }
}

// Session memo for anything that is not a list of lines (AI answers, raw API results).
const memo = new Map<string, Promise<unknown>>();
function remember<T>(key: string, run: () => Promise<T>): Promise<T> {
  let p = memo.get(key) as Promise<T> | undefined;
  if (!p) {
    p = run();
    memo.set(key, p);
    p.catch(() => memo.delete(key));
  }
  return p;
}

async function callAi<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), AI_TIMEOUT_MS);
  const cancel = () => ctl.abort();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const r = await fetch(`${AI_ENDPOINT}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (r.ok) return (await r.json()) as T;
    const why = ((await r.json().catch(() => ({}))) as { error?: string }).error;
    throw new AiRefused(why === "limit-ip" || why === "limit-global" ? why : "resting");
  } catch (e) {
    if (signal.aborted) throw new Cancelled();
    throw e instanceof AiRefused ? e : new AiRefused("resting");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

// Lists of links ("awesome-…", "curated list of…") crowd out real projects unless the
// visitor asked for a list.
const LISTY = /(^|[\/_-])awesome|\bawesome\b|curated list|a list of|collection of/i;

function ghSearch(q: string, signal: AbortSignal) {
  return remember(`ai-gh|${q}`, async () => {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(`${q} fork:false archived:false`)}&sort=stars&order=desc&per_page=10`;
    const j = await getJson(url, signal, { headers: { Accept: "application/vnd.github+json" } });
    return (j.items ?? []) as GhRepo[];
  });
}

type HfItem = HfModel & HfSpace & { downloads?: number; cardData?: { pretty_name?: string } };
const HF_PATH = { "hf-models": "models", "hf-spaces": "spaces", "hf-datasets": "datasets" } as const;
function hfSearch(source: keyof typeof HF_PATH, term: string, signal: AbortSignal) {
  return remember(`ai-${source}|${term}`, async () => {
    const extra = source === "hf-models" ? "&expand[]=pipeline_tag&expand[]=downloads" : source === "hf-spaces" ? "&expand[]=cardData" : "&expand[]=downloads";
    const url = `https://huggingface.co/api/${HF_PATH[source]}?search=${encodeURIComponent(term)}&sort=trendingScore&limit=10&expand[]=likes${extra}`;
    return (await getJson(url, signal)) as HfItem[];
  });
}

const hfUrl = (source: keyof typeof HF_PATH, id: string) =>
  source === "hf-models" ? `https://huggingface.co/${id}` : `https://huggingface.co/${HF_PATH[source]}/${id}`;

/** Merge every search's results into one list: no repeats, no noise, best first. */
function merge(gh: GhRepo[][], hf: { source: keyof typeof HF_PATH; items: HfItem[] }[], wantsList: boolean): Candidate[] {
  const byUrl = new Map<string, Candidate>();
  const add = (c: Candidate) => {
    const had = byUrl.get(c.hit.url);
    if (had) had.matches++;
    else byUrl.set(c.hit.url, c);
  };
  for (const repos of gh) {
    for (const r of repos) {
      if (r.archived || r.fork || r.stargazers_count < MIN_STARS) continue;
      if ((r.description ?? "").length > 350) continue; // keyword-stuffed
      if (!wantsList && (LISTY.test(r.full_name) || LISTY.test(r.description ?? ""))) continue;
      add({
        hit: { source: "github", live: true, name: r.full_name, line: oneLine(r.description), meta: `★ ${compact(r.stargazers_count)}`, url: r.html_url },
        desc: oneLine(r.description, 200), matches: 1, weight: Math.log10(r.stargazers_count + 1),
      });
    }
  }
  for (const { source, items } of hf) {
    for (const m of items) {
      if ((m.likes ?? 0) < MIN_LIKES) continue;
      const desc = source === "hf-spaces" ? m.cardData?.short_description || m.cardData?.title : m.pipeline_tag;
      if (!wantsList && LISTY.test(m.id)) continue;
      add({
        hit: { source, live: true, name: m.id, line: oneLine(desc), meta: `♥ ${compact(m.likes)}`, url: hfUrl(source, m.id) },
        desc: oneLine([desc, m.downloads ? `${compact(m.downloads)} downloads` : ""].filter(Boolean).join(" · "), 200),
        matches: 1, weight: Math.log10(m.likes + 1) * 1.2,
      });
    }
  }
  // Found by several of the AI's searches counts for more than raw popularity.
  return [...byUrl.values()].sort((a, b) => b.matches * 1.5 + b.weight - (a.matches * 1.5 + a.weight));
}

async function* aiSearch(q: string, lang: Lang, signal?: AbortSignal): AsyncGenerator<Line> {
  const sig = signal ?? new AbortController().signal;
  let u: Understood;
  try {
    u = await remember(`ai-understand|${lang}|${q}`, () => callAi<Understood>("/understand", { query: q, lang }, sig));
  } catch (e) {
    if (e instanceof Cancelled) return;
    yield { type: "notice", notice: e instanceof AiRefused ? e.notice : "resting" };
    yield* keywordSearch(q, lang, signal);
    return;
  }
  if (sig.aborted) return;
  yield { type: "ai-searching", queries: [...u.github, ...u.hf.map((h) => `hf:${h}`)] };

  // The site's own daily pushes are candidates too (searched with the AI's English
  // words on /en), ranked with the rest so they show only when they fit. X posts are
  // not projects, so only GitHub and Hugging Face items take part.
  const firstWords = (u.github[0] ?? "").split(" ").filter((w) => !w.includes(":"));
  const pushed: Candidate[] = (await archive(q, lang, firstWords)).flatMap((l) =>
    l.type === "hit" && /^https:\/\/(github\.com|huggingface\.co)\//.test(l.hit.url)
      ? [{ hit: l.hit, desc: oneLine(l.hit.line, 200), matches: 2, weight: 5 }]
      : [],
  );
  if (sig.aborted) return;
  const seen = new Set(pushed.map((c) => c.hit.url));

  // Every search at once, from the visitor's own browser (their own rate limits).
  const hfSources: (keyof typeof HF_PATH)[] = ["hf-models"];
  if (["tool", "space", "list"].includes(u.kind)) hfSources.push("hf-spaces");
  if (u.kind === "dataset") hfSources.push("hf-datasets");
  const ghRuns = u.github.map((g) => ghSearch(g, sig));
  const hfRuns = hfSources.flatMap((source) => u.hf.map((term) => hfSearch(source, term, sig).then((items) => ({ source, items }))));
  const [gh, hf] = await Promise.all([Promise.allSettled(ghRuns), Promise.allSettled(hfRuns)]);
  if (sig.aborted) return;

  // A source prints one line only if every one of its searches failed.
  const failures: Line[] = [];
  const failedAll = (runs: PromiseSettledResult<unknown>[], source: Source) => {
    const rejected = runs.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    if (runs.length && rejected.length === runs.length) failures.push(...fail(source)(rejected[0].reason));
  };
  failedAll(gh, "github");
  failedAll(hf, "hf-models");
  yield* failures;

  const ok = <T,>(runs: PromiseSettledResult<T>[]) => runs.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const candidates = [...pushed, ...merge(ok(gh), ok(hf), u.kind === "list").filter((c) => !seen.has(c.hit.url))];
  if (!candidates.length) return;

  const top = candidates.slice(0, TO_RANK);
  try {
    const { picks } = await remember(`ai-rank|${lang}|${q}|${top.map((c) => c.hit.url).join(",")}`, () =>
      callAi<{ picks: { url: string; reason: string }[] }>(
        "/rank",
        { query: q, lang, results: top.map((c) => ({ url: c.hit.url, name: c.hit.name, desc: c.desc, meta: c.hit.meta, source: c.hit.source })) },
        sig,
      ),
    );
    const byUrl = new Map(top.map((c) => [c.hit.url, c.hit]));
    // The Worker already drops urls it was not given; checked again here.
    const chosen = (picks ?? []).filter((p) => byUrl.has(p.url));
    for (const p of chosen) if (!sig.aborted) yield { type: "hit", hit: { ...byUrl.get(p.url)!, reason: p.reason } };
    // The ranker now and then picks nothing from real matches: show the best few as
    // found, without reasons, rather than an empty answer.
    if (!chosen.length) for (const c of top.slice(0, 5)) if (!sig.aborted) yield { type: "hit", hit: c.hit };
  } catch (e) {
    if (e instanceof Cancelled || sig.aborted) return;
    yield { type: "notice", notice: e instanceof AiRefused && e.notice !== "resting" ? e.notice : "unranked" };
    for (const c of top.slice(0, 8)) yield { type: "hit", hit: c.hit };
  }
}

export async function* search(query: string, lang: Lang, signal?: AbortSignal): AsyncGenerator<Line> {
  const q = query.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY);
  yield* AI_ENDPOINT ? aiSearch(q, lang, signal) : keywordSearch(q, lang, signal);
}
