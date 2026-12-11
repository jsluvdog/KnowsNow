// Visual parameters for the bubbles and character, chosen by the owner with a
// live slider panel and locked here. Nothing writes to the store at runtime.

import { useSyncExternalStore } from "react";

export const DEFAULTS = {
  bubbles: {
    blur: 21, // px of backdrop blur
    opacity: 0.6, // multiplier on the frosted fill
    floatAmp: 5, // px up and down
    floatDur: 4.1, // seconds per float cycle (first bubble; the others are a little slower)
  },
  character: {
    maxYaw: 30, // degrees the head turns sideways
    maxPitch: 20, // degrees the head tilts up/down
    eyeGlow: 14, // blur radius of the glow around the pixel eyes, in face-texture px
    screenBrightness: 1.35, // multiplier on the screen; above 1 makes the eyes glow brighter
  },
};

export type Tuning = typeof DEFAULTS;

let state: Tuning = DEFAULTS;
const listeners = new Set<() => void>();

export const tuning = {
  get: () => state,
  set(next: Tuning) {
    state = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useTuning<K extends keyof Tuning>(key: K): Tuning[K] {
  return useSyncExternalStore(tuning.subscribe, () => state[key], () => DEFAULTS[key]);
}
