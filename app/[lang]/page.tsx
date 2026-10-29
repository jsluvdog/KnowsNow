import { listDates } from "@/lib/data";
import { isLang } from "@/lib/i18n";

// /en and /zh -> the latest day in that language.
export default async function LangHome({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const href = `/${isLang(lang) ? lang : "en"}/d/${listDates()[0]}/`;
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=${href}`} />
      <p className="p-8">
        <a className="underline" href={href}>KnowsNow</a>
      </p>
    </>
  );
}
