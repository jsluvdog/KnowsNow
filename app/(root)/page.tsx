import { listDates } from "@/lib/data";
import { redirectScript } from "@/lib/redirect";

// "/" -> /en/d/<latest>/ (or /zh/... if the visitor chose Chinese with the toggle before).
export default function Home() {
  const rest = `d/${listDates()[0]}/`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: redirectScript(rest) }} />
      <meta httpEquiv="refresh" content={`0; url=/en/${rest}`} />
      <p>
        <a href={`/en/${rest}`}>KnowsNow</a>
      </p>
    </>
  );
}
