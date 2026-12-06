# South Face of Quantum Error Correction

An introduction to quantum error correction, up to CSS codes and the code families built from them, for readers who
know linear algebra and basic quantum computing but no physics or classical coding theory. English at `/`, Chinese at
`/zh`.

Built with Next.js (App Router, static output), React, Tailwind CSS and KaTeX, run with [Bun](https://bun.sh).

```bash
bun install
bun run dev        # http://localhost:3000
bun run build      # static pages for / and /zh
bun run start      # serve the build
bun run lint       # Biome
```

## Where things are

| Path | What it holds |
| --- | --- |
| `content/guide/en/doc.md`, `content/guide/zh/doc.md` | The text of the guide, Markdown with TeX maths (`$…$`, `$$…$$`) |
| `content/guide/{en,zh}/figs/*.html` | The figures' markup, including the hero mountain (`hero.html`) |
| `content/guide/{en,zh}/notes/*.html` | The side notes |
| `content/guide/refs.json` | The references, numbered in IEEE style by first citation |
| `content/guide/macros.json` | KaTeX macros (`\ket`, `\xor`, …) |
| `content/guide/breaks.json` | Where long inline formulas may wrap (generated, see below) |
| `lib/guide/build.ts` | Turns the content into the page's HTML at build time: maths, headings and contents, references, glossary links, and where each figure and note goes |
| `lib/guide/runtime.ts` | Makes the figures interactive in the browser |
| `app/guide.css` | Styles of the text, figures and notes |
| `components/guide/` | The page chrome: hero, contents list, top bar, theme and language switches |

Every formula is rendered to HTML with KaTeX when the site is built, so the browser loads no maths code for the text.

## Editing the guide

This repository is now where the guide is edited. Change the Markdown, figures or notes under `content/guide`, in both
languages, and check the result with `bun run dev`.

Where a figure or note sits is set in `lib/guide/build.ts` (`AT_BOTH`: the start of the paragraph it follows, in each
language). Figure behaviour and its Chinese strings (`L(en, zh)`) are in `lib/guide/runtime.ts`.

After changing inline maths, measure where formulas may wrap again, then commit `content/guide/breaks.json`:

```bash
bun run guide:breaks
```

The build fails if a formula does not render, if a reference is never cited, or if a heading is missing from the
contents list.

## Checks

The checks drive a real browser with Playwright. On a new machine, install its Chromium once:

```bash
bunx playwright install chromium
```

Then build, serve, and run them against the server:

```bash
bun run build && bun run start -p 3123
SITE=http://localhost:3123 bun run guide:test
```

`guide:test` clicks through every interactive figure in both languages, checks every in-page link, the language and
theme switches (including that a switch keeps the reader's place), the side notes in the right margin from 1400px, and
fails on any console error.

To compare with a single-file build of the guide (the page this site was ported from), point `GUIDE_REF` at it:

```bash
GUIDE_REF=/path/to/index.html SITE=http://localhost:3123 bun run guide:test
GUIDE_REF=/path/to/index.html SITE=http://localhost:3123 bun run guide:compare
```

`guide:test` then checks that both give the same text and pictures at every step, and `guide:compare` compares the
layout and screenshots at several widths, in both languages (`THEMES=light,dark` for both themes). Screenshots and
pixel diffs go to `.compare/`.
