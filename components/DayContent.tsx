import { type GhSource, type HfSource, type Issue, type XSource } from "@/lib/data";
import { DICT, type Lang } from "@/lib/i18n";
import { xGroupLabel } from "@/lib/x-groups";
import { CarriedFrom, DayTag, Tags, Txt, XTime, emptyGroup, nameEn, unavailable, type L } from "./ContentText";

function Unavailable({ name, l }: { name: string; l: L }) {
  return <p className="mt-3 text-ink-2">{unavailable(name, l)}</p>;
}

function XSection({ x, date, l }: { x: XSource | null; date: string; l: L }) {
  const total = x ? x.groups.reduce((s, g) => s + g.items.length, 0) : 0;
  return (
    <section id="x" aria-labelledby="x-h" className="mt-12">
      <h2 id="x-h" className="font-terminal text-[34px] leading-none">X</h2>
      {!x || (total === 0 && x.hot.length === 0) ? (
        <Unavailable name="X" l={l} />
      ) : (
        <>
          {x.headline && <p className="mt-2 text-ink-2"><Txt zh={x.headline} en={x.headline_en} l={l} /></p>}
          {x.hot.length > 0 && (
            <>
              <h3 className="mt-6 font-terminal text-[24px] leading-tight">{l.t.content.hot}</h3>
              <ol className="mt-2 list-decimal space-y-2 pl-6">
                {x.hot.map((h) => (
                  <li key={h.n}>
                    <Txt zh={h.text} en={h.text_en} l={l} /> <a className="underline" href={h.url}>{l.t.content.post}</a>
                    {h.day && <span className="font-mono text-xs text-ink-2"> · <DayTag day={h.day} l={l} /></span>}
                  </li>
                ))}
              </ol>
            </>
          )}
          {x.groups.map((g) => (
            <div key={g.title}>
              <h3 className="mt-8 font-terminal text-[24px] leading-tight">
                <Txt zh={g.title} en={xGroupLabel(g)} l={l} />
              </h3>
              {g.items.length === 0 ? (
                <p className="mt-2 text-ink-2">{emptyGroup(l)}</p>
              ) : (
                <ol className="mt-2 space-y-4">
                  {g.items.map((it) => (
                    <li key={it.url}>
                      <p className="font-mono text-xs text-ink-2">
                        <XTime it={it} date={date} l={l} />
                      </p>
                      <a className="underline" href={it.url}><Txt zh={it.title} en={it.title_en} l={l} /></a>
                      {it.note && <p className="text-sm text-ink-2"><Txt zh={it.note} en={it.note_en} l={l} /></p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
          {x.footer && <p className="mt-6 font-mono text-xs text-ink-2"><Txt zh={x.footer} en={x.footer_en} l={l} /></p>}
        </>
      )}
    </section>
  );
}

function GhSection({ gh, l }: { gh: GhSource | null; l: L }) {
  return (
    <section id="github" aria-labelledby="gh-h" className="mt-12">
      <h2 id="gh-h" className="font-terminal text-[34px] leading-none">GitHub</h2>
      {!gh || gh.items.length === 0 ? (
        <Unavailable name="GitHub" l={l} />
      ) : (
        <>
          <CarriedFrom from={gh.from} l={l} className="mt-2 text-sm text-ink-2" />
          {gh.headline && <p className="mt-2 text-ink-2"><Txt zh={gh.headline} en={gh.headline_en} l={l} /></p>}
          <ol className="mt-4 space-y-6">
            {gh.items.map((it) => (
              <li key={it.url}>
                <h3 className="font-terminal text-[24px] leading-tight"><a className="underline underline-offset-4" href={it.url}><Txt zh={it.name} en={nameEn(it)} l={l} /></a></h3>
                <p><Txt zh={it.tagline} en={it.tagline_en} l={l} /></p>
                <p className="mt-1 text-sm text-ink-2"><Txt zh={it.desc} en={it.desc_en} l={l} /></p>
                <p className="mt-1 font-mono text-xs text-ink-2">
                  {[it.stars && `★ ${it.stars}`, it.lang].filter(Boolean).join(" · ")}
                  {it.day && <> · <DayTag day={it.day} l={l} /></>}
                </p>
                <Tags tags={it.tags} en={it.tags_en} l={l} />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function HfSection({ hf, l }: { hf: HfSource | null; l: L }) {
  return (
    <section id="hf" aria-labelledby="hf-h" className="mt-12">
      <h2 id="hf-h" className="font-terminal text-[34px] leading-none">Hugging Face</h2>
      {!hf || hf.items.length === 0 ? (
        <Unavailable name="Hugging Face" l={l} />
      ) : (
        <>
          <CarriedFrom from={hf.from} l={l} className="mt-2 text-sm text-ink-2" />
          {hf.headline && <p className="mt-2 text-ink-2"><Txt zh={hf.headline} en={hf.headline_en} l={l} /></p>}
          <ol className="mt-4 space-y-6">
            {hf.items.map((it) => (
              <li key={it.url}>
                <h3 className="font-terminal text-[24px] leading-tight"><a className="underline underline-offset-4" href={it.url}><Txt zh={it.name} en={nameEn(it)} l={l} /></a></h3>
                <p><Txt zh={it.tagline} en={it.tagline_en} l={l} /></p>
                <p className="mt-1 text-sm text-ink-2"><Txt zh={it.desc} en={it.desc_en} l={l} /></p>
                {(it.metaline || it.day) && (
                  <p className="mt-1 font-mono text-xs text-ink-2">
                    {it.metaline}
                    {it.metaline && it.day && " · "}
                    <DayTag day={it.day} l={l} />
                  </p>
                )}
                <Tags tags={it.tags} en={it.tags_en} l={l} />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

// Plain HTML content: what search engines, screen readers and no-JS visitors get.
// The same component renders a day page and a week page.
export function DayContent({ day, lang }: { day: Issue; lang: Lang }) {
  const t = DICT[lang];
  const l: L = { lang, t, week: day.kind === "week" ? { pages: day.pages } : undefined };
  return (
    <div className="day-content glass mx-auto max-w-3xl rounded-3xl px-5 py-8 desk:px-10 desk:py-10">
      {day.kind === "week" ? (
        <>
          <h1 className="font-terminal text-[46px] leading-none desk:text-[52px]">
            {t.content.weekTitle} <span className="whitespace-nowrap">{day.week}</span>
          </h1>
          <p className="mt-3 font-mono text-sm text-ink-2">
            {t.content.range(day.from, day.to)}
          </p>
        </>
      ) : (
        <h1 className="font-terminal text-[46px] leading-none desk:text-[52px]">
          {t.content.title} <span className="whitespace-nowrap">{day.date}</span>
        </h1>
      )}
      <XSection x={day.x} date={day.kind === "day" ? day.date : day.to} l={l} />
      <GhSection gh={day.gh} l={l} />
      <HfSection hf={day.hf} l={l} />
    </div>
  );
}
