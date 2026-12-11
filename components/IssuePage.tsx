import type { Metadata } from "next";
import { DayContent } from "@/components/DayContent";
import { Hero } from "@/components/Hero";
import { counts, loadDay, loadWeek, withLatest } from "@/lib/data";
import { DICT, HTML_LANG, LANGS, type Lang } from "@/lib/i18n";

// Shared by the dated archive pages (/<lang>/d/<date>/, /<lang>/w/<week>/) and the live
// pages that show the newest issue in place (/, /<lang>/, /<lang>/w/). `live` only changes
// where the toggles point and which URL is canonical; the content is the same.

// x-default is always the live English page, for dated and live pages alike.
const alternates = (path: (to: Lang) => string, canonical: string, xDefault: string, withLanguages = true) => ({
  canonical,
  ...(withLanguages && {
    languages: {
      ...Object.fromEntries(LANGS.map((to) => [HTML_LANG[to], path(to)])),
      "x-default": xDefault,
    },
  }),
});

const og = (lang: Lang, title: string, url: string) => ({ locale: lang === "zh" ? "zh_CN" : "en_US", title, url });

/** `root` is the "/" page: canonical /en/, no hreflang cluster of its own. */
export function dayMetadata(lang: Lang, date: string, live: boolean, root = false): Metadata {
  const title = DICT[lang].meta.title(date);
  const path = (to: Lang) => (live ? `/${to}/` : `/${to}/d/${date}/`);
  return {
    title,
    description: DICT[lang].meta.description,
    alternates: root ? alternates(path, path("en"), "/en/", false) : alternates(path, path(lang), "/en/"),
    openGraph: og(lang, title, path(lang)),
  };
}

export function weekMetadata(lang: Lang, week: string, live: boolean): Metadata {
  const { from, to } = loadWeek(week);
  const title = DICT[lang].meta.weekTitle(DICT[lang].content.range(from, to));
  const path = (l: Lang) => (live ? `/${l}/w/` : `/${l}/w/${week}/`);
  return {
    title,
    description: DICT[lang].meta.weekDescription,
    alternates: alternates(path, path(lang), "/en/w/"),
    openGraph: og(lang, title, path(lang)),
  };
}

export function DayPage({ date, lang, live }: { date: string; lang: Lang; live: boolean }) {
  return <Issue issue={withLatest(loadDay(date))} lang={lang} live={live} />;
}

export function WeekPage({ week, lang, live }: { week: string; lang: Lang; live: boolean }) {
  return <Issue issue={loadWeek(week)} lang={lang} live={live} />;
}

function Issue({ issue, lang, live }: { issue: ReturnType<typeof loadDay> | ReturnType<typeof loadWeek>; lang: Lang; live: boolean }) {
  return (
    <>
      <div className="blobs" aria-hidden="true"><span /><span /><span /></div>
      <Hero day={issue} lang={lang} counts={counts(issue)} live={live} />
      <main id="content" className="px-4 pb-16 pt-4 desk:pt-0">
        <DayContent day={issue} lang={lang} />
      </main>
    </>
  );
}
