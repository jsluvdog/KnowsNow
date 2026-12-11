import type { Issue, GhItem, GhSource, HfItem, HfSource, XSource } from "@/lib/data";
import type { Src } from "@/lib/experience";
import { xGroupLabel } from "@/lib/x-groups";
import { CarriedFrom, DayTag, Tags, Txt, XTime, emptyGroup, nameEn, unavailable, type L } from "./ContentText";

// The glass panel's body: the same day or week as the plain HTML page, laid out for reading
// inside the screen. GitHub and Hugging Face are cards; X is the hot list, then groups.

type H = "h3" | "h4";

const xTotal = (x: XSource) => x.groups.reduce((s, g) => s + g.items.length, 0);

function Unavailable({ name, l }: { name: string; l: L }) {
  return (
    <p className="panel-card mt-6 flex items-center gap-3 rounded-2xl px-5 py-4 font-mono text-[13px] text-ink-2">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ink-2/60" />
      {unavailable(name, l)}
    </p>
  );
}

function Lede({ zh, en, l }: { zh: string; en?: string; l: L }) {
  if (!zh) return null;
  return (
    <p className="mt-3 max-w-[62ch] text-[17px] leading-snug text-ink desk:text-[18px]">
      <Txt zh={zh} en={en} l={l} />
    </p>
  );
}

type CardProps = { it: GhItem | HfItem; meta: string; l: L; h: H };

function Card({ it, meta, l, h: Heading }: CardProps) {
  return (
    <li className="panel-card flex flex-col rounded-[20px] p-5 desk:p-6">
      <div className="flex items-baseline justify-between gap-3 font-mono text-[12px] text-ink-2">
        <span>
          {it.n}
          {it.day && <> · <DayTag day={it.day} l={l} linkClass="panel-link" /></>}
        </span>
        {meta && <span className="tabular-nums">{meta}</span>}
      </div>
      <Heading className="mt-3 font-terminal text-[26px] leading-[1.05] [overflow-wrap:anywhere]">
        <a className="panel-link" href={it.url}>
          <Txt zh={it.name} en={nameEn(it)} l={l} />
        </a>
      </Heading>
      <p className="mt-2 text-[15px] font-medium leading-snug">
        <Txt zh={it.tagline} en={it.tagline_en} l={l} />
      </p>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
        <Txt zh={it.desc} en={it.desc_en} l={l} />
      </p>
      <Tags tags={it.tags} en={it.tags_en} l={l} className="mt-auto pt-4" />
    </li>
  );
}

function GhBody({ gh, l, h }: { gh: GhSource | null; l: L; h: H }) {
  if (!gh || gh.items.length === 0) return <Unavailable name="GitHub" l={l} />;
  return (
    <>
      <CarriedFrom from={gh.from} l={l} linkClass="panel-link underline underline-offset-2" className="panel-card mt-6 rounded-2xl px-5 py-4 font-mono text-[13px] text-ink-2" />
      <Lede zh={gh.headline} en={gh.headline_en} l={l} />
      <ol className="mt-6 grid gap-4 min-[1100px]:grid-cols-2">
        {gh.items.map((it) => (
          <Card key={it.url} it={it} l={l} h={h} meta={[it.stars && `★ ${it.stars}`, it.lang].filter(Boolean).join(" · ")} />
        ))}
      </ol>
    </>
  );
}

function HfBody({ hf, l, h }: { hf: HfSource | null; l: L; h: H }) {
  if (!hf || hf.items.length === 0) return <Unavailable name="Hugging Face" l={l} />;
  return (
    <>
      <CarriedFrom from={hf.from} l={l} linkClass="panel-link underline underline-offset-2" className="panel-card mt-6 rounded-2xl px-5 py-4 font-mono text-[13px] text-ink-2" />
      <Lede zh={hf.headline} en={hf.headline_en} l={l} />
      <ol className="mt-6 grid gap-4 min-[1100px]:grid-cols-2">
        {hf.items.map((it) => (
          <Card key={it.url} it={it} l={l} h={h} meta={it.metaline} />
        ))}
      </ol>
    </>
  );
}

function XBody({ x, date, l, h: Heading }: { x: XSource | null; date: string; l: L; h: H }) {
  if (!x || (xTotal(x) === 0 && x.hot.length === 0)) return <Unavailable name="X" l={l} />;
  return (
    <>
      <Lede zh={x.headline} en={x.headline_en} l={l} />
      {x.hot.length > 0 && (
        <div className="panel-card mt-6 rounded-[20px] p-5 desk:p-6">
          <Heading className="font-terminal text-[26px] leading-none">{l.t.content.hot}</Heading>
          <ol className="mt-4 space-y-3">
            {x.hot.map((hot) => (
              <li key={hot.url} className="grid grid-cols-[2rem_1fr] gap-2">
                <span className="pt-[3px] font-mono text-[12px] text-ink-2">{hot.n}</span>
                <p className="text-[16px] leading-snug">
                  <Txt zh={hot.text} en={hot.text_en} l={l} />{" "}
                  <a className="panel-link whitespace-nowrap font-mono text-[12px] text-ink-2" href={hot.url}>
                    {l.t.content.post} ↗
                  </a>
                  {hot.day && (
                    <span className="whitespace-nowrap font-mono text-[12px] text-ink-2">
                      {" · "}
                      <DayTag day={hot.day} l={l} linkClass="panel-link" />
                    </span>
                  )}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
      {x.groups.map((g) => (
        <div key={g.title} className="mt-10">
          <div className="flex items-baseline justify-between gap-4 border-b border-ink/15 pb-2">
            <Heading className="font-terminal text-[26px] leading-none">
              <Txt zh={g.title} en={xGroupLabel(g)} l={l} />
            </Heading>
            <span className="shrink-0 font-mono text-[12px] text-ink-2">{l.t.content.posts(g.items.length)}</span>
          </div>
          {g.items.length === 0 ? (
            <p className="py-4 text-[14px] text-ink-2">{emptyGroup(l)}</p>
          ) : (
            <ol>
              {g.items.map((it) => (
                <li key={it.url} className="grid gap-1 border-b border-ink/10 py-4 desk:grid-cols-[184px_1fr] desk:gap-6">
                  <p className="pt-[3px] font-mono text-[12px] text-ink-2 tabular-nums">
                    <XTime it={it} date={date} l={l} />
                  </p>
                  <div>
                    <a className="panel-link text-[16px] font-medium leading-snug" href={it.url}>
                      <Txt zh={it.title} en={it.title_en} l={l} />
                    </a>
                    {it.note && (
                      <p className="mt-1 text-[14px] leading-snug text-ink-2">
                        <Txt zh={it.note} en={it.note_en} l={l} />
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
      {x.footer && (
        <p className="mt-6 font-mono text-[12px] text-ink-2">
          <Txt zh={x.footer} en={x.footer_en} l={l} />
        </p>
      )}
    </>
  );
}

const ALL: Exclude<Src, "all">[] = ["x", "github", "hf"];

/** The body for one source, or all three in order (X, GitHub, Hugging Face). */
export function PanelContent({ day, src, l }: { day: Issue; src: Src; l: L }) {
  const body = (s: Exclude<Src, "all">, h: H) =>
    s === "x" ? <XBody x={day.x} date={day.kind === "day" ? day.date : day.to} l={l} h={h} /> : s === "github" ? <GhBody gh={day.gh} l={l} h={h} /> : <HfBody hf={day.hf} l={l} h={h} />;
  if (src !== "all") return body(src, "h3");
  return (
    <>
      {ALL.map((s) => (
        <section key={s} aria-labelledby={`panel-${s}`} className="mt-14 first:mt-8">
          <h3 id={`panel-${s}`} className="font-terminal text-[44px] leading-none desk:text-[52px]">
            {l.t.sources.labels[s]}
          </h3>
          {body(s, "h4")}
        </section>
      ))}
    </>
  );
}
