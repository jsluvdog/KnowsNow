import { listDates } from "@/lib/data";
import { redirectScript } from "@/lib/redirect";

// Legacy /d/<date>/ links from before the language routes -> /<lang>/d/<date>/.
export const dynamicParams = false;

export function generateStaticParams() {
  return listDates().map((date) => ({ date }));
}

export default async function LegacyDay({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const rest = `d/${date}/`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: redirectScript(rest) }} />
      <meta httpEquiv="refresh" content={`0; url=/en/${rest}`} />
      <p>
        <a href={`/en/${rest}`}>KnowsNow · {date}</a>
      </p>
    </>
  );
}
