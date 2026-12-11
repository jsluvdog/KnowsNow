// Static export has no server redirects. The legacy /d/ and /w/ pages send the visitor on with a tiny
// inline script (which honours a language chosen earlier with the toggle) and fall back
// to a meta refresh to English when JavaScript is off.

import { LANG_KEY } from "./i18n";

/** Script that goes to /<remembered or en>/<rest>, keeping ?query. */
export const redirectScript = (rest: string) =>
  `(function(){var l="en";try{if(localStorage.getItem("${LANG_KEY}")==="zh")l="zh";}catch(e){}location.replace("/"+l+"/${rest}"+location.search);})();`;

/** Script for "/": go to /zh/ (keeping ?query) only if Chinese was chosen earlier; otherwise stay. */
export const rememberedLangScript = `(function(){try{if(localStorage.getItem("${LANG_KEY}")==="zh")location.replace("/zh/"+location.search);}catch(e){}})();`;
