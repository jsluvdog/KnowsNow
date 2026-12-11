import type { Metadata } from "next";
import { DayPage, dayMetadata } from "@/components/IssuePage";
import { listDates } from "@/lib/data";
import { isLang, type Lang } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() {
  return listDates().map((date) => ({ date }));
}

type Props = { params: Promise<{ lang: string; date: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, date } = await params;
  return dayMetadata(isLang(lang) ? lang : "en", date, false);
}

export default async function DatedDay({ params }: Props) {
  const { lang, date } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  return <DayPage date={date} lang={l} live={false} />;
}
