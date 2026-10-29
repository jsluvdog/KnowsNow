import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Inter_Tight, JetBrains_Mono, Noto_Sans_SC, VT323 } from "next/font/google";
import localFont from "next/font/local";
import "../globals.css";
import { INTRO_HEAD_SCRIPT } from "@/lib/intro-head";
import { DICT, HTML_LANG, LANGS, isLang } from "@/lib/i18n";
import { I18nProvider } from "@/components/I18nProvider";

const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });
// CRT terminal face for the greeting next to the character.
const terminal = VT323({ weight: "400", subsets: ["latin"], variable: "--font-vt323" });
// CJK fonts are split by unicode-range at runtime; no preload subset exists.
const notoSC = Noto_Sans_SC({ weight: ["400", "500"], preload: false, variable: "--font-noto-sc" });
// Chinese pages only (see globals.css): one light cut so CJK body text sits at the same
// visual weight as Inter Tight; the browser uses it for every requested weight.
const notoSCZh = Noto_Sans_SC({ weight: "300", preload: false, variable: "--font-noto-sc-zh" });
// Chinese pages only: Fusion Pixel Font (Ark Pixel with its gaps filled; OFL-1.1), subset
// to the characters the site uses, for CJK glyphs in pixel/terminal text.
// See scripts/subset-pixel-font.py.
const pixelZh = localFont({
  src: "../fonts/fusion-pixel-12px-zh_hans-subset.woff2",
  variable: "--font-pixel-zh",
  preload: false,
  display: "swap",
  declarations: [{ prop: "size-adjust", value: "84%" }],
});
// The same face at its native scale, for the 12px mono meta lines (12px is its pixel grid).
const pixelZhMono = localFont({
  src: "../fonts/fusion-pixel-12px-zh_hans-subset.woff2",
  variable: "--font-pixel-zh-mono",
  preload: false,
  display: "swap",
});

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

type Props = { children: React.ReactNode; params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: "KnowsNow",
    description: DICT[lang].meta.description,
  };
}

export default async function LangLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const fonts = [interTight, jetbrains, notoSC, terminal, notoSCZh, pixelZh, pixelZhMono].map((f) => f.variable).join(" ");
  return (
    // The head script may add intro classes to <html> before React hydrates.
    <html lang={HTML_LANG[lang]} className={fonts} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_HEAD_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <I18nProvider lang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
