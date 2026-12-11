import type { Metadata } from "next";
import { DayPage, dayMetadata } from "@/components/IssuePage";
import { listDates } from "@/lib/data";
import { isLang, type Lang } from "@/lib/i18n";

// /en/ and /zh/ show the newest day in place: every build re-renders them, so a refresh
// after the next publish shows the new day. The dated page stays as the archive copy.
type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return dayMetadata(isLang(lang) ? lang : "en", listDates()[0], true);
}

export default async function LatestDay({ params }: Props) {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : "en";
  return <DayPage date={listDates()[0]} lang={l} live />;
}
