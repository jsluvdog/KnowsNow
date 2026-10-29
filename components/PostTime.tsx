"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "./I18nProvider";

// One shared clock for every post on the page, ticking once a minute. The server
// snapshot is null, so the first render matches the static HTML exactly (original
// EDT time, no "ago"), and the local time and "ago" appear right after hydration.
let now: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 60_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const useNow = () => useSyncExternalStore(subscribe, () => now, () => null);

// "11:31 EDT" in the visitor's own zone, e.g. "23:31 GMT+8" or "16:31 GMT".
let formatter: Intl.DateTimeFormat | undefined;
const fmt = () =>
  (formatter ??= new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" }));

function localTime(ts: number) {
  const p = Object.fromEntries(fmt().formatToParts(ts).map((x) => [x.type, x.value]));
  return `${p.hour}:${p.minute} ${p.timeZoneName}`;
}

// "2026-10-27" for the visitor's own calendar day.
function localDate(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** An X post's time line: the build's EDT time, then local time and, on today's page
 *  only, a live "ago". `date` is the day page's date; past days show the time alone. */
export function PostTime({ ts, time, date }: { ts?: number; time: string; date: string }) {
  const { t } = useI18n();
  const clock = useNow();
  const live = ts !== undefined && clock !== null;
  const today = live && date >= localDate(clock);
  return (
    <>
      <time dateTime={ts !== undefined ? new Date(ts).toISOString() : undefined}>{live ? localTime(ts) : time}</time>
      {today && <> · {t.content.ago(clock - ts)}</>}
    </>
  );
}
