"use client";

import { useEffect } from "react";
import { select, start, useExperience, type Src } from "@/lib/experience";
import { beginIntro } from "@/lib/intro";
import { useI18n } from "./I18nProvider";
import { useTuning } from "@/lib/tuning";
import { cn } from "@/lib/utils";
import { PixelTriangle } from "./icons/PixelTriangle";
import { LiquidButton } from "./ui/liquid-glass-button";

export type Counts = { all: number; x: number; github: number; hf: number };


const ORDER: Src[] = ["all", "x", "github", "hf"];

export function Bubbles({ counts }: { counts: Counts }) {
  const { phase, src } = useExperience();
  const { t: dict } = useI18n();
  const t = useTuning("bubbles");
  const open = phase === "entering" || phase === "viewing";

  useEffect(() => {
    start();
    beginIntro();
  }, []);

  return (
    <nav
      id="bubbles"
      aria-label={dict.sources.nav}
      className="relative"
      style={{ "--bubble-blur": `${t.blur}px`, "--bubble-fill": t.opacity, "--float-amp": `${t.floatAmp}px` } as React.CSSProperties}
    >
      <ul className="flex flex-wrap gap-2 desk:flex-col desk:gap-3">
        {ORDER.map((id, i) => {
          const pressed = open && src === id;
          return (
            <li
              key={id}
              className="bubble-float relative"
              style={{ "--i": i, "--float-dur": `${t.floatDur * (1 + i * 0.12)}s`, "--float-delay": `${-i * t.floatDur * 0.28}s` } as React.CSSProperties}
            >
              <LiquidButton
                type="button"
                data-src={id}
                aria-pressed={pressed}
                // Only point at the panel while it exists.
                aria-controls={open ? "panel" : undefined}
                onClick={() => select(id)}
                // The component's hidden filter <svg> is a direct child, which trips its own
                // has-[>svg] icon padding; the has-[>svg] overrides keep our padding.
                className={cn(
                  "h-12 rounded-full px-5 font-terminal text-[20px] font-normal tracking-normal active:scale-[0.97] has-[>svg]:px-5 desk:h-[58px] desk:w-[232px] desk:px-7 desk:text-[22px] desk:has-[>svg]:px-7 min-[1200px]:h-[62px] min-[1200px]:w-[256px] min-[1200px]:text-[23px]",
                  pressed ? "bg-ink/90 text-white" : "text-ink",
                )}
              >
                {/* Label left, count right; the component wraps children in one box. */}
                <span className="flex items-center gap-3 desk:w-[176px] desk:justify-between min-[1200px]:w-[200px]">
                  <span>{dict.sources.labels[id]}</span>
                  <span className={pressed ? "text-white/70" : "text-ink-2"}>{counts[id]}</span>
                </span>
              </LiquidButton>
              {/* Desktop only: a terminal-green marker pointing at the selected bubble. */}
              <PixelTriangle
                className={`bubble-marker pointer-events-none absolute top-1/2 -right-6 hidden h-[13px] w-[7px] desk:block ${
                  pressed ? "is-on" : ""
                }`}
              />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
