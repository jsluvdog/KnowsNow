import type { Metadata } from "next";
import { DayContent } from "@/components/DayContent";
import { Hero } from "@/components/Hero";
import { counts, listDates, loadDay } from "@/lib/data";
import { DICT, HTML_LANG, LANGS, isLang, type Lang } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() {
  return listDates().map((date) => ({ date }));
}

type Props = { params: Promise<{ lang: string; date: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, date } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  const path = (to: Lang) => `/${to}/d/${date}/`;
  return {
    title: DICT[l].meta.title(date),
    description: DICT[l].meta.description,
    alternates: {
      canonical: path(l),
      languages: {
        ...Object.fromEntries(LANGS.map((to) => [HTML_LANG[to], path(to)])),
        "x-default": path("en"),
      },
    },
    openGraph: { locale: l === "zh" ? "zh_CN" : "en_US", title: DICT[l].meta.title(date), url: path(l) },
  };
}

export default async function DayPage({ params }: Props) {
  const { lang, date } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  const day = loadDay(date);
  return (
    <>
      <div className="blobs" aria-hidden="true"><span /><span /><span /></div>
      <Hero day={day} lang={l} counts={counts(day)} />
      <main id="content" className="px-4 pb-16 pt-4 desk:pt-0">
        <DayContent day={day} lang={l} />
      </main>
    </>
  );
}
