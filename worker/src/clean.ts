// Checking what comes in from the browser and what comes back from the model. Pure
// functions, so they are tested without Cloudflare (test/clean.test.ts).

export const MAX_QUERY = 300;
export const MAX_RESULTS = 15;
export const KINDS = ["tool", "library", "model", "dataset", "space", "list"] as const;
export type Kind = (typeof KINDS)[number];

export type Understood = { github: string[]; hf: string[]; kind: Kind };
export type Result = { url: string; name: string; desc: string; meta: string; source: string };
export type Pick = { url: string; reason: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** The visitor's request: a string, trimmed, at most MAX_QUERY characters. */
export function readQuery(body: unknown): { query: string; lang: "en" | "zh" } | null {
  if (!isObj(body)) return null;
  const query = str(body.query, MAX_QUERY + 1);
  if (!query || query.length > MAX_QUERY) return null;
  return { query, lang: body.lang === "zh" ? "zh" : "en" };
}

/** The results the browser asks us to rank: at most MAX_RESULTS, only http(s) links. */
export function readResults(body: unknown): Result[] | null {
  if (!isObj(body) || !Array.isArray(body.results)) return null;
  const out: Result[] = [];
  for (const r of body.results.slice(0, MAX_RESULTS)) {
    if (!isObj(r)) continue;
    const url = str(r.url, 300);
    if (!/^https:\/\/(github\.com|huggingface\.co)\//.test(url)) continue;
    out.push({ url, name: str(r.name, 100), desc: str(r.desc, 200), meta: str(r.meta, 40), source: str(r.source, 20) });
  }
  return out.length ? out : null;
}

/** The model's text as JSON: tolerates a <think> block, code fences and text around it. */
export function parseJson(text: string): unknown {
  const t = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/g, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch {
    return null;
  }
}

// GitHub search: plain words plus at most one topic:. Any other qualifier the model
// invents (user:, repo:, stars:…) is removed.
function cleanGithub(q: unknown): string {
  const words = str(q, 80).toLowerCase().split(" ");
  let topic = false;
  const kept = words.filter((w) => {
    if (/^topic:[a-z0-9][a-z0-9-]{0,49}$/.test(w) && !topic) return (topic = true);
    return /^[\p{L}\p{N}][\p{L}\p{N}.+#_-]{0,39}$/u.test(w);
  });
  return kept.slice(0, 4).join(" ");
}
const cleanHf = (q: unknown) =>
  str(q, 40).toLowerCase().split(" ").filter((w) => /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,39}$/u.test(w)).slice(0, 2).join(" ");
const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];

/** The model's searches, checked: 1–5 GitHub searches, 0–3 Hugging Face, a known kind. */
export function readUnderstood(v: unknown): Understood | null {
  if (!isObj(v)) return null;
  const github = uniq((Array.isArray(v.github) ? v.github : []).map(cleanGithub)).slice(0, 5);
  const hf = uniq((Array.isArray(v.hf) ? v.hf : []).map(cleanHf)).slice(0, 3);
  if (!github.length && !hf.length) return null;
  const kind = (KINDS as readonly unknown[]).includes(v.kind) ? (v.kind as Kind) : "tool";
  return { github, hf, kind };
}

/** The model's picks, keeping only urls that were in the input; no repeats, at most 8. */
export function readPicks(v: unknown, input: Result[]): Pick[] {
  if (!isObj(v) || !Array.isArray(v.picks)) return [];
  const allowed = new Set(input.map((r) => r.url));
  const seen = new Set<string>();
  const out: Pick[] = [];
  for (const p of v.picks) {
    if (!isObj(p)) continue;
    const url = str(p.url, 300);
    if (!allowed.has(url) || seen.has(url)) continue; // not in the input: dropped
    seen.add(url);
    out.push({ url, reason: str(p.reason, 120) });
    if (out.length === 8) break;
  }
  return out;
}

/** Origins that may call the Worker: the site's own, and local development. */
export function allowedOrigin(origin: string | null, configured: string): string | null {
  if (!origin) return null;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  const list = configured.split(",").map((s) => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : null;
}
