import type { Metadata } from "next";
import { WeekPage, weekMetadata } from "@/components/IssuePage";
import { listWeeks } from "@/lib/data";
import { isLang, type Lang } from "@/lib/i18n";

// /en/w/ and /zh/w/ show the newest week in place, like /en/ does for the day.
type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  const week = listWeeks()[0];
  return week ? weekMetadata(l, week, true) : { robots: { index: false } };
}

export default async function LatestWeek({ params }: Props) {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  const week = listWeeks()[0];
  if (!week) {
    // No weekly file yet: nothing to show, so send readers back to the daily.
    return (
      <p className="p-8">
        <a className="underline" href={`/${l}/`}>KnowsNow</a>
      </p>
    );
  }
  return <WeekPage week={week} lang={l} live />;
}
