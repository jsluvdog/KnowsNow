import { LANGS, isLang } from "@/lib/i18n";
import { buildArchive } from "@/lib/search/build-archive";

// /en/search-index.json and /zh/search-index.json: the archive index, written once at build time.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  return new Response(buildArchive(lang), { headers: { "Content-Type": "application/json" } });
}
