// Builds one language of the guide from content/guide: the teaching doc in Markdown with TeX maths,
// the figure and side-note HTML, and the references. Runs on the server at build time.
// Each section below follows the matching section of the original build script (build.py), so the
// rules Feng agreed on stay where they were: figure and note placement, glossary links, IEEE references,
// part icons, the map of steps, stacked-table labels, step links and line breaks in maths.
import fs from "node:fs";
import path from "node:path";
import { decodeHTML, escapeAttribute } from "entities";
import { type Lang, type PartId, T } from "./i18n";
import { FLAG, TENT } from "./icons";
import { mdToHtml } from "./markdown";
import { CONTENT, MathStore, PH_RE, unmath, unmeasured } from "./math";

export interface TocItem {
  id: string;
  /** pt: a part or a top-level section; st: a step; sub: a sub-heading of "Before you start" */
  kind: "pt" | "st" | "sub";
  n?: number;
  label: string;
}
export interface Guide {
  lang: Lang;
  title: string;
  /** hero pieces: the h1's inner HTML, the lead paragraph, and the mountain figure's inner HTML */
  h1: string;
  lead: string;
  heroFigure: string;
  body: string;
  toc: TocItem[];
  /** characters outside the Latin fonts, served from Noto Sans / Noto Sans Math */
  need: string;
}

const read = (...p: string[]) => fs.readFileSync(path.join(CONTENT, ...p), "utf8");
const assert: (c: unknown, msg: string) => asserts c = (c, msg) => {
  if (!c) throw new Error(`guide build (${msg})`);
};
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const count = (s: string, sub: string) => s.split(sub).length - 1;
/** like Python's re.subn */
function subn(s: string, re: RegExp, by: string | ((...a: string[]) => string)): [string, number] {
  let n = 0;
  const out = s.replace(re, (...a) => {
    n++;
    return typeof by === "string" ? by : by(...(a as string[]));
  });
  return [out, n];
}

export function buildGuide(lang: Lang): Guide {
  const ZH = lang === "zh";
  const t = T[lang];
  const M = new MathStore();
  const md = read(lang, "doc.md");

  // Title, byline and lead go to the hero; the body starts at "Introduction".
  const cut = md.indexOf(ZH ? "## 引言" : "## Introduction");
  assert(cut > 0, "introduction heading");
  const paras = md
    .slice(0, cut)
    .split("\n\n")
    .map((p) => p.trim())
    .filter(Boolean);
  const lead = paras[paras.length - 1];
  let body = mdToHtml(md.slice(cut), M);
  if (ZH) body = body.replace(/([。：？！])<\/strong>\s+/g, "$1</strong>"); // no space after a full-width stop that closes a bold label

  // ---------- maths ----------
  /** $$..$$ and $..$ in hand-written HTML (figures, pointers) become placeholders too */
  const mathify = (h: string) =>
    h
      .replace(/\$\$([\s\S]+?)\$\$/g, (_m, x: string) => M.ph(decodeHTML(x), true))
      .replace(/\$([^$\n]+?)\$/g, (_m, x: string) => M.ph(decodeHTML(x), false));
  // a paragraph that is only a display formula becomes an equation block
  body = body.replace(/<p>\s*(\d+)\s*<\/p>/g, (m0, i: string) => {
    const it = M.items[+i];
    if (!it.display) return m0;
    const big = it.tex.startsWith("H_X\\, H_Z^") ? " big" : "";
    return `<div class="eq${big}">${i}</div>`;
  });

  // ---------- heading ids ----------
  const ZH_IDS: Record<string, string> = {
    引言: "intro",
    出发之前: "start",
    预备知识: "assumed-knowledge",
    约定: "conventions",
    步骤一览: "the-map-of-steps",
    术语表: "glossary",
    参考文献: "references",
  };
  body = body.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/g, (_m, tag: string, _a, text: string) => {
    const tt = text.replace(/<[^>]+>/g, "");
    let id: string;
    if (ZH) {
      // Chinese headings get the English ids, so links and the language switch keep their place
      const pm = tt.match(/第([一二三四])部分/);
      const sm = tt.match(/第 (\d+) 步/);
      id = pm ? `part-${"一二三四".indexOf(pm[1]) + 1}` : sm ? `step-${sm[1]}` : ZH_IDS[tt];
      assert(id, `heading id for ${tt}`);
    } else if (tt.startsWith("Before you start")) id = "start";
    else if (tt.startsWith("Introduction")) id = "intro";
    else if (tt.startsWith("Part ")) id = `part-${tt.split(/\s+/)[1].replace(/:$/, "")}`;
    else if (tt.startsWith("Step ")) id = `step-${tt.split(/\s+/)[1].replace(/:$/, "")}`;
    else if (tt.startsWith("Glossary")) id = "glossary";
    else if (tt.startsWith("References")) id = "references";
    else
      id = tt
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return `<${tag} id="${id}">${text}</${tag}>`;
  });
  // mountain theme (Feng, 2026-12-06): an icon left of the part headings; the stage name is only a tooltip
  const EYEBROW: Record<"start" | PartId, string> = {
    start: TENT,
    "part-1": TENT,
    "part-2": TENT,
    "part-3": TENT,
    "part-4": FLAG,
  };
  for (const [id, icon] of Object.entries(EYEBROW) as ["start" | PartId, string][]) {
    const h = `<h2 id="${id}">`;
    assert(count(body, h) === 1, id);
    body = body.replace(h, `${h}<span class="eb" title="${t.stages[id]}">${icon}</span>`);
  }
  // the intro opens the guide without a visible heading (Feng, 2026-12-06): the h2 becomes an anchor for the contents list
  let n: number;
  [body, n] = subn(body, /<h2 id="intro">[\s\S]*?<\/h2>\s*/, '<div id="intro" class="anchor"></div>');
  assert(n === 1, "intro heading");
  // wrap the doc's own tables before anything else adds tables
  body = body.replace(/<table>([\s\S]*?)<\/table>/g, '<div class="tbl"><table class="stack">$1</table></div>');
  assert(!body.includes("<pre"), "unexpected code block");

  // ---------- references: [@key; @key2] become IEEE-style numbers, in order of first citation ----------
  const REFS: Record<string, string> = JSON.parse(read("refs.json"));
  const ORDER: string[] = [];
  body = body.replace(/\s*\[(@[^\]]+)\]/g, (_m, keys: string) => {
    const out = keys.split(";").map((k0) => {
      const k = k0.trim().replace(/^@+/, "");
      assert(k in REFS, `unknown reference ${k}`);
      if (!ORDER.includes(k)) ORDER.push(k);
      const num = ORDER.indexOf(k) + 1;
      const tip = escapeAttribute(decodeHTML(REFS[k].replace(/<[^>]+>/g, "")));
      return `<a class="cite" href="#ref-${num}" title="${tip}">[${num}]</a>`;
    });
    return ` ${out.join(", ")}`;
  });
  const never = Object.keys(REFS).filter((k) => !ORDER.includes(k));
  assert(!never.length, `references never cited: ${never.join(", ")}`);
  // keep a DOI or arXiv id on one line
  const short = (h: string) => h.replace(/<a href="([^"]+)">([^<]{1,31})<\/a>/g, '<a class="nw" href="$1">$2</a>');
  const REFLIST =
    '<ol class="refs">' +
    ORDER.map(
      (k, i) => `<li id="ref-${i + 1}"><span class="rn">[${i + 1}]</span><span>${short(REFS[k])}</span></li>`,
    ).join("") +
    `</ol><p class="small">${t.checked}</p>`;
  assert(count(body, "<p>REFLIST</p>") === 1, "REFLIST");
  body = body.replace("<p>REFLIST</p>", () => REFLIST);

  // ---------- figures and side notes ----------
  const FIG: Record<string, string> = {};
  for (const k of ["parity", "rep", "disc", "basis", "two", "overlap", "css", "product", "map"])
    FIG[k] = mathify(read(lang, "figs", `${k}.html`));
  const NOTE: Record<string, string> = {};
  for (const f of fs.readdirSync(path.join(CONTENT, lang, "notes")).sort())
    if (f.endsWith(".html")) NOTE[f.slice(0, -5)] = mathify(read(lang, "notes", f));
  /** put html after the paragraph that starts at anchor (or right before the anchor) */
  const after = (anchor: string, html: string, before = false) => {
    assert(typeof html === "string", `nothing to place at ${anchor}`);
    const i = body.indexOf(anchor);
    assert(i >= 0, anchor);
    if (before) {
      body = body.slice(0, i) + html + body.slice(i);
      return;
    }
    const end = body.indexOf("</p>", i) + 4;
    body = body.slice(0, end) + html + body.slice(end);
  };
  // where notes and figures go: the start of the paragraph they follow, in each language
  const AT_BOTH: Record<string, [string, string]> = {
    "rep-note": ["<p><strong>问题：</strong>在不获知 ", "<p><strong>Problem.</strong> Find and undo a bit flip"],
    codewords: ["<p><strong>码字：</strong>", "<p><strong>Codewords.</strong>"],
    phase: ["<p><strong>相位奇偶校验：</strong>", "<p><strong>The phase-parity check.</strong>"],
    gate: ["<p>看看这对答案为 1 的态", "<p>Look at what this does to a state whose answer is 1"],
    goal: ["<p><strong>回到目标：</strong>", "<p><strong>Back to the goal.</strong>"],
    htest: ["<p>现在拿 ", "<p>Now run the kickback circuit"],
    signxor: ["<p>所以比特奇偶校验是 ", "<p>So the bit-parity check is "],
    definite: ["<p><strong>确定的答案：</strong>", "<p><strong>Definite answers.</strong>"],
    onebit: ["<p><strong>一次比特翻转：</strong>", "<p><strong>One bit flip.</strong>"],
    disc: ["<p>这个错误的 ", "<p>The error could have had any of infinitely many values"],
    basis: ["<p>写成矩阵形式，就是 ", "<p>In matrix form, "],
    overlap: ["<p><strong>回到奇偶性：</strong>", "<p><strong>Back to parity.</strong>"],
    css: [
      "<p><strong>哪些是必然的，哪些是选择的</strong></p>",
      "<p><strong>What is forced and what is chosen</strong></p>",
    ],
    product: ["<p><strong>乘积视角解释了", "<p><strong>The product view explains"],
    key: ["<p>关键实例：<mark>两个重复码的乘积", "<p>The key instance: <mark>the product of two repetition codes"],
    revisit: ["<p><strong>重温第 6 步的例子：</strong>", "<p><strong>Step 6’s examples, revisited.</strong>"],
  };
  const AT = Object.fromEntries(Object.entries(AT_BOTH).map(([k, v]) => [k, ZH ? v[0] : v[1]]));
  after(AT["rep-note"], NOTE["rep-classical"] + NOTE["rep-encode"]);
  after(AT.codewords, NOTE["rep-valid"]);
  after(AT.phase, NOTE["phase-two-ways"]);
  after(AT.gate, NOTE["gate-or-question"]);
  after(AT.signxor, NOTE["sign-xor"], true); // Feng, 2026-12-07: the sign/eigenvalue/XOR logic chain
  after(AT.htest, NOTE["hadamard-test"], true); // Feng, 2026-12-07: show the Hadamard test circuit beside its derivation
  after(AT.goal, NOTE["flip-notation"]); // Feng, 2026-12-07: the X^e notation details go beside the text
  after(AT.definite, FIG.parity);
  after(AT.onebit, FIG.rep);
  after(AT.disc, FIG.disc);
  after(AT.basis, FIG.basis);
  after(AT.overlap, FIG.overlap);
  after(AT.css, FIG.css, true);
  after(AT.product, FIG.product, true);
  // Step 7 and Step 15 placeholders
  [body, n] = subn(
    body,
    /<p>FIGTWO<\/p>|<p>(?:&amp;#91;|&#91;|\[)embedded content: parity check[\s\S]*?<\/p>\s*<p>On the left[\s\S]*?<\/p>/,
    () => FIG.two,
  );
  assert(n === 1, "step 7 figure placeholder");
  [body, n] = subn(
    body,
    /<p>FIGMAP<\/p>|<p>(?:&amp;#91;|&#91;|\[)embedded content: code families[\s\S]*?<\/p>\s*<p>Stabilizer codes contain CSS codes\.[\s\S]*?<\/p>/,
    () => FIG.map,
  );
  assert(n === 1, "step 15 figure placeholder");
  // pointer from Step 13's key instance to the product figure
  after(AT.key, `<p class="try">${t.productPointer}</p>`);
  // Step 10 pointer to the overlap figure
  after(
    body.includes(AT.revisit) ? AT.revisit : "<p><strong>Step 6's examples, revisited.</strong>",
    mathify(`<p class="try">${t.overlapPointer}</p>`),
  );

  // ---------- glossary: each term links back to where it is introduced (Feng, 2026-12-06) ----------
  // (start of the term cell, target: '<dfn>…</dfn>' = that definition, else an HTML snippet inside the introducing paragraph)
  const GLOSS: [string, string][] = ZH
    ? [
        ["比特翻转", "<strong>比特翻转</strong>"],
        ["符号翻转", "<strong>符号翻转</strong>"],
        ["两种翻转兼有", "<p>两种翻转都发生，就得到 "],
        ["翻转模式", "<dfn>翻转模式</dfn>"],
        ["错误", "<strong>每个错误都是翻转的组合：</strong>"],
        ["校验", "<dfn>校验</dfn>"],
        ["比特奇偶校验", "<dfn>比特奇偶校验</dfn>"],
        ["相位奇偶校验", "<strong>相位奇偶校验：</strong>"],
        ["暂存量子比特", "<strong>解法是把奇偶性算进一个新的量子比特"],
        ["确定的答案", "<dfn>确定的答案</dfn>"],
        ["校正子", "<dfn>校正子</dfn>"],
        ["码字", "<dfn>码字</dfn>"],
        ["译码器", "<dfn>译码器</dfn>"],
        ["逻辑算符", "<dfn>逻辑算符</dfn>"],
        ["码距", "<dfn>码距</dfn>"],
        ["离散化", "<dfn>错误离散化</dfn>"],
        ["换基", "<strong>思路是换基"],
        ["投影", "<dfn>投影算子</dfn>"],
        ["问题矩阵", "<strong>为一个答案标上符号的门：</strong>"],
        ["提问", "<strong>物理名称：</strong>"],
        ["Hadamard 测试", "<dfn>Hadamard 测试</dfn>"],
        ["反对易", "<dfn>反对易</dfn>"],
        ["对易的校验", "<dfn>对易</dfn>"],
        ["稳定子", "<dfn>稳定子</dfn>"],
        ["校验矩阵", "<dfn>校验矩阵</dfn>"],
        ["CSS 码", "<dfn>CSS 码</dfn>"],
        ["", "<strong>比特：</strong>"],
        ["边界", "<dfn>边界</dfn>"],
      ]
    : [
        ["Bit flip", "<strong>Bit flip</strong>"],
        ["Sign flip", "<strong>Sign flip</strong>"],
        ["Both flips", "<p>Doing both gives"],
        ["Flip pattern", "<dfn>flip pattern</dfn>"],
        ["Error", "<strong>Every error is a combination of flips.</strong>"],
        ["Check", "<dfn>check</dfn>"],
        ["Bit-parity check", "<dfn>bit-parity check</dfn>"],
        ["Phase-parity check", "<strong>The phase-parity check.</strong>"],
        ["Scratch qubit", "<strong>Solution: compute the parity into a fresh qubit"],
        ["Definite answer", "<dfn>definite answer</dfn>"],
        ["Syndrome", "<dfn>syndrome</dfn>"],
        ["Codeword", "<dfn>codeword</dfn>"],
        ["Decoder", "<dfn>decoder</dfn>"],
        ["Logical operator", "<dfn>logical operator</dfn>"],
        ["Distance", "<dfn>distance</dfn>"],
        ["Discretization", "<dfn>discretization of errors</dfn>"],
        ["Basis change", "<strong>Idea: change basis"],
        ["Projection", "<dfn>projector</dfn>"],
        ["Question matrix", "<strong>The gate that signs one answer.</strong>"],
        ["Ask question", "<strong>Physics name.</strong> Physicists call a check"],
        ["Hadamard test", "<dfn>Hadamard test</dfn>"],
        ["Anticommute", "<dfn>anticommute</dfn>"],
        ["Commuting checks", "<dfn>commute</dfn>"],
        ["Stabilizer", "<dfn>stabilizer</dfn>"],
        ["Check matrix", "<dfn>check matrices</dfn>"],
        ["CSS code", "<dfn>CSS code</dfn>"],
        ["", "<strong>Bits.</strong>"],
        ["Boundary", "<dfn>boundaries</dfn>"],
      ];
  let g0 = body.indexOf('<h2 id="glossary">');
  GLOSS.forEach(([term, needle], gi) => {
    const gid = `g-${gi}`;
    const i = body.indexOf(needle);
    assert(i >= 0 && i < g0, `glossary target not found: ${term}`);
    if (needle.startsWith("<dfn>")) {
      body = `${body.slice(0, i)}<dfn id="${gid}" class="gt">${body.slice(i + 5)}`;
    } else {
      const j = Math.max(body.lastIndexOf("<p>", i + 3), body.lastIndexOf("<li>", i + 4));
      const tag = body.startsWith("<p>", j) ? "<p>" : "<li>";
      body = `${body.slice(0, j)}${tag.slice(0, -1)} id="${gid}" class="gt">${body.slice(j + tag.length)}`;
    }
    g0 = body.indexOf('<h2 id="glossary">');
    const re = new RegExp(`<tr[^>]*>\\s*<td>${escRe(term)}(?=</td>|\\s|\\ue000|\\d)`, "g");
    re.lastIndex = g0;
    const m = re.exec(body);
    assert(m, `glossary row not found: ${term}`);
    const k = m.index + m[0].length - term.length - 4;
    const e = body.indexOf("</td>", k);
    body = `${body.slice(0, k)}<td><a href="#${gid}" class="gback" title="${t.gback}">${body.slice(k + 4, e)}</a>${body.slice(e)}`;
  });

  // ---------- tables ----------
  // Step 4 table rows get the syndrome they stand for
  [body, n] = subn(
    body,
    new RegExp(
      `<table class="stack">(?:(?!</table>)[\\s\\S])*?${ZH ? "量子比特 0 上的比特翻转" : "Bit flip on qubit 0"}[\\s\\S]*?</table>`,
    ),
    (t0) =>
      t0
        .replace('<table class="stack">', '<table class="stack" id="rep-table">')
        .replace(/<tr class="(?:odd|even)">[\s\S]*?<\/tr>/g, (r) => {
          const s = r.match(/\((\d), (\d)\)/);
          return s ? r.replace("<tr", `<tr data-s="${s[1]}${s[2]}"`) : r;
        }),
  );
  assert(n === 1, "Step 4 table");
  // map of steps: link the step numbers; each part gets a row of its own above its steps (Feng, 2026-12-06)
  [body, n] = subn(
    body,
    new RegExp(
      `<table class="stack">\\s*<thead>\\s*<tr class="header">\\s*<th>${ZH ? "步骤" : "Step"}</th>[\\s\\S]*?</table>`,
    ),
    (t0) => {
      let k = 0;
      const out = t0.replace(/<tr class="(odd|even)">\s*<td>(\d+)<\/td>/g, (_r, cls: string, num: string) => {
        k++;
        const sn = +num;
        let row = `<tr class="${cls}"><td><a href="#step-${sn}">${sn}</a></td>`;
        const pr = t.partRows[sn];
        if (pr) {
          const [pid, name, what] = pr;
          row =
            `<tr class="grp"><th colspan="3" scope="colgroup"><span class="eb">${EYEBROW[pid]}</span>` +
            `<a href="#${pid}">${name}</a>${what}</th></tr>${row}`;
        }
        return row;
      });
      assert(k === 15 && count(out, 'class="grp"') === 4, "map of steps rows");
      return out;
    },
  );
  assert(n === 1, "map of steps");
  // glossary: link step numbers in the last column
  body = body.replace(/<h2 id="glossary">[\s\S]*?<\/table>/, (t0) =>
    t0.replace(
      /(<td>)([\d, ]+)(<\/td>\s*<\/tr>)/g,
      (_r, a: string, nums: string, z: string) => a + nums.replace(/\d+/g, (d) => `<a href="#step-${d}">${d}</a>`) + z,
    ),
  );

  // ---------- stacked-table labels: below 600px each cell shows its column name ----------
  const SUBS: Record<string, string> = {
    "0": "₀",
    "1": "₁",
    "2": "₂",
    "3": "₃",
    "4": "₄",
    "5": "₅",
    "6": "₆",
    "7": "₇",
    "8": "₈",
    "9": "₉",
    "+": "₊",
    "-": "₋",
  };
  const tex2uni = (s: string) =>
    s
      .replace(/\\ket\{([^}]*)\}/g, "|$1⟩")
      .replace(/_\{?([0-9+-]+)\}?/g, (_m, d: string) => [...d].map((c) => SUBS[c]).join(""))
      .replace(/-/g, "−")
      .replace(/\\psi/g, "ψ")
      .replace(/\\[A-Za-z]+/g, "")
      .replace(/[{}]/g, "");
  body = body.replace(/<table class="stack"[\s\S]*?<\/table>/g, (t0) => {
    const head = t0.match(/<thead>([\s\S]*?)<\/thead>/);
    if (!head) return t0;
    const labels = [...head[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((c) => {
      const txt = c[1].replace(PH_RE, (_m, i: string) => tex2uni(M.items[+i].tex));
      return escapeAttribute(decodeHTML(txt.replace(/<[^>]+>/g, "")).trim());
    });
    const headEnd = (head.index ?? 0) + head[0].length;
    // each cell is labelled by the header cell above it, counting column spans
    const rest = t0.slice(headEnd).replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, (r) => {
      let col = 0;
      return r.replace(/<(td|th)(?=[\s>])([^>]*)>/g, (_m, tag: string, attrs: string) => {
        const span = +(attrs.match(/colspan="(\d+)"/)?.[1] ?? 1);
        const label = labels[col] ?? "";
        col += span;
        return tag === "td" ? `<td data-l="${label}"${attrs}>` : `<th${attrs}>`;
      });
    });
    return t0.slice(0, headEnd) + rest;
  });

  // ---------- step links and unbreakable bit tuples (text only) ----------
  const stepLinks = (seg: string) => {
    if (ZH)
      // 第 3 步, 第 3、8 步, 第 6、7、9 步, 第 2 步和第 5 步
      return seg.replace(/第 (\d{1,2}(?:(?: 至 | 和 |、| 到 )\d{1,2})*) 步/g, (m0, nums: string) => {
        const ns = nums.match(/\d+/g) ?? [];
        if (ns.some((x) => +x > 15)) return m0;
        if (ns.length === 1) return `<a href="#step-${ns[0]}">第 ${ns[0]} 步</a>`;
        return `第 ${nums.replace(/\d+/g, (d) => `<a href="#step-${d}">${d}</a>`)} 步`;
      });
    return seg.replace(/\b(Steps?) (\d{1,2}(?:(?:, | and | to )\d{1,2})*)/g, (m0, word: string, nums: string) => {
      const ns = nums.match(/\d+/g) ?? [];
      if (ns.some((x) => +x > 15)) return m0;
      if (ns.length === 1) return `<a href="#step-${ns[0]}">${word} ${ns[0]}</a>`;
      return `${word} ${nums.replace(/\d+/g, (d) => `<a href="#step-${d}">${d}</a>`)}`;
    });
  };
  let depth = 0;
  body = body
    .split(/(<[^>]+>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        const name = (part.match(/^<\/?([a-zA-Z0-9]+)/)?.[1] ?? "").toLowerCase();
        if (["h1", "h2", "h3", "h4", "a", "button", "figure", "svg", "script"].includes(name))
          depth += part.startsWith("</") ? -1 : 1;
        return part;
      }
      // keep plain bit tuples such as (1, 0) or (0, 1, 1) on one line
      const seg = part.replace(
        /\((\d)((?:, \d)+)\)/g,
        (_m, a: string, b: string) => `(${a}${b.replaceAll(", ", ", ")})`,
      );
      return depth === 0 ? stepLinks(seg) : seg;
    })
    .join("");

  // ---------- hero ----------
  const hero = mathify(read(lang, "figs", "hero.html").replace("{{LEAD}}", () => lead));
  const h1 = hero.match(/<h1>([\s\S]*?)<\/h1>/)?.[1];
  const leadHtml = hero.match(/<p class="lead">([\s\S]*?)<\/p>/)?.[1];
  const fig = hero.match(/<figure class="hero-fig hero-mtn">([\s\S]*?)<\/figure>/)?.[1];
  assert(h1 && leadHtml && fig, "hero pieces");

  // ---------- glyphs that Red Hat Text lacks, outside KaTeX: fetched from Noto Sans / Noto Sans Math ----------
  const visible = (h: string) =>
    decodeHTML(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|\d+/g, " ").replace(/<[^>]+>/g, " "));
  const isOk = (c: string) => {
    const p = c.codePointAt(0) ?? 0;
    return (p >= 0x20 && p < 0x250) || "–—‘’“”…•−·×±°½²³′   ".includes(c);
  };
  const isCjk = (c: string) =>
    (c >= "⺀" && c <= "鿿") || (c >= "豈" && c <= "﫿") || (c >= "︰" && c <= "﹏") || (c >= "＀" && c <= "￯");
  // text that the figures write at runtime counts too
  const runtimeText = (
    fs
      .readFileSync(path.join(process.cwd(), "lib", "guide", "runtime.ts"), "utf8")
      .match(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g) ?? []
  )
    .join("")
    .replace(/\\[A-Za-z]+/g, "");
  const need = [...new Set(visible(hero + body + Object.values(FIG).join("")) + runtimeText)]
    .filter((c) => !isOk(c) && !/\s/.test(c) && !/\p{C}/u.test(c) && !isCjk(c))
    .sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
    .join("");

  // ---------- maths: KaTeX HTML replaces the placeholders ----------
  body = unmath(body, M);
  const out = (h: string) => unmath(h, M);
  assert(!/[]/.test(body), "maths left unrendered");
  const um = unmeasured();
  if (um.length && process.env.NODE_ENV !== "production")
    console.warn(`[guide] ${um.length} inline formulas have no measured break points; run \`bun run guide:breaks\`.`);

  // ---------- contents list ----------
  const toc: TocItem[] = [{ id: "intro", kind: "pt", label: t.intro }];
  for (const m of body.matchAll(/<h([23]) id="([^"]+)"/g)) {
    const id = m[2];
    if (id.startsWith("step-")) {
      const sn = +id.slice(5);
      toc.push({ id, kind: "st", n: sn, label: t.short[sn] });
    } else if (id in t.parts) toc.push({ id, kind: "pt", label: t.part(+id.slice(5), t.parts[id as PartId]) });
    else if (id in t.subs) toc.push({ id, kind: "sub", label: t.subs[id] });
    else {
      const label = (t as unknown as Record<string, unknown>)[id];
      assert(typeof label === "string", `contents label for ${id}`);
      toc.push({ id, kind: "pt", label });
    }
  }
  assert(toc.length === 26, `contents has ${toc.length} entries`);

  return { lang, title: t.title, h1: out(h1), lead: out(leadHtml), heroFigure: out(fig), body, toc, need };
}

/** Every inline formula of both languages, for scripts/measure-breaks.ts. */
export function inlineFormulas(): string[] {
  const seen = new Set<string>();
  for (const lang of ["en", "zh"] as Lang[]) {
    const M = new MathStore();
    const md = read(lang, "doc.md");
    mdToHtml(md, M);
    const html = [
      ...fs.readdirSync(path.join(CONTENT, lang, "figs")).map((f) => read(lang, "figs", f)),
      ...fs.readdirSync(path.join(CONTENT, lang, "notes")).map((f) => read(lang, "notes", f)),
      T[lang].overlapPointer,
    ].join("\n");
    html.replace(/\$\$([\s\S]+?)\$\$/g, (_m, x: string) => M.ph(decodeHTML(x), true));
    html.replace(/\$\$([\s\S]+?)\$\$/g, "").replace(/\$([^$\n]+?)\$/g, (_m, x: string) => M.ph(decodeHTML(x), false));
    for (const it of M.items) if (!it.display) seen.add(it.tex);
  }
  return [...seen];
}
