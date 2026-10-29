# Data format

The site reads its content from a `data/` folder at build time. The folder is not part of
this repository: it holds summaries of third-party posts and projects. Supply your own files
in the shapes below.

```
data/
  2026-10-27.json        one day, Chinese fields
  2026-10-27.en.json     optional English fields for that day
  week/
    2026-W44.json        one week, Chinese fields
    2026-W44.en.json     optional English fields for that week
```

Day files are named `YYYY-MM-DD` (New York date). Week files use the ISO week id
(`YYYY-Www`); a week runs Monday to Sunday.

## Day file

Every source is optional. A missing or malformed source is shown as "unavailable".

```jsonc
{
  "gh": {
    "headline": "",
    "items": [
      { "n": "", "name": "", "tagline": "", "desc": "", "tags": [],
        "url": "", "stars": "", "lang": "", "owner": "", "repo": "" }
    ]
  },
  "hf": {
    "headline": "",
    "items": [
      { "n": "", "name": "", "tagline": "", "desc": "", "tags": [],
        "url": "", "meta": [], "metaline": "" }
    ]
  },
  "x": {
    "headline": "",
    "footer": "",
    "hot": [ { "n": "", "text": "", "url": "" } ],
    "groups": [
      { "title": "",
        "items": [ { "n": "", "time": "", "ago": "", "title": "", "note": "", "url": "" } ] }
    ]
  }
}
```

X posts are linked as `https://x.com/i/status/<id>`; account handles are never shown.

## English file

Same sources, holding only the English fields, each with an `_en` suffix. Items are matched
to the Chinese file by `url`.

```jsonc
{
  "gh": { "headline_en": "", "items": [ { "url": "", "tagline_en": "", "desc_en": "", "tags_en": [] } ] },
  "hf": { "headline_en": "", "items": [ { "url": "", "tagline_en": "", "desc_en": "", "tags_en": [] } ] },
  "x": {
    "headline_en": "", "footer_en": "",
    "hot": [ { "url": "", "text_en": "" } ],
    "items": [ { "url": "", "title_en": "", "note_en": "" } ],
    "groups": [ { "title": "", "title_en": "" } ]
  }
}
```

On the English pages a missing `_en` field falls back to the Chinese text with a small
"Chinese only" tag. The Chinese pages always use the Chinese fields.

## Week file

The day shape plus:

```jsonc
{ "week": "2026-W44", "from": "2026-10-26", "to": "2026-11-01" }
```

- Items and X hot bullets may carry an optional `day` (`YYYY-MM-DD`): the day it was first
  pushed, used to link back to that day's page.
- `ago` is absent from week items.

The TypeScript types are in [`lib/data.ts`](../lib/data.ts).
