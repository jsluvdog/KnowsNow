// Daily limits: one per visitor (by a hash of their IP address and the date, never the
// address itself) and one for the whole site. Kept in a single SQLite Durable Object;
// yesterday's rows are deleted on the first call of a new day.

import { DurableObject } from "cloudflare:workers";

export type Verdict = "ok" | "ip" | "global";

export class Quota extends DurableObject<Record<string, unknown>> {
  constructor(ctx: DurableObjectState, env: Record<string, unknown>) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS counts (day TEXT, key TEXT, n INTEGER, PRIMARY KEY (day, key))");
  }

  /** Counts one AI call for this visitor, unless a limit is already reached. */
  take(day: string, visitor: string, perIp: number, global: number): Verdict {
    const sql = this.ctx.storage.sql;
    sql.exec("DELETE FROM counts WHERE day <> ?", day);
    const count = (key: string) => (sql.exec("SELECT n FROM counts WHERE day = ? AND key = ?", day, key).toArray()[0]?.n as number) ?? 0;
    if (count("*") >= global) return "global";
    if (count(visitor) >= perIp) return "ip";
    for (const key of ["*", visitor]) {
      sql.exec("INSERT INTO counts (day, key, n) VALUES (?, ?, 1) ON CONFLICT (day, key) DO UPDATE SET n = n + 1", day, key);
    }
    return "ok";
  }
}

/** A visitor key that cannot be turned back into an IP address and changes every day. */
export async function visitorKey(ip: string, day: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`knowsnow|${day}|${ip}`));
  return [...new Uint8Array(bytes).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
