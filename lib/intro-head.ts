// The part of the opening sequence that runs before React: kept free of client-only
// imports so the root layout (a server component) can inline it. See lib/intro.ts.

export const SEEN_KEY = "kn-intro";

/** Inline script for <head>: decides before first paint whether the intro plays. If the
    page script never takes over (marks html[data-intro-live]), it reveals the bubbles after 4s. */
export const INTRO_HEAD_SCRIPT = `(function(){try{var d=document.documentElement;if(location.search.indexOf("src=")>-1||sessionStorage.getItem("${SEEN_KEY}"))return;if(matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("intro-fade");return;}d.classList.add("intro");setTimeout(function(){if(!d.dataset.introLive)d.classList.add("intro-bubbles","intro-done");},4000);}catch(e){}})();`;
