// Decides where inline formulas may break across lines, and writes content/guide/breaks.json.
// Run it after changing maths in the guide: `bun run guide:breaks`.
//
// For each inline formula it records {w: width in em, g: [groupSize, ...]}; g is null where KaTeX's own
// break points stay, and chunks in one group are kept on one line. KaTeX allows a break after every
// outer-level relation or binary operator. That splits short formulas such as "m_2 \times n_2" and breaks
// inside parentheses. The rules here follow TeX's preferences instead:
//   - a formula up to SHORT em wide never breaks;
//   - a longer one breaks only after a relation outside parentheses, such as "=";
//   - a piece still wider than MAXSEG em may also break after a binary operator outside
//     parentheses, and only as a last resort inside parentheses;
//   - no break leaves fewer than EDGE em on either side.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { inlineFormulas } from "../lib/guide/build";
import { BREAKS_FILE, renderTex } from "../lib/guide/math";

const SHORT = 10;
const MAXSEG = 15;
const EDGE = 2.5;
const KATEX_CSS = path.join(process.cwd(), "node_modules", "katex", "dist", "katex.min.css");

interface Chunk {
  w: number;
  depth: number;
  last: "rel" | "bin" | "ord";
}

const texs = inlineFormulas();
const page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="file://${KATEX_CSS}">
<style>body{font:16.5px sans-serif;width:100000px}.katex{font-size:1.1em}</style>
<body>${texs.map((t, i) => `<p id="f${i}">${renderTex(t, false)}</p>`).join("\n")}</body>`;
const file = path.join(process.cwd(), ".measure.html");
fs.writeFileSync(file, page);
const browser = await chromium.launch();
const p = await browser.newPage();
await p.goto(`file://${file}`);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(300);
const chunks: Record<string, Chunk[]> = (await p.evaluate(() => {
  const out: Record<string, { w: number; depth: number; last: string }[]> = {};
  for (const par of document.querySelectorAll("p[id^=f]")) {
    const k = par.querySelector(".katex") as HTMLElement;
    const em = Number.parseFloat(getComputedStyle(k).fontSize);
    const bases = [...k.querySelectorAll(":scope > .katex-html > .katex-base")];
    let depth = 0;
    out[par.id.slice(1)] = bases.map((base) => {
      let last = "";
      for (const c of base.children) {
        if (c.classList.contains("katex-strut")) continue;
        if (c.classList.contains("mopen")) depth++;
        if (c.classList.contains("mclose")) depth--;
        if (!c.classList.contains("mspace"))
          last = c.classList.contains("mrel") ? "rel" : c.classList.contains("mbin") ? "bin" : "ord";
      }
      return { w: base.getBoundingClientRect().width / em, depth, last };
    });
  }
  return out;
})) as Record<string, Chunk[]>;
await browser.close();
fs.unlinkSync(file);

const result: Record<string, { w: number; g: number[] | null }> = {};
for (const [id, cs] of Object.entries(chunks)) {
  const tex = texs[+id];
  const n = cs.length;
  const total = cs.reduce((a, c) => a + c.w, 0);
  result[tex] = { w: +total.toFixed(2), g: null };
  if (n < 2) continue;
  const allow: boolean[] = new Array(n - 1).fill(false); // allow[j]: a break may follow chunk j
  if (total > SHORT) {
    const before: number[] = [];
    let acc = 0;
    for (const c of cs) {
      acc += c.w;
      before.push(acc);
    }
    const okEdge = (j: number) => before[j] >= EDGE && total - before[j] >= EDGE;
    const widest = () => {
      // widest piece between allowed breaks
      let best = 0;
      let start = 0;
      for (let j = 0; j < n; j++)
        if (j === n - 1 || allow[j]) {
          best = Math.max(best, before[j] - (start ? before[start - 1] : 0));
          start = j + 1;
        }
      return best;
    };
    const open = (pred: (c: Chunk) => boolean) => {
      // open breaks of this kind only inside pieces that are still too wide
      let start = 0;
      const add: number[] = [];
      for (let j = 0; j < n; j++)
        if (j === n - 1 || allow[j]) {
          const wpiece = before[j] - (start ? before[start - 1] : 0);
          if (wpiece > MAXSEG) for (let t = start; t < j; t++) if (pred(cs[t]) && okEdge(t)) add.push(t);
          start = j + 1;
        }
      for (const t of add) allow[t] = true;
    };
    cs.forEach((c, j) => {
      if (j < n - 1 && c.last === "rel" && c.depth === 0 && okEdge(j)) allow[j] = true;
    });
    // a long formula with no relation at all is treated as one over-wide piece
    if (widest() > MAXSEG) open((c) => c.last === "bin" && c.depth === 0);
    if (widest() > MAXSEG) open((c) => c.last === "bin" || c.last === "rel");
  }
  if (allow.every((a) => a)) continue; // KaTeX's default already
  const groups: number[] = [];
  let size = 0;
  for (let j = 0; j < n; j++) {
    size++;
    if (j === n - 1 || allow[j]) {
      groups.push(size);
      size = 0;
    }
  }
  result[tex].g = groups;
}
const sorted = Object.fromEntries(
  Object.keys(result)
    .sort()
    .map((k) => [k, result[k]]),
);
fs.writeFileSync(BREAKS_FILE, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(
  `measured ${texs.length} inline formulas, ${Object.values(result).filter((r) => r.g).length} with break groups`,
);
