import { BellBot } from "./BellBot";
import { DeskStand } from "./DeskStand";
import { OriginalBase } from "./OriginalBase";
import { SlimBust } from "./SlimBust";
import { UtilityBot } from "./UtilityBot";

// Swappable bodies under the TV head. The bell body (4) is the default; ?base=0|1|2|3|4
// still picks another for comparison. Each entry also sizes the soft contact shadow, and
// can float the head (no neck): `bob` is the head's up-and-down travel in world units.
export const BASES = {
  "0": { Body: OriginalBase, shadow: [2.6, 1.5] },
  "1": { Body: SlimBust, shadow: [1.45, 0.95] },
  "2": { Body: UtilityBot, shadow: [1.6, 1.3] },
  "3": { Body: DeskStand, shadow: [1.7, 1.45] },
  "4": { Body: BellBot, shadow: [1.25, 0.95], bob: 0.02 },
} as const;

export type BaseId = keyof typeof BASES;

const DEFAULT_BASE: BaseId = "4";

export function readBaseId(): BaseId {
  if (typeof window === "undefined") return DEFAULT_BASE;
  const v = new URLSearchParams(window.location.search).get("base");
  return v && v in BASES ? (v as BaseId) : DEFAULT_BASE;
}
