import { LANG_KEY, type Lang } from "./i18n";

// Go to the same page in another language, keeping ?src= and remembering the choice.
// Used by the header toggle and the terminal's /lang command; the browser language is never read.
export function switchLang(to: Lang) {
  try {
    localStorage.setItem(LANG_KEY, to);
  } catch {}
  const path = window.location.pathname.replace(/^\/(en|zh)(?=\/|$)/, `/${to}`);
  if (path !== window.location.pathname) window.location.href = path + window.location.search;
}
