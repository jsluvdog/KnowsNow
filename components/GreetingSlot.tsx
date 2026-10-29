"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { tuning } from "@/lib/tuning";
import { BODY_HALF_WIDTH, CHAR_OFFSET_X, DESK_MIN, HEAD_REACH, unitPx } from "./scene/layout";

const EDGE = 24; // page margin on the right
const MIN_WIDTH = 320; // narrowest the greeting may be beside the head
const MAX_WIDTH = 460;
const BOTTOM = 28; // the search results stop this far above the bottom of the hero

const HEAD_BOTTOM = 0.6; // fraction of the hero height below which the head never reaches
type Box = { x: number; y: number; w: number; h: number };
type Slot = { left: number; top: number; width: number; compact: boolean; log?: Box } | null;

// Places the greeting and the search prompt on desktop where they can never touch the
// character: beside the head when there is room, otherwise in the empty left column
// under the bubbles (search results then print right of the body). The column runs to
// the bottom of the hero; search results scroll inside it. On phones it stays in the normal flow below the character.
export function GreetingSlot({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<Slot>(null);

  useLayoutEffect(() => {
    const hero = ref.current?.parentElement;
    if (!hero) return;
    const place = () => {
      const W = window.innerWidth;
      if (W < DESK_MIN) return setSlot(null);
      const H = hero.getBoundingClientRect().height;
      const k = unitPx(H);
      const center = W / 2 + CHAR_OFFSET_X * k;
      const besideLeft = center + (HEAD_REACH + 0.1) * k + 12;
      const room = W - EDGE - besideLeft;
      if (room >= MIN_WIDTH) {
        return setSlot({ left: besideLeft, top: H * 0.24, width: Math.min(MAX_WIDTH, room), compact: false });
      }
      const bubbles = document.getElementById("bubbles")?.getBoundingClientRect();
      const heroTop = hero.getBoundingClientRect().top;
      const below = bubbles ? bubbles.bottom - heroTop + tuning.get().bubbles.floatAmp + 28 : H * 0.7;
      const bodyLeft = center - BODY_HALF_WIDTH * k;
      const left = bubbles?.left ?? 40; // the left column edge the bubbles sit on
      // The left column is short under the bubbles, so search results print in the free
      // space right of the body, below the head (relative to this slot).
      const logLeft = center + BODY_HALF_WIDTH * k + 28;
      const logTop = H * HEAD_BOTTOM;
      const log = { x: logLeft - left, y: logTop - below, w: W - EDGE - logLeft, h: H - BOTTOM - logTop };
      setSlot({ left, top: below, width: Math.min(300, bodyLeft - 32 - left), compact: true, log });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, []);

  return (
    <div
      ref={ref}
      data-compact={slot?.compact || undefined}
      style={
        slot
          ? ({
              position: "absolute", left: slot.left, top: slot.top, width: slot.width, bottom: BOTTOM,
              ...(slot.log && {
                "--log-x": `${slot.log.x}px`, "--log-y": `${slot.log.y}px`,
                "--log-w": `${slot.log.w}px`, "--log-h": `${slot.log.h}px`,
              }),
            } as React.CSSProperties)
          : undefined
      }
      className={`greeting-slot relative z-10 flex min-h-[132px] flex-col px-6 pb-8 desk:min-h-0 desk:px-0 desk:pb-0 ${slot ? "" : "desk:invisible"}`}
    >
      {children}
    </div>
  );
}
