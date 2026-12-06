// Compares the Next.js site with a reference build of the guide (the single-file page it was ported from):
// positions and sizes of headings, figures, notes, equations and tables, and screenshots at several widths.
//
//   bun run build && bun run start -p 3123 &
//   GUIDE_REF=/path/to/reference/index.html SITE=http://localhost:3123 bun run guide:compare
//
// Writes screenshots and pixel diffs to OUT (default .compare/).
import fs from "node:fs";
import path from "node:path";
import pixelmatch from "pixelmatch";
import { type Browser, chromium, type Page } from "playwright";
import { PNG } from "pngjs";

const REF = process.env.GUIDE_REF;
const SITE = process.env.SITE ?? "http://localhost:3123";
const OUT = process.env.OUT ?? path.join(process.cwd(), ".compare");
const WIDTHS = (process.env.WIDTHS ?? "375,800,1280,1500,1920,2576").split(",").map(Number);
const LANGS = (process.env.LANGS ?? "en,zh").split(",") as ("en" | "zh")[];
const THEMES = (process.env.THEMES ?? "light").split(",") as ("light" | "dark")[];
if (!REF) throw new Error("set GUIDE_REF to the reference index.html");
fs.mkdirSync(OUT, { recursive: true });

const SEL = [
  ".hero h1",
  ".hero-mtn svg",
  ".doc h2",
  ".doc h3",
  ".doc figure.viz",
  ".doc aside.note",
  ".doc .eq",
  ".doc .tbl",
  ".doc .refs",
  "nav.side",
  "nav.toc",
  "footer",
];

async function open(b: Browser, url: string, lang: string, theme: string, width: number) {
  const page = await b.newPage({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: theme as "light",
  });
  await page.addInitScript(
    ([l, t]) => {
      try {
        localStorage.setItem("css-page-lang", l);
        localStorage.setItem("css-page-theme", t);
      } catch {}
    },
    [lang, theme],
  );
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  return page;
}

const rects = (p: Page) =>
  p.evaluate((sel) => {
    const out: Record<string, number[][]> = {};
    for (const s of sel)
      out[s] = [...document.querySelectorAll(s)].map((e) => {
        const r = e.getBoundingClientRect();
        return [r.x, r.y + scrollY, r.width, r.height].map(Math.round);
      });
    return out;
  }, SEL);

async function shot(p: Page, y: number, file: string) {
  await p.evaluate((yy) => scrollTo({ top: yy, behavior: "instant" }), y);
  await p.waitForTimeout(150);
  await p.screenshot({ path: file });
}

function diff(a: string, b: string, out: string) {
  const A = PNG.sync.read(fs.readFileSync(a));
  const B = PNG.sync.read(fs.readFileSync(b));
  if (A.width !== B.width || A.height !== B.height) return 1;
  const D = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, B.data, D.data, A.width, A.height, { threshold: 0.1 });
  fs.writeFileSync(out, PNG.sync.write(D));
  return n / (A.width * A.height);
}

const b = await chromium.launch();
let worst = 0;
for (const lang of LANGS)
  for (const theme of THEMES)
    for (const w of WIDTHS) {
      const ref = await open(b, `file://${REF}`, lang, theme, w);
      const me = await open(b, `${SITE}${lang === "zh" ? "/zh" : "/"}`, lang, theme, w);
      const [ra, rb] = [await rects(ref), await rects(me)];
      let maxd = 0;
      let where = "";
      for (const s of SEL) {
        if (ra[s].length !== rb[s].length) {
          console.log(`  ${lang} ${w}: ${s} count ${ra[s].length} vs ${rb[s].length}`);
          continue;
        }
        ra[s].forEach((r, i) => {
          const d = Math.max(...r.map((v, k) => Math.abs(v - rb[s][i][k])));
          if (d > maxd) {
            maxd = d;
            where = `${s}[${i}] ${JSON.stringify(r)} vs ${JSON.stringify(rb[s][i])}`;
          }
        });
      }
      const H = await ref.evaluate(() => document.documentElement.scrollHeight);
      const H2 = await me.evaluate(() => document.documentElement.scrollHeight);
      // screenshots: the top, and a few places down the page
      const ys = [0, ...[0.12, 0.3, 0.5, 0.75].map((f) => Math.round(H * f))];
      const pix: string[] = [];
      for (const y of ys) {
        const base = `${lang}-${theme}-${w}-${y}`;
        const fa = path.join(OUT, `${base}-ref.png`);
        const fb = path.join(OUT, `${base}-site.png`);
        await shot(ref, y, fa);
        await shot(me, y, fb);
        const r = diff(fa, fb, path.join(OUT, `${base}-diff.png`));
        worst = Math.max(worst, r);
        pix.push(`${(r * 100).toFixed(2)}%`);
      }
      console.log(
        `${lang} ${theme} ${w}px: page height ${H} vs ${H2}; largest layout shift ${maxd}px${maxd ? ` (${where})` : ""}; pixels differing ${pix.join(" ")}`,
      );
      await ref.close();
      await me.close();
    }
await b.close();
console.log(`worst screenshot difference ${(worst * 100).toFixed(2)}%`);
