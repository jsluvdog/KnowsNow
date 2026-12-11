import type { Metadata } from "next";
import { DayPage, dayMetadata } from "@/components/IssuePage";
import { listDates } from "@/lib/data";
import { rememberedLangScript } from "@/lib/redirect";

// "/" is the English latest day, rendered in place. Canonical is /en/ (same page).
// Visitors who chose 中 with the toggle are sent on to /zh/ (still the latest day);
// with JavaScript off "/" simply stays English.
export function generateMetadata(): Metadata {
  return dayMetadata("en", listDates()[0], true, true);
}

export default function Home() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: rememberedLangScript }} />
      <DayPage date={listDates()[0]} lang="en" live />
    </>
  );
}
