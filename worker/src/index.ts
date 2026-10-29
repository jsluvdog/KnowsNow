// KnowsNow search helper. Two endpoints, both POST + JSON:
//   /understand {query, lang}          -> {github: [...], hf: [...], kind}
//   /rank       {query, lang, results} -> {picks: [{url, reason}]}
// The browser still calls GitHub and Hugging Face itself; this Worker only reads and
// writes text. Query text is never logged or stored.

import {
  allowedOrigin, parseJson, readPicks, readQuery, readResults, readUnderstood,
  type Result,
} from "./clean";
import { RANK_SYSTEM, UNDERSTAND_SYSTEM, langName } from "./prompts";
import { Quota, visitorKey } from "./quota";

export { Quota };

type Env = {
  AI: Ai;
  QUOTA: DurableObjectNamespace<Quota>;
  ALLOWED_ORIGINS: string;
  MODEL: string;
  RANK_MODEL: string;
  FALLBACK_MODEL: string;
  UNDERSTAND_EFFORT: string;
  DAILY_PER_IP: string;
  DAILY_GLOBAL: string;
};

// Why the browser should fall back to keyword search; it shows its own message for each.
type Refusal = "limit-ip" | "limit-global" | "resting" | "bad-request" | "origin";
const STATUS: Record<Refusal, number> = { "limit-ip": 429, "limit-global": 429, resting: 503, "bad-request": 400, origin: 403 };

function json(body: unknown, status: number, origin: string | null) {
  const headers: Record<string, string> = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Vary"] = "Origin";
  }
  return new Response(JSON.stringify(body), { status, headers });
}
const refuse = (why: Refusal, origin: string | null) => json({ error: why }, STATUS[why], origin);

// One chat call. Qwen3 thinks out loud unless told not to; "/no_think" turns that off
// (and any thinking that slips through is stripped by parseJson). Reasoning models
// (gpt-oss) think before answering, so the token limits leave room for that.
async function ask(env: Env, model: string, system: string, user: string, maxTokens: number, effort?: string): Promise<unknown> {
  const out = (await env.AI.run(model as Parameters<Ai["run"]>[0], {
    messages: [
      { role: "system", content: `${system}\n/no_think` },
      { role: "user", content: user },
    ],
    max_tokens: maxTokens,
    temperature: 0.2,
    ...(effort && model.includes("gpt-oss") ? { reasoning_effort: effort } : {}),
  } as never)) as { response?: unknown; choices?: { message?: { content?: string } }[] };
  const text =
    typeof out?.response === "string"
      ? out.response
      : out?.response && typeof out.response === "object"
        ? JSON.stringify(out.response)
        : out?.choices?.[0]?.message?.content ?? "";
  return parseJson(text);
}

// The main model first; if it errors or gives no usable answer (a reasoning model now
// and then returns no JSON at all), the faster fallback model gets one try.
async function firstValid<T>(models: string[], call: (m: string) => Promise<unknown>, read: (v: unknown) => T | null): Promise<T | null> {
  for (const m of [...new Set(models.filter(Boolean))]) {
    try {
      const v = read(await call(m));
      if (v) return v;
    } catch {
      // try the next model
    }
  }
  return null;
}

const asData = (query: string) => `<query>${query.replace(/<\/?query>/gi, "")}</query>`;

function resultsBlock(results: Result[]) {
  const lines = results.map((r, i) => `${i + 1}. ${r.name} [${r.source}${r.meta ? `, ${r.meta}` : ""}] ${r.url}\n   ${r.desc}`);
  return `<results>\n${lines.join("\n").replace(/<\/?results>/gi, "")}\n</results>`;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = allowedOrigin(req.headers.get("Origin"), env.ALLOWED_ORIGINS);
    const url = new URL(req.url);

    if (req.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        },
      });
    }
    if (url.pathname !== "/understand" && url.pathname !== "/rank") return json({ error: "not-found" }, 404, origin);
    if (req.method !== "POST") return json({ error: "method" }, 405, origin);
    if (!origin) return refuse("origin", null);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return refuse("bad-request", origin);
    }
    const q = readQuery(body);
    if (!q) return refuse("bad-request", origin);
    const results = url.pathname === "/rank" ? readResults(body) : null;
    if (url.pathname === "/rank" && !results) return refuse("bad-request", origin);

    // Count the call before spending any AI on it.
    const day = new Date().toISOString().slice(0, 10);
    const ip = req.headers.get("CF-Connecting-IP") ?? "local";
    const verdict = await env.QUOTA.get(env.QUOTA.idFromName("global")).take(
      day, await visitorKey(ip, day), Number(env.DAILY_PER_IP) || 40, Number(env.DAILY_GLOBAL) || 220,
    );
    if (verdict === "ip") return refuse("limit-ip", origin);
    if (verdict === "global") return refuse("limit-global", origin);

    try {
      if (url.pathname === "/understand") {
        const understood = await firstValid(
          [env.MODEL, env.FALLBACK_MODEL],
          (m) => ask(env, m, UNDERSTAND_SYSTEM, asData(q.query), 1500, env.UNDERSTAND_EFFORT),
          readUnderstood,
        );
        return understood ? json(understood, 200, origin) : refuse("resting", origin);
      }
      const system = RANK_SYSTEM.replace("{{LANG}}", langName(q.lang));
      const user = `${asData(q.query)}\n${resultsBlock(results!)}`;
      const picks = await firstValid(
        [env.RANK_MODEL || env.MODEL, env.FALLBACK_MODEL],
        (m) => ask(env, m, system, user, 2500),
        (v) => (v && typeof v === "object" && Array.isArray((v as { picks?: unknown }).picks) ? readPicks(v, results!) : null),
      );
      return picks ? json({ picks }, 200, origin) : refuse("resting", origin);
    } catch {
      // Out of free neurons, model unavailable, or anything else: the browser falls back.
      return refuse("resting", origin);
    }
  },
} satisfies ExportedHandler<Env>;
