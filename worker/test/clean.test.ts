import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedOrigin, parseJson, readPicks, readQuery, readResults, readUnderstood } from "../src/clean.ts";

test("query: trimmed, max 300 characters, lang defaults to en", () => {
  assert.deepEqual(readQuery({ query: "  交易  ", lang: "zh" }), { query: "交易", lang: "zh" });
  assert.deepEqual(readQuery({ query: "ocr", lang: "fr" }), { query: "ocr", lang: "en" });
  assert.equal(readQuery({ query: "x".repeat(301) }), null);
  assert.equal(readQuery({ query: "   " }), null);
  assert.equal(readQuery("ocr"), null);
});

test("model output: JSON found inside thinking, fences and chatter", () => {
  assert.deepEqual(parseJson('<think>hmm</think>Sure!\n```json\n{"a":1}\n```'), { a: 1 });
  assert.equal(parseJson("no json here"), null);
  assert.equal(parseJson("{broken"), null);
});

test("understood: invented qualifiers removed, one topic kept, limits applied", () => {
  const u = readUnderstood({
    github: ["3d generation topic:text-to-3d topic:mesh", "user:evil repo:x image to 3d", "IMAGE TO 3D", "a", "b", "c", "d"],
    hf: ["text-to-3d", "trellis model extra", "tts"],
    kind: "nonsense",
  });
  assert.deepEqual(u, {
    github: ["3d generation topic:text-to-3d", "image to 3d", "a", "b", "c"],
    hf: ["text-to-3d", "trellis model", "tts"],
    kind: "tool",
  });
  assert.equal(readUnderstood({ github: [], hf: [] }), null);
  assert.equal(readUnderstood("x"), null);
});

test("results: only https GitHub / Hugging Face links, at most 15", () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ url: `https://github.com/a/${i}`, name: `a/${i}`, desc: "", meta: "", source: "github" }));
  assert.equal(readResults({ results: many })?.length, 15);
  assert.equal(readResults({ results: [{ url: "javascript:alert(1)" }, { url: "https://evil.example/x" }] }), null);
});

test("picks: a url that was not in the input is dropped, repeats too", () => {
  const input = [
    { url: "https://github.com/a/b", name: "a/b", desc: "", meta: "", source: "github" },
    { url: "https://huggingface.co/c/d", name: "c/d", desc: "", meta: "", source: "hf" },
  ];
  const picks = readPicks(
    {
      picks: [
        { url: "https://github.com/a/b", reason: "fits" },
        { url: "https://github.com/made/up", reason: "invented" },
        { url: "https://github.com/a/b", reason: "again" },
        { url: "https://huggingface.co/c/d", reason: "also fits" },
        "junk",
      ],
    },
    input,
  );
  assert.deepEqual(picks, [
    { url: "https://github.com/a/b", reason: "fits" },
    { url: "https://huggingface.co/c/d", reason: "also fits" },
  ]);
  assert.deepEqual(readPicks({ nope: 1 }, input), []);
});

test("origins: the configured site and localhost only", () => {
  assert.equal(allowedOrigin("http://localhost:3000", ""), "http://localhost:3000");
  assert.equal(allowedOrigin("https://knowsnow.example", "https://knowsnow.example"), "https://knowsnow.example");
  assert.equal(allowedOrigin("https://evil.example", "https://knowsnow.example"), null);
  assert.equal(allowedOrigin("http://localhost.evil.example", ""), null);
  assert.equal(allowedOrigin(null, ""), null);
});
