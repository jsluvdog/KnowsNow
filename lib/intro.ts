// Opening "CRT power-on" sequence, played once per browser session.
//
// An inline script in the root layout decides before first paint whether the intro runs
// (adds `intro` to <html>; `intro-fade` under reduced motion) so the bubbles can start
// hidden without a flash. This module then drives the timeline:
//   wait    -> 3D scene still loading: a thin flickering line stands in for the screen
//   screen  -> the CRT opens, flickers, the eyes open and blink (drawn in Character)
//   bubbles -> bubbles rise one by one (CSS, keyed off html.intro-bubbles)
//   greet   -> the greeting starts typing
//   done    -> floating starts; everything at rest
// "off" means no intro this visit. Any click or key press skips to "done".

import { useSyncExternalStore } from "react";
import { SEEN_KEY } from "./intro-head";

export type IntroStage = "off" | "wait" | "screen" | "bubbles" | "greet" | "done";

const SCENE_TIMEOUT_MS = 3000; // never hold the page longer than this for the 3D scene
const BUBBLES_AT = 950; // ms after the screen starts powering on
const GREET_AT = BUBBLES_AT + 600;
const DONE_AT = BUBBLES_AT + 1050;

/** Development aid for checking the sequence frame by frame: set window.__introSlow = 10
    before load to play it 10x slower. Always 1 in production builds. */
export function introScale(): number {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") return 1;
  return (window as unknown as { __introSlow?: number }).__introSlow ?? 1;
}

/** performance.now() when the CRT power-on began; null while waiting, -Infinity if skipped. */
export const introClock = { screenStart: null as number | null };

let stage: IntroStage | null = null; // decided lazily on the client
let sceneIsReady = false;
let started = false;
const timers: number[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function initialStage(): IntroStage {
  if (typeof document === "undefined") return "off";
  return document.documentElement.classList.contains("intro") ? "wait" : "off";
}

export function getIntroStage(): IntroStage {
  if (stage === null) stage = initialStage();
  return stage;
}

function set(next: IntroStage) {
  stage = next;
  const cl = document.documentElement.classList;
  if (next === "bubbles" || next === "greet" || next === "done") cl.add("intro-bubbles");
  if (next === "done") cl.add("intro-done");
  emit();
}

function schedule(fn: () => void, ms: number) {
  timers.push(window.setTimeout(fn, ms * introScale()));
}

function runRest(offset: number) {
  schedule(() => set("bubbles"), offset);
  schedule(() => set("greet"), offset - BUBBLES_AT + GREET_AT);
  schedule(() => set("done"), offset - BUBBLES_AT + DONE_AT);
}

function startScreen() {
  introClock.screenStart = performance.now();
  set("screen");
  runRest(BUBBLES_AT);
}

export function skipIntro() {
  if (getIntroStage() === "off" || stage === "done") return;
  timers.forEach(clearTimeout);
  introClock.screenStart = -Infinity;
  document.documentElement.classList.add("intro-skip");
  set("done");
}

/** Called once on the client when the page mounts. */
export function beginIntro() {
  if (started) return;
  started = true;
  if (getIntroStage() !== "wait") return;
  document.documentElement.dataset.introLive = "1";
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {}
  window.addEventListener("pointerdown", skipIntro, { once: true });
  window.addEventListener("keydown", skipIntro, { once: true });
  schedule(() => {
    if (stage === "wait") {
      // The 3D scene is late: show the page without the power-on.
      introClock.screenStart = -Infinity;
      runRest(0);
    }
  }, SCENE_TIMEOUT_MS);
  if (sceneIsReady) startScreen();
}

/** Called by the 3D scene on its first frame. */
export function sceneReady() {
  if (sceneIsReady) return;
  sceneIsReady = true;
  emit();
  if (stage === "wait") startScreen();
}

export function isSceneReady() {
  return sceneIsReady;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useIntroStage(): IntroStage {
  return useSyncExternalStore(subscribe, getIntroStage, () => "off");
}

export function useSceneReady(): boolean {
  return useSyncExternalStore(subscribe, isSceneReady, () => false);
}
