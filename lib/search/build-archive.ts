// The archive: every item of every daily push, as one MiniSearch index per language.
// Built at build time (app/[lang]/search-index.json) and loaded by the browser on the
// first search. /en indexes the English fields, falling back to Chinese ones.
// Server only: it reads data/ from disk.

import MiniSearch from "minisearch";
import { listDates, loadDay } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { INDEX_OPTIONS, type ArchiveDoc } from "./archive";

const pick = (lang: Lang, zh: string, en?: string) => (lang === "en" && en ? en : zh);

export function buildArchive(lang: Lang): string {
  const docs: ArchiveDoc[] = [];
  for (const date of listDates()) {
    const day = loadDay(date);
    for (const it of day.gh?.items ?? []) {
      docs.push({
        id: `${date}:${it.url}`, src: "github", date, url: it.url,
        name: it.name,
        line: pick(lang, it.tagline, it.tagline_en),
        meta: it.stars ? `★ ${it.stars}` : "",
        zhOnly: lang === "en" && !it.tagline_en,
        text: [pick(lang, it.desc, it.desc_en), ...(lang === "en" && it.tags_en?.length ? it.tags_en : it.tags), it.lang].join(" "),
      });
    }
    for (const it of day.hf?.items ?? []) {
      docs.push({
        id: `${date}:${it.url}`, src: "hf", date, url: it.url,
        name: pick(lang, it.name, it.name_en),
        line: pick(lang, it.tagline, it.tagline_en),
        meta: it.metaline,
        zhOnly: lang === "en" && !it.tagline_en,
        text: [pick(lang, it.desc, it.desc_en), ...(lang === "en" && it.tags_en?.length ? it.tags_en : it.tags)].join(" "),
      });
    }
    for (const g of day.x?.groups ?? []) {
      for (const it of g.items) {
        docs.push({
          id: `${date}:${it.url}`, src: "x", date, url: it.url,
          name: pick(lang, it.title, it.title_en),
          line: pick(lang, it.note, it.note_en),
          meta: "",
          zhOnly: lang === "en" && !it.title_en,
          text: "",
        });
      }
    }
  }
  // The same link can appear twice in one day (an X post listed under two groups);
  // MiniSearch refuses duplicate ids, so keep only the first.
  const seen = new Set<string>();
  const unique = docs.filter((d) => !seen.has(d.id) && seen.add(d.id));
  const ms = new MiniSearch<ArchiveDoc>(INDEX_OPTIONS);
  ms.addAll(unique);
  return JSON.stringify(ms);
}
