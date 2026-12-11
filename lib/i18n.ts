// Every UI string on the site, in English (the default) and Simplified Chinese.
// The wordmark stays "KnowsNow" in both. News content comes from data/, not from here.

import type { Src } from "./experience";
import type { AiNotice, Source } from "./search";

export const LANGS = ["en", "zh"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

/** Value for <html lang> and hreflang. */
export const HTML_LANG: Record<Lang, string> = { en: "en", zh: "zh-Hans" };

export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

/** Remembered only when the visitor uses the toggle; never read from the browser language. */
export const LANG_KEY = "kn-lang";

// Time since a post, worked out in the browser: "25m ago" under an hour, "3.8h ago"
// under two days, then "3d ago" (Chinese: 25 分钟前, 3.8 小时前, 3 天前).
function ago(ms: number, min: string, hour: string, day: string) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  if (m < 60) return `${m}${min}`;
  if (m < 48 * 60) return `${(m / 60).toFixed(1)}${hour}`;
  return `${Math.floor(m / 1440)}${day}`;
}

// Week ranges from two calendar dates ("2026-10-26", "2026-11-01"); UTC keeps the day.
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const ymd = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay() };
};

const en = {
  meta: {
    title: (date: string) => `KnowsNow · ${date}`,
    description: "A daily info radar: the day's notable items from X, GitHub and Hugging Face.",
    weekTitle: (range: string) => `KnowsNow · Weekly · ${range}`,
    weekDescription: "The week's notable items from X, GitHub and Hugging Face.",
  },
  header: {
    edition: "Edition",
    daily: "Daily",
    weekly: "Weekly",
    language: "Language",
    // "2026-10-27" -> "Oct 27, 2026"
    date: (iso: string) =>
      new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }),
    // Top-right box on week pages, no year: "Oct 26–Nov 1", or "May 24–30" in one month.
    week: (from: string, to: string) => {
      const a = ymd(from), b = ymd(to);
      return `${MON[a.m]} ${a.d}–${a.m === b.m ? "" : `${MON[b.m]} `}${b.d}`;
    },
  },
  sources: {
    nav: "Sources",
    labels: { all: "All platforms", x: "X", github: "GitHub", hf: "Hugging Face" } as Record<Src, string>,
  },
  panel: {
    close: "Close",
    region: (source: string) => `${source} items`,
    today: (n: number) => `Today · ${n} items`,
    week: (week: string, range: string, n: number) => `${week} · ${range} · ${n} items`,
  },
  greeting: {
    lines: ["Hiiii", "Welcome to KnowsNow.", "Let’s explore the news together."],
    weekly: "Weekly edition: coming soon.",
  },
  character: "An original character with a retro TV for a head. Its pixel eyes follow your cursor.",
  content: {
    title: "Daily push,",
    weekTitle: "Weekly roundup,",
    // "Oct 26 – Nov 1, 2026"; the year shows twice only when the week crosses it.
    range: (from: string, to: string) => {
      const a = ymd(from), b = ymd(to);
      return `${MON[a.m]} ${a.d}${a.y === b.y ? "" : `, ${a.y}`} – ${MON[b.m]} ${b.d}, ${b.y}`;
    },
    // "Tue 27 Oct": the day an item was first pushed.
    day: (iso: string) => {
      const a = ymd(iso);
      return `${WD_EN[a.wd]} ${a.d} ${MON[a.m]}`;
    },
    hot: "Hot",
    post: "Post",
    tags: "Tags",
    unavailable: (source: string) => `${source} is unavailable today.`,
    // "No new picks today. These are from [Fri 27 Nov]."
    carried: ["No new picks today. These are from ", "."] as [string, string],
    unavailableWeek: (source: string) => `${source} is unavailable this week.`,
    emptyGroup: "No posts in this group today.",
    emptyGroupWeek: "No posts in this group this week.",
    posts: (n: number) => (n === 1 ? "1 post" : `${n} posts`),
    chineseOnly: "Chinese only",
    ago: (ms: number) => ago(ms, "m ago", "h ago", "d ago"),
  },
  home: { latest: (date: string) => `Latest daily push: ${date}` },
  search: {
    label: "Search the daily push, GitHub and Hugging Face",
    placeholder: "ask for a tool or project",
    results: "Search results",
    sources: { archive: "daily push", github: "github", "hf-models": "hf", "hf-spaces": "hf space", "hf-datasets": "hf dataset" } as Record<Source, string>,
    // Full names for one-line status messages ("huggingface: timed out").
    names: { archive: "daily push", github: "github", "hf-models": "huggingface", "hf-spaces": "huggingface spaces", "hf-datasets": "huggingface datasets" } as Record<Source, string>,
    live: "live",
    searching: (q: string) => `searching for "${q}"…`,
    limited: (source: string, seconds: number) =>
      `${source}: rate limited, try again in ${seconds <= 90 ? "a minute" : `${Math.ceil(seconds / 60)} minutes`}`,
    offline: (source: string) => `${source}: offline or not responding`,
    timeout: (source: string) => `${source}: timed out`,
    searchingFor: (terms: string) => `searching: ${terms}`,
    aiSearching: (queries: string[]) => `ai searched: ${queries.join(" · ")}`,
    notice: {
      resting: "ai: resting, showing keyword results",
      "limit-ip": "ai: you have used today's ai searches, showing keyword results",
      "limit-global": "ai: today's shared ai searches are used up, showing keyword results",
      unranked: "ai: could not rank these, showing them as found",
    } as Record<AiNotice, string>,
    done: (n: number) => (n ? `${n} result${n === 1 ? "" : "s"}.` : "nothing found, try other words."),
    unknown: (cmd: string) => `unknown command ${cmd}. type /help`,
    help: [
      "type what you need, then press Enter (Shift+Enter for a new line). e.g. best 3D AI modeling tool",
      "add \"trending\" for projects active in the last 30 days",
      "/help   show this help",
      "/clear  clear the screen",
      "/lang   switch to Chinese (/lang en, /lang zh)",
      "searches the daily push, then GitHub and Hugging Face live from your browser.",
      "your words go only to GitHub and Hugging Face, and nothing is stored.",
    ],
  },
};

export type Dict = typeof en;

const zh: Dict = {
  meta: {
    title: (date: string) => `KnowsNow · ${date}`,
    description: "每日信息雷达：X、GitHub 与 Hugging Face 当天值得关注的内容。",
    weekTitle: (range: string) => `KnowsNow · 每周 · ${range}`,
    weekDescription: "X、GitHub 与 Hugging Face 本周值得关注的内容。",
  },
  header: {
    edition: "版本",
    daily: "每日",
    weekly: "每周",
    language: "语言",
    // "2026-10-27" -> "2026.10.27": the compact Chinese form fits the English date's box,
    // so switching language never moves the header.
    date: (iso: string) => iso.replace(/-/g, "."),
    // "10.26–11.01", no year.
    week: (from: string, to: string) => `${from.slice(5).replace("-", ".")}–${to.slice(5).replace("-", ".")}`,
  },
  sources: {
    nav: "信息源",
    labels: { all: "全部平台", x: "X", github: "GitHub", hf: "Hugging Face" },
  },
  panel: {
    close: "关闭",
    region: (source: string) => `${source} 内容`,
    today: (n: number) => `今日 · ${n} 条`,
    week: (week: string, range: string, n: number) => `${week} · ${range} · ${n} 条`,
  },
  greeting: {
    lines: ["嗨～", "欢迎来到 KnowsNow。", "一起来看看今天的新闻吧。"],
    weekly: "周报：即将上线。",
  },
  character: "一个以复古电视为头的原创角色，它的像素眼睛会跟随你的光标。",
  content: {
    title: "每日推送 ·",
    weekTitle: "每周精选 ·",
    // "2026年10月26日 – 11月1日"; the year shows twice only when the week crosses it.
    range: (from: string, to: string) => {
      const a = ymd(from), b = ymd(to);
      return `${a.y}年${a.m + 1}月${a.d}日 – ${a.y === b.y ? "" : `${b.y}年`}${b.m + 1}月${b.d}日`;
    },
    // "10月27日 周二"
    day: (iso: string) => {
      const a = ymd(iso);
      return `${a.m + 1}月${a.d}日 ${WD_ZH[a.wd]}`;
    },
    hot: "热门",
    post: "原帖",
    tags: "标签",
    unavailable: (source: string) => `${source} 今日暂不可用。`,
    carried: ["今日暂无新推送，以下为 ", " 的推送。"],
    unavailableWeek: (source: string) => `${source} 本周暂不可用。`,
    emptyGroup: "该分组今日暂无内容。",
    emptyGroupWeek: "该分组本周暂无内容。",
    posts: (n: number) => `${n} 条`,
    chineseOnly: "仅中文",
    ago: (ms: number) => ago(ms, " 分钟前", " 小时前", " 天前"),
  },
  home: { latest: (date: string) => `最新每日推送：${date}` },
  search: {
    label: "搜索每日推送、GitHub 与 Hugging Face",
    placeholder: "想找什么工具或项目？",
    results: "搜索结果",
    sources: { archive: "每日推送", github: "GitHub", "hf-models": "HF", "hf-spaces": "HF 应用", "hf-datasets": "HF 数据集" },
    names: { archive: "每日推送", github: "GitHub", "hf-models": "Hugging Face", "hf-spaces": "Hugging Face 应用", "hf-datasets": "Hugging Face 数据集" },
    live: "实时",
    searching: (q: string) => `正在搜索“${q}”…`,
    limited: (source: string, seconds: number) =>
      `${source}：请求太频繁，请${seconds <= 90 ? "一分钟" : ` ${Math.ceil(seconds / 60)} 分钟`}后再试`,
    offline: (source: string) => `${source}：暂时无法连接`,
    timeout: (source: string) => `${source}：请求超时`,
    searchingFor: (terms: string) => `实际搜索：${terms}`,
    aiSearching: (queries: string[]) => `AI 搜索了：${queries.join(" · ")}`,
    notice: {
      resting: "AI：休息中，显示关键词搜索结果",
      "limit-ip": "AI：你今天的 AI 搜索次数已用完，显示关键词搜索结果",
      "limit-global": "AI：今天全站的 AI 搜索次数已用完，显示关键词搜索结果",
      unranked: "AI：暂时无法排序，按搜索顺序显示",
    },
    done: (n: number) => (n ? `共 ${n} 条结果。` : "没有找到结果，换个说法试试。"),
    unknown: (cmd: string) => `未知命令 ${cmd}，输入 /help 查看帮助`,
    help: [
      "输入你的需求后按回车（Shift+回车换行），例如：最好的 3D 建模 AI 工具",
      "加上“热门”只看最近 30 天活跃的项目",
      "/help   显示帮助",
      "/clear  清屏",
      "/lang   切换到英文（/lang en、/lang zh）",
      "先搜每日推送，再从你的浏览器实时搜索 GitHub 与 Hugging Face。",
      "你输入的内容只会发送给 GitHub 与 Hugging Face，不会被保存。",
    ],
  },
};

export const DICT: Record<Lang, Dict> = { en, zh };
