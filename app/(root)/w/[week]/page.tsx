import { listWeeks } from "@/lib/data";
import { redirectScript } from "@/lib/redirect";

// /w/<week>/ -> /<lang>/w/<week>/, like the legacy /d/ links.
export const dynamicParams = false;

export function generateStaticParams() {
  return listWeeks().map((week) => ({ week }));
}

export default async function WeekRedirect({ params }: { params: Promise<{ week: string }> }) {
  const { week } = await params;
  const rest = `w/${week}/`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: redirectScript(rest) }} />
      <meta httpEquiv="refresh" content={`0; url=/en/${rest}`} />
      <p>
        <a href={`/en/${rest}`}>KnowsNow · {week}</a>
      </p>
    </>
  );
}
