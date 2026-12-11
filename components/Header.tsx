import { editionLinks, type Issue } from "@/lib/data";
import { DICT, type Lang } from "@/lib/i18n";
import { EditionToggle } from "./EditionToggle";
import { LangToggle } from "./LangToggle";
import { Wordmark } from "./Wordmark";

export function Header({ day, path, lang, live }: { day: Issue; path: string; lang: Lang; live: boolean }) {
  const t = DICT[lang].header;
  return (
    <header className="under-panel relative z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-[var(--page-x)] pt-5 desk:pt-14">
      <Wordmark path={path} />
      <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-5">
        <EditionToggle current={day.kind === "week" ? "weekly" : "daily"} links={editionLinks(day, live)} />
        {/* min-w: the widest English date (76px) or week range (84px), so both languages
            share one header layout. Week ranges leave out the year (see BRIEF 4a). */}
        {day.kind === "week" ? (
          <time dateTime={day.week} className="hidden min-w-[84px] whitespace-nowrap text-right text-[13px] font-medium tracking-[-0.01em] text-ink-2 tabular-nums sm:block">
            {t.week(day.from, day.to)}
          </time>
        ) : (
          <time dateTime={day.date} className="hidden min-w-[76px] text-right text-[13px] font-medium tracking-[-0.01em] text-ink-2 tabular-nums sm:block">
            {t.date(day.date)}
          </time>
        )}
        <LangToggle path={path} />
      </div>
    </header>
  );
}
