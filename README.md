# KnowsNow

A read-only daily and weekly radar for **X, GitHub and Hugging Face**, in English and Chinese.
Each day's highlights are summarised and published as a small cinematic site: a 3D TV-headed
character follows your cursor, glass bubbles pick a source, and the camera moves into the
screen to show the content.

**Live site: https://www.knowsnow.workers.dev**

![KnowsNow, English](docs/screenshots/hero-en.png)
![KnowsNow, Chinese](docs/screenshots/hero-zh.png)

## Features

- 3D character with cursor and touch gaze, a greeting typed in a terminal style, and a camera
  move into the screen
- Source bubbles (all platforms, X, GitHub, Hugging Face); the open source lives in the URL
  (`?src=`), so deep links and the back button work
- Daily and weekly editions, one static page per day and per week
- English (`/en`) and Chinese (`/zh`), one language per page
- Terminal-style search over the archive, with live GitHub and Hugging Face results; an optional
  AI helper improves queries and ranking, and a keyword search takes over if it is unavailable
- Content is real HTML, so it works with JavaScript off; the 3D layer is progressive
  enhancement. Reduced-motion and no-WebGL fallbacks are included
- No server, database, analytics or cookies

## Tech stack

Next.js (App Router, static export), React, TypeScript, Tailwind CSS, three.js with
react-three-fiber and drei, motion, MiniSearch, and a Cloudflare Worker for the optional AI
search helper. The site is served as Cloudflare Workers static assets.

## Architecture in short

- `app/`: static routes for days and weeks in both languages, plus the search index route
- `components/`: UI, and `components/scene/` for the 3D character, which is built from code
- `lib/`: data loading, i18n, and the search pipeline (`lib/search/`)
- `worker/`: the small Cloudflare Worker behind the AI search helper (see `worker/README.md`)
- `wrangler.site.jsonc`: deploy config for the static site

## How data reaches the site

The site is a pure function of its data files. A private scheduled pipeline, which is not part
of this repository, collects and summarises the day's items, copies the data files in,
rebuilds the site and deploys it. This repository only reads the files at build time.

## Run locally

The `data/` folder is not included: it holds summaries of third-party posts. Supply your own
files in the shape described in [docs/data-format.md](docs/data-format.md), then:

```bash
npm install
npm run dev
```

`npm run build` writes the static export to `out/`. The optional search helper is described
in `worker/README.md`.

## Licence and credits

The code is released under the [MIT licence](LICENSE).

Third-party assets keep their own licences; see [CREDITS.md](CREDITS.md): the pixel font
(SIL OFL, licence text included), Google Fonts (OFL), the Moon Lab HDRI from Poly Haven (CC0)
and the pixel heart icon (CC BY 4.0). The character is built from code; no third-party 3D
model is bundled in this repository. The content of the data files comes from third-party
posts and projects and is not covered by this licence.
