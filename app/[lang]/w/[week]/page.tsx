import type { Metadata } from "next";
import { WeekPage, weekMetadata } from "@/components/IssuePage";
import { listWeeks } from "@/lib/data";
import { isLang, type Lang } from "@/lib/i18n";

export const dynamicParams = false;

// One page per file in data/week/ (BRIEF 4a).
export function generateStaticParams() {
  return listWeeks().map((week) => ({ week }));
}

type Props = { params: Promise<{ lang: string; week: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, week } = await params;
  return weekMetadata(isLang(lang) ? lang : "en", week, false);
}

export default async function DatedWeek({ params }: Props) {
  const { lang, week } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  return <WeekPage week={week} lang={l} live={false} />;
}
