// Turning text into search terms, shared by the archive index (built at build time) and
// the queries typed in the browser, so both sides split words the same way.

import glossary from "./glossary.json";

const LATIN = /[a-z0-9][a-z0-9.+#_-]*/g;
const CJK_RUN = /[㐀-鿿]+/g;
const trimWord = (w: string) => w.replace(/[.\-_]+$/, "");

/** Latin words, plus overlapping pairs of Chinese characters (single ones on their own). */
export function tokenize(text: string): string[] {
  const s = text.toLowerCase();
  const out = (s.match(LATIN) ?? []).map(trimWord);
  for (const run of s.match(CJK_RUN) ?? []) {
    if (run.length === 1) out.push(run);
    for (let i = 0; i + 1 < run.length; i++) out.push(run.slice(i, i + 2));
  }
  return out.filter(Boolean);
}

// Words that say what kind of answer someone wants, not what it is about.
const STOP = new Set(
  (
    "a an the and or of for to in on with by is are be me my i im i'm you we what which who how where that this it " +
    "best good great top cool nice useful popular find show give get want need looking look some any can could " +
    "should would please help make makes making improve better tool tools project projects repo repos github " +
    "huggingface app apps thing things software library " +
    "trending hot new latest recent recently"
  ).split(" "),
);
// Chinese filler: what someone wants, not what it is about. Longest first, so 我想要
// goes before 我想 and 想要.
const FILLER = [
  "我想要", "我想找", "有没有", "有什么", "推荐一个", "推荐一下", "帮我找", "找一个", "找一款", "一个", "一款", "一些",
  "我想", "想要", "我要", "需要", "能够", "可以", "什么", "哪些", "哪个", "好用", "最好", "推荐", "帮我", "找个",
  "提高", "提升", "改善", "增强", "用来", "用于", "关于", "相关", "支持", "工具", "项目", "软件", "应用", "东西",
  "开源项目", "一下", "怎么", "如何", "我", "能", "的", "找", "请", "吗", "呢", "吧", "和", "与", "或", "把", "给",
  "让", "做", "用", "个", "款", "些", "好", "是", "在", "有", "要", "想",
].sort((a, b) => b.length - a.length);

// Terms that are in almost every result, so they rank last and are the first dropped.
const GENERIC = new Set(["ai", "model", "llm", "open", "source", "open source", "app", "data", "text", "web"]);

// Chinese -> English search terms (glossary.json), longest Chinese term first.
const GLOSSARY: [string, string][] = Object.entries(glossary as Record<string, string | Record<string, string>>)
  .filter((e): e is [string, Record<string, string>] => typeof e[1] === "object")
  .flatMap(([, terms]) => Object.entries(terms))
  .sort((a, b) => b[0].length - a[0].length);

const TRENDING = /\b(trending|hot|new|latest|recent|recently|this (week|month))\b|热门|最新|趋势|近期|最近/i;
export const wantsTrending = (query: string) => TRENDING.test(query);

export type Keywords = {
  /** Most important first; a term may be several words ("vector database"). */
  terms: string[];
  /** True when Chinese words were translated through the glossary. */
  translated: boolean;
};

/**
 * What to send to the live APIs. Known Chinese terms are translated, filler words
 * dropped, English words kept. A Chinese query with no known term is searched as typed
 * (minus filler), since some projects describe themselves in Chinese.
 */
export function keywords(query: string): Keywords {
  let q = ` ${query.toLowerCase()} `;
  const found: { at: number; term: string }[] = [];
  let translated = false;
  for (const [zh, en] of GLOSSARY) {
    let i = q.indexOf(zh);
    while (i >= 0) {
      found.push({ at: i, term: en });
      translated = true;
      q = q.slice(0, i) + " ".repeat(zh.length) + q.slice(i + zh.length); // keep positions
      i = q.indexOf(zh);
    }
  }
  for (const f of FILLER) q = q.split(f).join(" ".repeat(f.length));
  for (const m of q.matchAll(LATIN)) {
    const w = trimWord(m[0]);
    if (w && !STOP.has(w)) found.push({ at: m.index ?? 0, term: w });
  }
  // Leftover Chinese is kept only when nothing was recognised at all.
  if (!found.length) for (const m of q.matchAll(CJK_RUN)) found.push({ at: m.index ?? 0, term: m[0] });

  found.sort((a, b) => a.at - b.at);
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const { term } of found) {
    // Drop a term whose words are all already in (e.g. "3d" after "3d modeling").
    const words = term.split(" ");
    if (words.every((w) => seen.has(w))) continue;
    words.forEach((w) => seen.add(w));
    terms.push(term);
  }
  const ranked = [...terms.filter((t) => !GENERIC.has(t)), ...terms.filter((t) => GENERIC.has(t))];
  return { terms: ranked, translated };
}

/** The terms as single words, most important first, without repeats or small words ("to"). */
export function words(terms: string[], max = Infinity): string[] {
  const out: string[] = [];
  for (const w of terms.flatMap((t) => t.split(" "))) if (!STOP.has(w) && !out.includes(w)) out.push(w);
  return out.slice(0, max);
}

/** Archive query terms: the same words as the index, minus stop words and filler. */
export function queryTerms(query: string): string[] {
  let q = query.toLowerCase();
  for (const f of FILLER) q = q.split(f).join(" ");
  return [...new Set(tokenize(q).filter((t) => !STOP.has(t)))];
}
