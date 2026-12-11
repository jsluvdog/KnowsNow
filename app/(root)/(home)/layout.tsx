import type { Metadata } from "next";
import { DICT } from "@/lib/i18n";
import { SiteShell } from "../../site-shell";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: "KnowsNow",
  description: DICT.en.meta.description,
};

// "/" is the English latest-day page, rendered in place (no redirect).
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="en">{children}</SiteShell>;
}
