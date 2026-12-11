import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DICT, LANGS, isLang } from "@/lib/i18n";
import { SiteShell } from "../site-shell";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: "KnowsNow",
    description: DICT[lang].meta.description,
  };
}

export default async function LangLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <SiteShell lang={lang}>{children}</SiteShell>;
}
