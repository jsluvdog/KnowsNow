import type { XGroup } from "./data";

// Built-in English names for the usual Chinese X group titles; a title_en in the
// overlay wins. Any other group has no English name and falls back to "Chinese only".
const X_GROUP_LABELS: Record<string, string> = {
  "美股 / 金融": "Markets",
  "AI / 科技": "AI & Tech",
  "政治 / 重大事件": "Politics & World",
};

export const xGroupLabel = (g: XGroup): string | undefined => g.title_en ?? X_GROUP_LABELS[g.title];
