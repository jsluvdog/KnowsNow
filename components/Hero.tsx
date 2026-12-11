import type { Issue } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { Bubbles } from "./Bubbles";
import { Panel } from "./Panel";
import { GreetingSlot } from "./GreetingSlot";
import { HeroTerminal } from "./HeroTerminal";
import { Header } from "./Header";
import { SceneMount } from "./SceneMount";

type Props = { day: Issue; lang: Lang; counts: { all: number; x: number; github: number; hf: number }; live?: boolean };

// Desktop: everything is layered over a full-height canvas.
// Mobile: header, bubbles, character and greeting stack in that order.
export function Hero({ day, lang, counts, live = false }: Props) {
  // Path after /<lang>/ for this page, shared by the wordmark and the language links.
  // Live pages (/<lang>/ and /<lang>/w/) have no date in their path.
  const path = day.kind === "week" ? (live ? "w/" : `w/${day.week}/`) : live ? "" : `d/${day.date}/`;
  return (
    <section className="relative flex flex-col desk:block desk:h-[100svh] desk:min-h-[640px]">
      <div className="vignette pointer-events-none absolute inset-0" />
      <Header day={day} path={path} lang={lang} live={live} />
      <div className="px-4 pt-5 relative z-30 desk:absolute desk:left-[var(--bubbles-x)] desk:top-1/2 desk:-translate-y-1/2 desk:p-0">
        <Bubbles counts={counts} />
      </div>
      <div className="relative h-[52svh] min-h-[340px] desk:absolute desk:inset-0 desk:h-auto">
        <SceneMount />
      </div>
      <GreetingSlot>
        <HeroTerminal />
      </GreetingSlot>
      <Panel counts={counts} day={day} />
    </section>
  );
}
