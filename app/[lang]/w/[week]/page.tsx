import type { Metadata } from "next";
import { DayContent } from "@/components/DayContent";
import { Hero } from "@/components/Hero";
import { counts, listWeeks, loadWeek } from "@/lib/data";
import { DICT, HTML_LANG, LANGS, isLang, type Lang } from "@/lib/i18n";

export const dynamicParams = false;

// One page per file in data/week/.
export function generateStaticParams() {
  return listWeeks().map((week) => ({ week }));
}

type Props = { params: Promise<{ lang: string; week: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, week } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  const { from, to } = loadWeek(week);
  const title = DICT[l].meta.weekTitle(DICT[l].content.range(from, to));
  const path = (to: Lang) => `/${to}/w/${week}/`;
  return {
    title,
    description: DICT[l].meta.weekDescription,
    alternates: {
      canonical: path(l),
      languages: {
        ...Object.fromEntries(LANGS.map((to) => [HTML_LANG[to], path(to)])),
        "x-default": path("en"),
      },
    },
    openGraph: { locale: l === "zh" ? "zh_CN" : "en_US", title, url: path(l) },
  };
}

export default async function WeekPage({ params }: Props) {
  const { lang, week } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  const data = loadWeek(week);
  return (
    <>
      <div className="blobs" aria-hidden="true"><span /><span /><span /></div>
      <Hero day={data} lang={l} counts={counts(data)} />
      <main id="content" className="px-4 pb-16 pt-4 desk:pt-0">
        <DayContent day={data} lang={l} />
      </main>
    </>
  );
}
