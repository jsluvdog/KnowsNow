# KnowsNow search helper (Cloudflare Worker)

A small Worker on Cloudflare's free plan that helps the terminal search on the site:

- `POST /understand {query, lang}` turns any question (Chinese, English, mixed, typos, rambling) into 3–5 GitHub searches, 2–3 Hugging Face searches and the kind of thing wanted.
- `POST /rank {query, lang, results}` picks the best 5–8 of up to 15 results the browser found, each with a one-line reason. Any result the model returns that was not in the input is dropped.

The visitor's browser still calls GitHub and Hugging Face itself, so every visitor uses their own rate limits. The Worker never logs or stores query text. It keeps only daily counters, keyed by a one-way hash of the visitor's IP address and the date.

If the Worker is not configured, unreachable, over its limits or out of free AI, the site falls back to the keyword search and says so in one line.

## Settings (`wrangler.jsonc`, `vars`)

| Name | Default | What it does |
|---|---|---|
| `ALLOWED_ORIGINS` | empty | The live site's address(es), comma separated. Localhost always works. |
| `MODEL` | `@cf/openai/gpt-oss-20b` | The Workers AI model for both steps. |
| `RANK_MODEL` | empty | A different model for `/rank`, if set. |
| `FALLBACK_MODEL` | `@cf/qwen/qwen3-30b-a3b-fp8` | Used when the main model errors or returns no usable answer. |
| `UNDERSTAND_EFFORT` | `low` | How much gpt-oss thinks on `/understand` (faster, similar searches). |
| `DAILY_PER_IP` | `40` | AI calls per visitor per day (a search is 2 calls, so about 20 searches). |
| `DAILY_GLOBAL` | `220` | AI calls per day for the whole site (about 110 searches). |

Workers AI gives 10,000 free neurons a day (reset 00:00 UTC). One search costs roughly 60–90 neurons with the default models, so `DAILY_GLOBAL = 220` stays inside the free amount.

## Set up Cloudflare (you do this; nothing secret goes in the repo or in chat)

1. Create a free account at <https://dash.cloudflare.com/sign-up> and confirm your email. No card is needed for the Workers Free plan.
2. In the dashboard, open **Workers & Pages** once, so the account has a workers.dev subdomain. Pick any subdomain name when asked.
3. In a terminal, install the Worker's tools:
   ```
   cd worker
   npm install
   ```
4. Log in. This opens the browser; approve access there. Wrangler stores the login on your computer, not in the repo:
   ```
   npx wrangler login
   ```
5. Check it worked:
   ```
   npx wrangler whoami
   ```

That is all for local testing. `npx wrangler dev` then runs the Worker on your computer at <http://localhost:8787>. Its AI calls go to Cloudflare and use your free daily neurons; nothing is deployed.

To make the local site use it, create `.env.local` in the project root (it is git-ignored) with:

```
NEXT_PUBLIC_AI_ENDPOINT=http://localhost:8787
```

Then restart `npm run dev`.

## Deploy (later, only after review)

1. Put the live site's address in `ALLOWED_ORIGINS` in `wrangler.jsonc`.
2. Run `npx wrangler deploy` inside `worker/`. It prints the Worker's address, e.g. `https://knowsnow-search.<your-subdomain>.workers.dev`.
3. Build the site with that address: set `NEXT_PUBLIC_AI_ENDPOINT=https://knowsnow-search.<your-subdomain>.workers.dev` in the hosting provider's build settings, not in the repo.

## Tests

```
npm test
```

These check the input limits, the cleaning of the model's searches, the dropping of invented URLs and the CORS rules, without calling Cloudflare.

## A second AI provider (planned, not added)

If Workers AI runs out often, Groq's free plan is the best fit for a fallback. It is fast, needs no card and has an OpenAI-style API. Its limits apply per organisation and are shown in the Groq console. To add it later, create a key in the Groq console and store it yourself with:

```
npx wrangler secret put GROQ_API_KEY
```

The key is never put in this repo or pasted in chat.
