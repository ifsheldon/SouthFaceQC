// Maths at build time: every formula is rendered to HTML with KaTeX on the server, so the page ships no TeX.
// Inline formulas get TeX-like break points from content/guide/breaks.json, which `bun run guide:breaks`
// measures in Chromium (see scripts/measure-breaks.ts for the rules).
import fs from "node:fs";
import path from "node:path";
import katex from "katex";

export const CONTENT = path.join(process.cwd(), "content", "guide");
export const MACROS: Record<string, string> = JSON.parse(fs.readFileSync(path.join(CONTENT, "macros.json"), "utf8"));

/** A formula waiting to be rendered: the text holds i where formula i goes. */
export interface MathItem {
  tex: string;
  display: boolean;
}

export const OPEN = "";
export const CLOSE = "";
export const PH_RE = /(\d+)/g;

export class MathStore {
  items: MathItem[] = [];
  ph(tex: string, display: boolean): string {
    this.items.push({ tex: tex.trim(), display });
    return `${OPEN}${this.items.length - 1}${CLOSE}`;
  }
}

const rendered = new Map<string, string>();
export function renderTex(tex: string, display: boolean): string {
  const key = (display ? "D" : "I") + tex;
  let h = rendered.get(key);
  if (h === undefined) {
    try {
      h = katex.renderToString(tex, {
        displayMode: display,
        throwOnError: true,
        macros: { ...MACROS },
        strict: "error",
      });
    } catch (e) {
      throw new Error(`KaTeX failed on ${JSON.stringify(tex)}: ${(e as Error).message}`);
    }
    rendered.set(key, h);
  }
  return h;
}

// ---------- line breaks inside inline maths ----------
export interface Break {
  /** width in em */
  w: number;
  /** sizes of the groups of .katex-base chunks kept on one line; null keeps KaTeX's own break points */
  g: number[] | null;
}
export const BREAKS_FILE = path.join(CONTENT, "breaks.json");
let breaks: Record<string, Break> | null = null;
const missing = new Set<string>();
export function breakOf(tex: string): Break | undefined {
  if (!breaks) breaks = fs.existsSync(BREAKS_FILE) ? JSON.parse(fs.readFileSync(BREAKS_FILE, "utf8")) : {};
  const b = breaks?.[tex];
  if (!b) missing.add(tex);
  return b;
}
/** Inline formulas that have no measured break points yet: run `bun run guide:breaks`. */
export const unmeasured = () => [...missing];

const TAG = /<(\/?)([a-zA-Z][\w:-]*)\b[^>]*?(\/?)>/g;
/** Wrap runs of .katex-base chunks in <span class="knb"> so the browser cannot break inside a run.
 * groups=null keeps every chunk separate. first/last also wrap a lone first/last chunk: Chrome takes
 * the break rule before or after an inline-block from its parent, so touching punctuation needs this. */
export function regroup(h: string, groups: number[] | null, first = false, last = false): string {
  const openEnd = h.indexOf(">", h.indexOf('<span class="katex-html"')) + 1;
  let depth = 0;
  let kidStart = -1;
  const kids: [number, number][] = [];
  TAG.lastIndex = openEnd;
  for (let m = TAG.exec(h); m; m = TAG.exec(h)) {
    const closing = m[1];
    const selfclose = m[3];
    if (closing) {
      if (depth === 0) break;
      depth--;
      if (depth === 0) kids.push([kidStart, m.index + m[0].length]);
    } else if (!selfclose) {
      if (depth === 0) kidStart = m.index;
      depth++;
    }
  }
  const gs = groups ?? kids.map(() => 1);
  const total = gs.reduce((a, b) => a + b, 0);
  if (kids.length !== total) throw new Error(`regroup: ${kids.length} chunks, groups ${gs}`);
  for (const [a] of kids)
    if (!h.startsWith('<span class="katex-base"', a)) throw new Error("regroup: unexpected chunk");
  const out = [h.slice(0, kids[0][0])];
  let k = 0;
  gs.forEach((g, gi) => {
    const seg = h.slice(kids[k][0], kids[k + g - 1][1]);
    const wrap = g > 1 || (first && gi === 0) || (last && gi === gs.length - 1);
    out.push(wrap ? `<span class="knb">${seg}</span>` : seg);
    k += g;
  });
  out.push(h.slice(kids[kids.length - 1][1]));
  return out.join("");
}

/** The final HTML of formula i, with its break groups. */
export function renderItem(it: MathItem): string {
  const h = renderTex(it.tex, it.display);
  if (it.display) return h;
  const b = breakOf(it.tex);
  return b?.g ? regroup(h, b.g) : h;
}

// Browsers may break a line right after an inline-block (even before U+2060), so a formula and the
// punctuation touching it ("(", "),", "'s", "-type") go in one nowrap span. For a long formula,
// .nobr.long .katex-html turns wrapping back on inside it, at the break points the measurement chose.
const PRE = '([(\\[‘“"（]*)';
const POST = "((?:['’]s\\b|s\\b|-[A-Za-z]+|[,.;:!?)\\]’”\"'，。；：！？）、])*)";
const NOBR_MAX = 12; // em; wider formulas keep their inner break points
const UNMATH = new RegExp(`${PRE}(\\d+)${POST}`, "g");
export function unmath(h: string, store: MathStore): string {
  return h.replace(UNMATH, (_m, pre: string, idx: string, post: string) => {
    const it = store.items[+idx];
    if (!(pre || post) || it.display) return renderItem(it);
    const b = breakOf(it.tex);
    // a formula never measured counts as short: one unbreakable line, as most inline formulas are
    if (!b || b.w <= NOBR_MAX) return `<span class="nobr">${pre}${renderItem(it)}${post}</span>`;
    const f = regroup(renderTex(it.tex, false), b.g, !!pre, !!post);
    return `<span class="nobr long">${pre}${f}${post}</span>`;
  });
}
