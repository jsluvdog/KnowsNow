// The landing experience state machine: idle -> entering -> viewing -> exiting -> idle.
// Lives outside React and outside the 3D layer, so the DOM panel works even without WebGL.

import { useSyncExternalStore } from "react";

export const SOURCES = ["all", "x", "github", "hf"] as const;
export type Src = (typeof SOURCES)[number];
export type Phase = "idle" | "entering" | "viewing" | "exiting";

export type Edition = "daily" | "weekly";
type State = { phase: Phase; src: Src | null; panel: boolean; edition: Edition };

const ENTER_MS = 1200;
const EXIT_MS = 900;
const PANEL_AT = 0.8; // fraction of the dolly at which the panel crossfades in

let state: State = { phase: "idle", src: null, panel: false, edition: "daily" };
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  // Lets CSS fade out page chrome that sits under the panel.
  document.documentElement.dataset.panel = state.panel ? "open" : "closed";
  listeners.forEach((l) => l());
}

// Dolly progress 0 (idle framing) .. 1 (inside the screen), already eased.
// Read every frame by the scene; not reactive on purpose.
export const dolly = { value: 0 };

let raw = 0; // un-eased progress
let raf = 0;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Without the 3D scene there is no camera to move: the panel simply crossfades.
let noDolly = false;
export function disableDolly() {
  noDolly = true;
}

function tween(to: 0 | 1, ms: number, onStep: (p: number) => void, onDone: () => void) {
  cancelAnimationFrame(raf);
  const from = raw;
  const duration = reducedMotion() || noDolly ? 0 : ms * Math.abs(to - from);
  const start = performance.now();
  const step = (now: number) => {
    const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
    raw = from + (to - from) * t;
    dolly.value = ease(raw);
    onStep(raw);
    if (t < 1) raf = requestAnimationFrame(step);
    else onDone();
  };
  raf = requestAnimationFrame(step);
}

function enter(src: Src) {
  set({ phase: "entering", src });
  tween(
    1,
    ENTER_MS,
    (p) => p >= PANEL_AT && !state.panel && set({ panel: true }),
    () => set({ phase: "viewing", panel: true }),
  );
}

function exit() {
  set({ phase: "exiting", src: null, panel: false });
  tween(0, EXIT_MS, () => {}, () => set({ phase: "idle" }));
}

function writeUrl(src: Src | null) {
  const url = new URL(window.location.href);
  if (src) url.searchParams.set("src", src);
  else url.searchParams.delete("src");
  window.history.pushState(null, "", url);
}

function readUrl(): Src | null {
  const v = new URLSearchParams(window.location.search).get("src");
  return (SOURCES as readonly string[]).includes(v ?? "") ? (v as Src) : null;
}

// Bring state in line with a source (or none) without touching history.
function apply(src: Src | null) {
  const open = state.phase === "entering" || state.phase === "viewing";
  if (!src) {
    if (open) exit();
  } else if (!open) {
    enter(src);
  } else if (src !== state.src) {
    set({ src }); // switch source: crossfade only, no re-dolly
  }
}

// Clicking a bubble: open it, switch to it, or close if it is already selected.
export function select(src: Src) {
  const open = state.phase === "entering" || state.phase === "viewing";
  const next = open && state.src === src ? null : src;
  writeUrl(next);
  apply(next);
}

export function close() {
  if (state.phase === "entering" || state.phase === "viewing") {
    writeUrl(null);
    exit();
  }
}

// Before any week exists: switching only changes the toggle and the greeting.
export function setEdition(edition: Edition) {
  set({ edition });
}

let started = false;

// Called once on the client: honour a deep link, follow back/forward, close on Esc.
export function start() {
  if (started) return;
  started = true;
  const initial = readUrl();
  if (initial) {
    // Deep link: go straight to the content, no dolly.
    raw = 1;
    dolly.value = 1;
    set({ phase: "viewing", src: initial, panel: true });
  }
  window.addEventListener("popstate", () => apply(readUrl()));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

export function useExperience(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
