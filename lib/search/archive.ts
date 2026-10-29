// The archive index's shape, shared by the build (build-archive.ts) and the browser
// (index.ts), so both read and write it with the same options.

import type { Options } from "minisearch";
import { tokenize } from "./terms";

export type ArchiveSrc = "github" | "hf" | "x";

/** What a search hit carries back to the terminal. */
export type ArchiveDoc = {
  id: string;
  src: ArchiveSrc;
  date: string;
  name: string;
  line: string; // one-line description
  meta: string; // stars, size, licence…
  url: string;
  zhOnly: boolean; // /en, and this item has no English text yet
  text: string; // longer description and tags: searched, not shown
};

export const INDEX_OPTIONS: Options<ArchiveDoc> = {
  fields: ["name", "line", "text"],
  storeFields: ["src", "date", "name", "line", "meta", "url", "zhOnly"],
  tokenize,
  processTerm: (t) => t,
};

export const SEARCH_OPTIONS = {
  combineWith: "AND" as const,
  boost: { name: 3, line: 1.5 },
  prefix: (t: string) => t.length >= 3,
  fuzzy: (t: string) => (t.length >= 6 ? 0.15 : 0),
};
