// The interactive figures, the side notes in the right margin, and line breaks in live maths.
// mountGuide() runs in the browser once the guide's HTML is on the page; it returns a function that
// removes every listener and observer it added, so React can mount it again (Strict Mode, Fast Refresh).
// Live text is rendered with the same KaTeX version and macros as the static maths.
import type katexType from "katex";
import MACROS from "@/content/guide/macros.json";
import type { Lang } from "./i18n";

type Katex = typeof katexType;
type Gate = { t: "H" | "Z" | "C" | "c" | "x" | "m"; w: number; hl?: boolean };
type Box = [number, number, number, string];

export function mountGuide(lang: Lang, doc: HTMLElement): () => void {
  const ctl = new AbortController();
  const signal = ctl.signal;
  const observers: { disconnect(): void }[] = [];
  let rafs: number[] = [];
  import("katex").then((m) => {
    if (!signal.aborted) run(lang, doc, m.default, { signal, observers, rafs });
  });
  return () => {
    ctl.abort();
    for (const o of observers) o.disconnect();
    for (const r of rafs) cancelAnimationFrame(r);
    rafs = [];
  };
}

interface Env {
  signal: AbortSignal;
  observers: { disconnect(): void }[];
  rafs: number[];
}

function run(lang: Lang, doc: HTMLElement, katex: Katex, env: Env) {
  const ZH = lang === "zh";
  /** the English or the Chinese text */
  const L = <S>(en: S, zh: S): S => (ZH ? zh : en);
  const { signal } = env;
  const on = <K extends keyof HTMLElementEventMap>(
    el: EventTarget,
    type: K | string,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts: AddEventListenerOptions = {},
  ) => el.addEventListener(type, fn as EventListener, { ...opts, signal });
  const observe = <O extends { disconnect(): void }>(o: O) => {
    env.observers.push(o);
    return o;
  };
  const $ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as E;
  const $$ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<E>(s)];

  const MINUS = "−";
  const KETS = ["00", "01", "10", "11"].map((k) => `\\ket{${k}}`);
  const KC = new Map<string, string>();
  const esc = (s: string) =>
    String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
  // plain-text fallback, only if KaTeX throws
  const fb = (s: string) =>
    esc(
      s
        .replace(/\\ket\{([^}]*)\}/g, "|$1⟩")
        .replace(/\\norm\{([^}]*)\}/g, "‖$1‖")
        .replace(
          /\\(psi|theta|alpha|otimes|cdot|pm)/g,
          (_m, w: string) => ({ psi: "ψ", theta: "θ", alpha: "α", otimes: "⊗", cdot: "·", pm: "±" })[w] ?? w,
        )
        .replace(/\\(rank|cos|sin)/g, "$1 ")
        .replace(/\\text\{([^}]*)\}/g, "$1")
        .replace(/\\[,;! ]|\\q?quad/g, " ")
        .replace(/\\[A-Za-z]+/g, "")
        .replace(/[{}]/g, "")
        .replace(/-/g, "−"),
    )
      .replace(/_([A-Za-z0-9+−]+)/g, "<sub>$1</sub>")
      .replace(/\^([A-Za-z0-9]+)/g, "<sup>$1</sup>");
  // rough count of visible symbols, used to keep short live formulas on one line (the build measures the static ones)
  const vlen = (s: string) =>
    s
      .replace(/\\(?:ket|bra)\{([^{}]*)\}/g, "|$1>")
      .replace(/\\(?:text|mathrm|operatorname)\{([^{}]*)\}/g, "$1")
      .replace(/\\[a-zA-Z]+/g, "x")
      .replace(/\\[,;:! ]|[{}\s^_]/g, "").length;
  // long live formulas: like TeX, break after a relation (=) rather than after + or -, and never inside
  // parentheses; \nobreak right after an operator removes KaTeX's break point there
  const nbk = (s: string) => {
    const Tk = s.match(/\\[a-zA-Z]+ ?|\\.|[^\\]/g) || [];
    const BIN = /^(\+|-|\\(otimes|times|cdot|oplus|pm) ?)$/;
    const REL = /^(=|\\(neq|le|ge|equiv|approx|to) ?)$/;
    const walk = (f: (t: string, b: number, p: number) => string | undefined) => {
      let b = 0;
      let p = 0;
      return Tk.map((t) => {
        if (t === "{") b++;
        else if (t === "}") b--;
        else if (!b && (t === "(" || t === "\\{")) p++;
        else if (!b && (t === ")" || t === "\\}")) p--;
        return f(t, b, p);
      });
    };
    let rel = false;
    walk((t, b, p) => {
      if (!b && !p && REL.test(t)) rel = true;
      return undefined;
    });
    return walk((t, b, p) => (!b && BIN.test(t) && (rel || p > 0) ? `${t.trimEnd()}\\nobreak ` : t)).join("");
  };
  const tx = (s: string, d?: boolean) => {
    const k = (d ? "D" : "I") + s;
    let h = KC.get(k);
    if (h === undefined) {
      const long = !d && vlen(s) > 16;
      try {
        h = katex.renderToString(long ? nbk(s) : s, { displayMode: !!d, throwOnError: false, macros: { ...MACROS } });
      } catch {
        h = fb(s);
      }
      if (!d && !long) h = `<span class="knb">${h}</span>`;
      if (KC.size > 3000) KC.clear();
      KC.set(k, h);
    }
    return h;
  };
  // live text: keep a formula on one line with the punctuation touching it, as the build does for static text
  const GLUE = L(
    /^\u2060?((?:['’]s\b|s\b|-[A-Za-z]+|[,.;:!?)\]’”"'])+)/,
    /^\u2060?((?:['’]s\b|s\b|-[A-Za-z]+|[,.;:!?)\]’”"'，。；：！？）、])+)/,
  );
  const glue = (root: Element) => {
    for (const k of root.querySelectorAll(".katex")) {
      if (k.closest(".katex-display,.nobr")) continue;
      const el = k.parentElement?.classList.contains("knb") ? k.parentElement : k;
      const n = el.nextSibling;
      const m = n && n.nodeType === 3 && (n as Text).data.match(GLUE);
      if (!m) continue;
      const w = document.createElement("span");
      w.className = el.classList.contains("knb") ? "nobr" : "nobr long";
      el.replaceWith(w);
      w.append(el, m[1]);
      (n as Text).data = (n as Text).data.slice(m[0].length);
      // Chrome reads the break rule after an inline-block from its parent, so the last chunk gets a nowrap parent
      const bs = k.querySelectorAll(".katex-html>.katex-base");
      const lb = bs[bs.length - 1];
      if (lb && !el.classList.contains("knb")) {
        const g = document.createElement("span");
        g.className = "knb";
        lb.replaceWith(g);
        g.append(lb);
      }
    }
  };
  observe(
    new MutationObserver((ms) => {
      const t = new Set<Element>();
      for (const m of ms) if (m.target.nodeType === 1) t.add(m.target as Element);
      t.forEach(glue);
    }),
  ).observe(doc, { childList: true, subtree: true });
  const plain = (el: Element) => {
    const c = el.cloneNode(true) as Element;
    for (const n of c.querySelectorAll(".katex-html,annotation")) n.remove();
    return (c.textContent ?? "").replace(/\s+/g, " ").trim();
  };
  const f2t = (x: number) => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);
  const pct = (p: number) => `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  const f2 = (x: number) => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2).replace("-", MINUS);
  const press = (list: Element[], btn: Element | null) => {
    for (const b of list) b.setAttribute("aria-pressed", String(b === btn));
  };
  // TeX for a|k> + b|k'> with proper signs; terms below 0.005 are dropped
  const lin = (v: number[], kets: string[]) => {
    let s = "";
    v.forEach((a, i) => {
      if (Math.abs(a) < 0.005) return;
      const m = Math.abs(a).toFixed(2) + kets[i];
      s += s ? (a < 0 ? " - " : " + ") + m : (a < 0 ? "-" : "") + m;
    });
    return s || "0";
  };
  const bars = (rows: [string, number][]) =>
    `<div class="bars">${rows
      .map(
        ([l, p]) =>
          `<div class="bar"><span>${l}</span><span class="t"><i style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%"></i></span><span class="v">${pct(p)}</span></div>`,
      )
      .join("")}</div>`;

  /* ---------- GF(2) on 0/1 arrays ---------- */
  type Bits = ArrayLike<number> & { [i: number]: number };
  const xorInto = (a: Bits, b: Bits) => {
    for (let i = 0; i < a.length; i++) a[i] ^= b[i];
  };
  function basisOf(rows: Bits[]) {
    const B: { v: number[]; p: number }[] = [];
    for (const r of rows) {
      const v = Array.from(r);
      for (const b of B) if (v[b.p]) xorInto(v, b.v);
      const p = v.indexOf(1);
      if (p < 0) continue;
      for (const b of B) if (b.v[p]) xorInto(b.v, v);
      B.push({ v, p });
    }
    return B;
  }
  function inSpan(B: { v: number[]; p: number }[], v0: Bits) {
    const v = Array.from(v0);
    for (const b of B) if (v[b.p]) xorInto(v, b.v);
    return v.indexOf(1) < 0;
  }
  const dot = (a: Bits, b: Bits) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] & b[i];
    return s;
  };

  /* ---------- circuits ---------- */
  // wires are numbered as in Qiskit: wire w is qubit w, qubit 0 on top; each label is a role, then q_w beside the wire
  const LW = 132;
  function circuit(
    cols: Gate[][],
    o: { names?: string[]; lw?: number; cw?: number; box?: Box[]; pad?: boolean; span?: number; label?: string } = {},
  ) {
    const names =
      o.names ||
      L(
        ["data", "data", 'scratch <tspan class="km">|0⟩</tspan>'],
        ["数据", "数据", '暂存 <tspan class="km">|0⟩</tspan>'],
      );
    const lw = o.lw || LW;
    const cw = o.cw || 54;
    const top = o.box || o.pad ? 46 : 26;
    const gap = 46;
    const span = Math.max(o.span || 0, cols.length);
    const off = (span - cols.length) / 2;
    const W = lw + span * cw + 16;
    const H = top + 26 + (names.length - 1) * gap;
    const Y = (w: number) => top + w * gap;
    const X = (i: number) => lw + (i + off) * cw + cw / 2;
    let s = "";
    for (const [a, b, w0, lab] of o.box || []) {
      const x0 = X(a) - cw / 2 + 4;
      const x1 = X(b) + cw / 2 - 4;
      const y0 = Y(w0) - 21;
      const y1 = Y(names.length - 1) + 21;
      s += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="8" class="cbox"/><text x="${(x0 + x1) / 2}" y="${y0 - 7}" text-anchor="middle" class="cbl${cw < 50 ? " sm" : ""}">${lab}</text>`;
    }
    names.forEach((n, w) => {
      s += `<text x="${lw - 34}" y="${Y(w) + 4.5}" text-anchor="end" class="cn">${n}</text><text x="${lw - 28}" y="${Y(w) + 4.5}" class="cn cq"><tspan class="kmi">q</tspan><tspan dy="3.5" class="ksub">${w}</tspan></text><line x1="${lw - 6}" y1="${Y(w)}" x2="${W - 6}" y2="${Y(w)}" class="cw"/>`;
    });
    cols.forEach((col, i) => {
      const ws = col.filter((g) => g.t !== "H" && g.t !== "m").map((g) => g.w);
      if (ws.length > 1)
        s += `<line x1="${X(i)}" y1="${Y(Math.min(...ws))}" x2="${X(i)}" y2="${Y(Math.max(...ws))}" class="cw"/>`;
      for (const g of col) {
        const x = X(i);
        const y = Y(g.w);
        if (g.t === "H" || g.t === "Z" || g.t === "C")
          s += `<rect x="${x - 14}" y="${y - 14}" width="28" height="28" rx="5" class="cg${g.hl ? " hl" : ""}"/><text x="${x - 0.5}" y="${y + 6.5}" text-anchor="middle" class="ct"${g.t === "C" ? ' font-style="italic"' : ""}>${g.t}</text>`;
        else if (g.t === "c") s += `<circle cx="${x}" cy="${y}" r="5.5" class="cd"/>`;
        else if (g.t === "x")
          s += `<circle cx="${x}" cy="${y}" r="12" class="co"/><path d="M${x - 12} ${y}H${x + 12}M${x} ${y - 12}V${y + 12}" class="cw"/>`;
        else if (g.t === "m")
          s += `<rect x="${x - 16}" y="${y - 14}" width="32" height="28" rx="5" class="cg"/><path d="M${x - 10} ${y + 6}A11 11 0 0 1 ${x + 10} ${y + 6}M${x} ${y + 6}L${x + 7} ${y - 7}" class="cw"/>`;
      }
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="csvg" style="max-width:${Math.round(W * 1.3)}px" role="img" aria-label="${o.label || L("Circuit", "电路")}">${s}</svg>`;
  }

  /* ---------- lattices: product of two repetition chains ---------- */
  const U = 40;
  type Cell = { x: number; y: number };
  type Check = Cell & { t: "z" | "x"; nb: { q: number; dx: number; dy: number; wrap: boolean }[] };
  type Lattice = ReturnType<typeof makeLattice>;
  function makeLattice(n1: number, n2: number, cyc: boolean) {
    const W = cyc ? 2 * n1 : 2 * n1 - 1;
    const H = cyc ? 2 * n2 : 2 * n2 - 1;
    const Q: Cell[] = [];
    const ZC: Check[] = [];
    const XC: Check[] = [];
    const at = new Map<string, number>();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if ((x + y) % 2 === 0) {
          at.set(`${x},${y}`, Q.length);
          Q.push({ x, y });
        } // bit×bit or check×check
        else if (x % 2 === 0)
          ZC.push({ x, y, t: "z", nb: [] }); // bit (chain 1) × check (chain 2): bit-parity check
        else XC.push({ x, y, t: "x", nb: [] }); // check × bit: phase-parity check
      }
    const C = [...ZC, ...XC];
    for (const c of C) {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        let x = c.x + dx;
        let y = c.y + dy;
        let wrap = false;
        if (x < 0 || x >= W || y < 0 || y >= H) {
          if (!cyc) continue;
          x = (x + W) % W;
          y = (y + H) % H;
          wrap = true;
        }
        c.nb.push({ q: at.get(`${x},${y}`) as number, dx, dy, wrap });
      }
    }
    const n = Q.length;
    const row = (c: Check) => {
      const r = new Array(n).fill(0);
      for (const e of c.nb) r[e.q] ^= 1;
      return r;
    };
    return {
      W,
      H,
      Q,
      ZC,
      XC,
      C,
      n,
      cyc,
      BX: basisOf(XC.map(row)),
      BZ: basisOf(ZC.map(row)),
      rowsX: XC.map(row),
      rowsZ: ZC.map(row),
    };
  }
  const par = (c: Check, v: Bits) => c.nb.reduce((a, e) => a ^ v[e.q], 0);
  function verdict(Lt: Lattice, ex: Uint8Array, ez: Uint8Array) {
    const lz = Lt.ZC.filter((c) => par(c, ex)).length;
    const lx = Lt.XC.filter((c) => par(c, ez)).length;
    if (ex.indexOf(1) < 0 && ez.indexOf(1) < 0)
      return L("No flips. Every check answers 0.", "没有翻转。每个校验都回答 0。");
    if (lz || lx) {
      if (ZH) {
        const k = [lz ? `${lz} 个比特奇偶校验（红色）` : "", lx ? `${lx} 个相位奇偶校验（蓝色）` : ""]
          .filter(Boolean)
          .join("和");
        return `探测到错误：${k}被点亮。`;
      }
      const k = [lz ? `${lz} bit-parity (red)` : "", lx ? `${lx} phase-parity (blue)` : ""]
        .filter(Boolean)
        .join(" and ");
      return `Detected: ${k} ${lz + lx === 1 ? "check is" : "checks are"} lit.`;
    }
    const bx = !inSpan(Lt.BX, ex);
    const bz = !inSpan(Lt.BZ, ez);
    if (!bx && !bz)
      return L(
        "No check is lit, and these flips equal a product of checks, so the stored data is unchanged.",
        "没有校验被点亮，而且这些翻转等于若干校验的乘积，所以存储的数据没有改变。",
      );
    return L(
      `No check is lit, yet the stored data changed: a logical ${bx && bz ? "bit flip and a logical sign flip" : bx ? "bit flip" : "sign flip"}.`,
      `没有校验被点亮，存储的数据却变了：这是一次${bx && bz ? "逻辑比特翻转，外加一次逻辑符号翻转" : bx ? "逻辑比特翻转" : "逻辑符号翻转"}。`,
    );
  }
  function latSVG(
    Lt: Lattice,
    ex: Uint8Array,
    ez: Uint8Array,
    o: { chains?: boolean; edges?: boolean },
    prev: Set<string>,
  ) {
    const P = U * (Lt.cyc ? 0.95 : 0.62);
    const cm = o.chains ? U * 1.3 : 0;
    const ox = P + cm;
    const oy = P + cm;
    const X = (x: number) => ox + x * U;
    const Y = (y: number) => oy + y * U;
    const vw = ox + (Lt.W - 1) * U + P;
    const vh = oy + (Lt.H - 1) * U + P;
    const lit = new Set<string>();
    let s = "";
    if (o.chains) {
      const cy = oy - U * 1.1;
      const cx = ox - U * 1.1;
      const e = U * 0.75;
      s += `<line x1="${X(0)}" y1="${cy}" x2="${X(Lt.W - 1)}" y2="${cy}" class="chl"/><line x1="${cx}" y1="${Y(0)}" x2="${cx}" y2="${Y(Lt.H - 1)}" class="chl"/>`;
      if (Lt.cyc)
        s += `<line x1="${X(Lt.W - 1)}" y1="${cy}" x2="${X(Lt.W - 1) + e}" y2="${cy}" class="chl wr"/><line x1="${X(0) - e}" y1="${cy}" x2="${X(0)}" y2="${cy}" class="chl wr"/><line x1="${cx}" y1="${Y(Lt.H - 1)}" x2="${cx}" y2="${Y(Lt.H - 1) + e}" class="chl wr"/><line x1="${cx}" y1="${Y(0) - e}" x2="${cx}" y2="${Y(0)}" class="chl wr"/>`;
      for (let x = 0; x < Lt.W; x++)
        s +=
          x % 2
            ? `<rect data-cx="${x}" x="${X(x) - 5.5}" y="${cy - 5.5}" width="11" height="11" class="cm"/>`
            : `<circle data-cx="${x}" cx="${X(x)}" cy="${cy}" r="6.5" class="cm"/>`;
      for (let y = 0; y < Lt.H; y++)
        s +=
          y % 2
            ? `<rect data-cy="${y}" x="${cx - 5.5}" y="${Y(y) - 5.5}" width="11" height="11" class="cm"/>`
            : `<circle data-cy="${y}" cx="${cx}" cy="${Y(y)}" r="6.5" class="cm"/>`;
    }
    if (o.edges && !Lt.cyc) {
      const a = U * 0.55;
      const x0 = X(0) - a;
      const x1 = X(Lt.W - 1) + a;
      const y0 = Y(0) - a;
      const y1 = Y(Lt.H - 1) + a;
      s += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" class="bb"/><line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" class="bb"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" class="bs"/><line x1="${x1}" y1="${y0}" x2="${x1}" y2="${y1}" class="bs"/>`;
    }
    for (const c of Lt.C) {
      const lit1 = par(c, c.t === "z" ? ex : ez);
      const k = c.t === "z" ? "zc" : "xc";
      const cl = `ed ${k}${lit1 ? " on" : ""}`;
      for (const e of c.nb) {
        const q = Lt.Q[e.q];
        if (e.wrap)
          s += `<line x1="${X(c.x)}" y1="${Y(c.y)}" x2="${X(c.x) + e.dx * U * 0.8}" y2="${Y(c.y) + e.dy * U * 0.8}" class="${cl} wr"/><line x1="${X(q.x)}" y1="${Y(q.y)}" x2="${X(q.x) - e.dx * U * 0.8}" y2="${Y(q.y) - e.dy * U * 0.8}" class="${cl} wr"/>`;
        else s += `<line x1="${X(c.x)}" y1="${Y(c.y)}" x2="${X(q.x)}" y2="${Y(q.y)}" class="${cl}"/>`;
      }
    }
    const h = U * 0.22;
    for (const c of Lt.C) {
      const lit1 = par(c, c.t === "z" ? ex : ez);
      const k = c.t === "z" ? "zc" : "xc";
      const id = `${c.x},${c.y}`;
      if (lit1) lit.add(id);
      s += `<rect x="${X(c.x) - h}" y="${Y(c.y) - h}" width="${2 * h}" height="${2 * h}" rx="3" class="ck ${k}${lit1 ? " on" : ""}${lit1 && !prev.has(id) ? " new" : ""}" data-x="${c.x}" data-y="${c.y}" data-k="${k}"/>`;
    }
    Lt.Q.forEach((q, i) => {
      const a = ex[i];
      const b = ez[i];
      const t = a && b ? "y" : a ? "x" : b ? "z" : "";
      const aria = L(
        `qubit in column ${q.x + 1}, row ${q.y + 1}${t ? `, flipped ${t.toUpperCase()}` : ""}`,
        `第 ${q.x + 1} 列、第 ${q.y + 1} 行的量子比特${t ? `，已施加 ${t.toUpperCase()}` : ""}`,
      );
      s += `<g class="q" data-q="${i}" data-x="${q.x}" data-y="${q.y}" tabindex="0" role="button" aria-label="${aria}"><circle class="hit" cx="${X(q.x)}" cy="${Y(q.y)}" r="${U * 0.47}"/><circle class="qc ${t}" cx="${X(q.x)}" cy="${Y(q.y)}" r="${U * 0.27}"/>${t ? `<text class="ql" x="${X(q.x) - 0.5}" y="${Y(q.y) + 5.6}">${t.toUpperCase()}</text>` : ""}</g>`;
    });
    return { s, vb: `0 0 ${vw} ${vh}`, vw, lit };
  }
  function bindLattice(svg: SVGSVGElement, fn: (i: number, key: boolean) => void) {
    on(svg, "click", (e) => {
      const g = (e.target as Element).closest<SVGElement>("[data-q]");
      if (g) fn(+(g.dataset.q ?? 0), false);
    });
    on(svg, "keydown", (e: KeyboardEvent) => {
      const g = (e.target as Element).closest<SVGElement>("[data-q]");
      if (g && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        const i = g.dataset.q;
        fn(+(i ?? 0), true);
        const nq = svg.querySelector<SVGElement>(`[data-q="${i}"]`);
        if (nq) nq.focus();
      }
    });
  }

  /* ---------- Step 4 side note: the encoding circuit ---------- */
  for (const el of $$(".note .enc", doc))
    el.innerHTML = circuit(
      [
        [
          { t: "c", w: 0 },
          { t: "x", w: 1 },
        ],
        [
          { t: "c", w: 0 },
          { t: "x", w: 2 },
        ],
      ],
      L(
        {
          names: ["data", 'fresh <tspan class="km">|0⟩</tspan>', 'fresh <tspan class="km">|0⟩</tspan>'],
          label: "Encoding circuit: two CNOTs from data qubit 0, one into each of the fresh qubits 1 and 2",
        },
        {
          names: ["数据", '新 <tspan class="km">|0⟩</tspan>', '新 <tspan class="km">|0⟩</tspan>'],
          label: "编码电路：从数据量子比特 0 出发的两个 CNOT，分别指向新量子比特 1 和 2",
        },
      ),
    );

  /* ---------- Step 7 side note: the Hadamard test as a circuit (Feng, 2026-12-07) ---------- */
  for (const el of $$(".note .htest", doc))
    el.innerHTML = circuit(
      [
        [{ t: "H", w: 1 }],
        [
          { t: "C", w: 0 },
          { t: "c", w: 1 },
        ],
        [{ t: "H", w: 1 }],
        [{ t: "m", w: 1 }],
      ],
      L(
        {
          names: ['data <tspan class="km">ψ</tspan>', 'scratch <tspan class="km">|0⟩</tspan>'],
          label:
            "Hadamard test: H on the scratch qubit, controlled-C from the scratch onto the data, H on the scratch, then read the scratch",
        },
        {
          names: ['数据 <tspan class="km">ψ</tspan>', '暂存 <tspan class="km">|0⟩</tspan>'],
          label: "Hadamard 测试：对暂存量子比特做 H，以暂存位为控制对数据做受控 C，再对暂存位做 H，最后读出暂存位",
        },
      ),
    );

  /* ---------- Step 6 side note: H on the data qubits, rewritten into CNOTs from the scratch ---------- */
  for (const root of $$(".note .xform", doc)) {
    const H = (w: number, hl?: boolean): Gate => ({ t: "H", w, hl });
    const cx = (c: number, t: number): Gate[] => [
      { t: "c", w: c },
      { t: "x", w: t },
    ];
    const m: Gate[] = [{ t: "m", w: 2 }];
    const F: { cols: Gate[][]; box?: Box[] }[] = [
      { cols: [[H(0), H(1)], cx(0, 2), cx(1, 2), [H(0), H(1)], m] },
      {
        cols: [[H(0)], cx(0, 2), [H(0)], [H(1)], cx(1, 2), [H(1)], m],
        box: [
          [0, 2, 0, ""],
          [3, 5, 1, ""],
        ],
      },
      {
        cols: [[H(2)], cx(2, 0), [H(2, true)], [H(2, true)], cx(2, 1), [H(2)], m],
        box: [
          [0, 2, 0, ""],
          [3, 5, 1, ""],
        ],
      },
      { cols: [[H(2)], cx(2, 0), cx(2, 1), [H(2)], m] },
    ];
    const circ = $(".circ", root);
    const caps = $$("[data-f]", root);
    const dots = $(".dots", root);
    const pv = $<HTMLButtonElement>("[data-act=prev]", root);
    const nx = $<HTMLButtonElement>("[data-act=next]", root);
    let k = 0;
    dots.innerHTML = F.map(() => "<i></i>").join("");
    const show = () => {
      circ.innerHTML = circuit(F[k].cols, {
        box: F[k].box,
        pad: true,
        span: 7,
        cw: 42,
        lw: 36,
        names: ["", "", ""],
        label: plain(caps[k]),
      });
      caps.forEach((p, i) => {
        p.hidden = i !== k;
      });
      $$("i", dots).forEach((d, i) => {
        d.classList.toggle("on", i === k);
      });
      pv.disabled = k === 0;
      nx.disabled = k === F.length - 1;
    };
    on(pv, "click", () => {
      if (k > 0) {
        k--;
        show();
      }
    });
    on(nx, "click", () => {
      if (k < F.length - 1) {
        k++;
        show();
      }
    });
    show();
  }

  /* ---------- Step 3: parity circuit ---------- */
  (() => {
    const root = $("#fig-parity", doc);
    if (!root) return;
    const sl = $$<HTMLInputElement>("input[type=range]", root);
    const av = $$("output.av", root);
    const out = $(".out", root);
    const res = $(".res", root);
    let tally = [0, 0];
    $(".circ", root).innerHTML = circuit(
      [
        [
          { t: "c", w: 0 },
          { t: "x", w: 2 },
        ],
        [
          { t: "c", w: 1 },
          { t: "x", w: 2 },
        ],
        [{ t: "m", w: 2 }],
      ],
      {
        label: L(
          "Two CNOTs copy the parity of data qubits 0 and 1 into scratch qubit 2, and only the scratch qubit is read",
          "两个 CNOT 把数据量子比特 0 和 1 的奇偶性复制到暂存量子比特 2，且只读取暂存量子比特",
        ),
      },
    );
    const amp = () => {
      const a = sl.map((s) => +s.value);
      const n = Math.hypot(...a);
      return n > 1e-9 ? a.map((v) => v / n) : [1, 0, 0, 0];
    };
    const data = L("\\text{data}", "\\text{数据}");
    const render = () => {
      const v = amp();
      const p0 = v[0] ** 2 + v[3] ** 2;
      const p1 = v[1] ** 2 + v[2] ** 2;
      av.forEach((o, i) => {
        o.textContent = f2(v[i]);
      });
      const ev = lin([v[0], 0, 0, v[3]], KETS);
      const od = lin([0, v[1], v[2], 0], KETS);
      const st = tx(
        [ev !== "0" ? `\\ket{0}(${ev})` : "", od !== "0" ? `\\ket{1}(${od})` : ""].filter(Boolean).join(" + "),
      );
      const leaves = L(", and reading the scratch leaves the data alone.", "，读取暂存位不会扰动数据。");
      const verdict1 =
        p1 < 1e-6
          ? L(
              "<b>Definite answer 0.</b> Every branch has even parity, so the state after the CNOTs is ",
              "<b>确定的答案 0：</b>每个分支的奇偶性都为偶，所以经过 CNOT 之后的态是 ",
            ) +
            tx(`\\ket{0}\\otimes(${data})`) +
            leaves
          : p0 < 1e-6
            ? L(
                "<b>Definite answer 1.</b> Every branch has odd parity, so the state after the CNOTs is ",
                "<b>确定的答案 1：</b>每个分支的奇偶性都为奇，所以经过 CNOT 之后的态是 ",
              ) +
              tx(`\\ket{1}\\otimes(${data})`) +
              leaves
            : L(
                "<b>No definite answer.</b> Even and odd branches are both present, so the state after the CNOTs is entangled, and reading the scratch keeps only the branches that match.",
                "<b>没有确定的答案：</b>偶分支和奇分支同时存在，所以经过 CNOT 之后的态是纠缠的，读取暂存位只会留下与读数相符的分支。",
              );
      out.innerHTML =
        `<p class="mathline">${L("After the CNOTs: ", "经过 CNOT 之后：")}${st}</p>` +
        bars([
          [L("Scratch reads 0", "暂存位读出 0"), p0],
          [L("Scratch reads 1", "暂存位读出 1"), p1],
        ]) +
        `<p class="verdict">${verdict1}</p>`;
    };
    const fresh = () => {
      tally = [0, 0];
      res.textContent = "";
      render();
    };
    for (const s of sl) on(s, "input", fresh);
    for (const b of $$("[data-p]", root))
      on(b, "click", () => {
        (b.dataset.p ?? "").split(",").forEach((x, i) => {
          sl[i].value = x;
        });
        fresh();
      });
    on($("[data-act=read]", root), "click", () => {
      const v = amp();
      const p0 = v[0] ** 2 + v[3] ** 2;
      const r = Math.random() < p0 ? 0 : 1;
      tally[r]++;
      const keep = r ? [1, 2] : [0, 3];
      const n = Math.hypot(...keep.map((i) => v[i]));
      const w = v.map((a, i) => (keep.includes(i) ? a / n : 0));
      const sure = (r ? 1 - p0 : p0) > 1 - 1e-6;
      res.innerHTML = L(
        `Read <b>${r}</b>. ${sure ? "The data is unchanged" : "The data is now"}: ${tx(lin(w, KETS))}. So far: ${tally[0]} reading${tally[0] === 1 ? "" : "s"} of 0 and ${tally[1]} of 1.`,
        `读出 <b>${r}</b>。${sure ? "数据没有改变" : "数据现在是"}：${tx(lin(w, KETS))}。到目前为止，读出 0 共 ${tally[0]} 次，读出 1 共 ${tally[1]} 次。`,
      );
    });
    render();
  })();

  /* ---------- Step 4: repetition code ---------- */
  (() => {
    const root = $("#fig-rep", doc);
    if (!root) return;
    const f = [0, 0, 0];
    const qb = $$(".qb", root);
    const li = $$(".light", root);
    const out = $(".out", root);
    const tbl = $("#rep-table", doc);
    // f[i] is a flip on qubit i; the buttons sit in ket order, qubit 2 on the left and qubit 0 on the right
    const ket = (v: number[]) => v.slice().reverse().join("");
    const render = () => {
      for (const b of qb) {
        const i = +(b.dataset.i ?? 0);
        b.setAttribute("aria-pressed", String(!!f[i]));
        b.textContent = f[i] ? "X" : String(i);
      }
      const s0 = f[0] ^ f[1];
      const s1 = f[1] ^ f[2];
      const key = `${s0}${s1}`;
      const c = ({ "00": -1, "10": 0, "11": 1, "01": 2 } as Record<string, number>)[key];
      for (const l of li) l.classList.toggle("on", !![s0, s1][+(l.dataset.c ?? 0)]);
      const r = f.slice();
      if (c >= 0) r[c] ^= 1;
      const w = f[0] + f[1] + f[2];
      const logical = tx("a\\ket{111} + b\\ket{000}");
      let msg: string;
      if (!w) msg = L("No error.", "没有错误。");
      else if (c < 0)
        msg =
          L(
            "<b>Undetected.</b> All three bits flipped: every check reads 0, yet the state is ",
            "<b>探测不到：</b>三个比特都翻转了，每个校验都读出 0，态却已变成 ",
          ) +
          logical +
          L(", a logical bit flip.", "，这是一次逻辑比特翻转。");
      else if (r.every((x) => !x))
        msg = L(
          `<b>Restored</b> to ${tx("a\\ket{000} + b\\ket{111}")}.`,
          `<b>已恢复</b>为 ${tx("a\\ket{000} + b\\ket{111}")}。`,
        );
      else
        msg =
          L(
            "<b>Wrong guess.</b> The correction completes all three flips, leaving ",
            "<b>猜错了：</b>纠正操作把三个比特的翻转补全了，留下 ",
          ) +
          logical +
          L(": a logical bit flip.", "：这是一次逻辑比特翻转。");
      const state = tx(`a\\ket{${ket(f)}} + b\\ket{${ket(f.map((x) => 1 - x))}}`);
      const syn = tx(`(c_0, c_1) = (${s0}, ${s1})`);
      out.innerHTML =
        `<p>${L(`State ${state}, syndrome ${syn}`, `态 ${state}，校正子 ${syn}`)}</p>` +
        `<p>${
          c < 0
            ? L("The decoder sees nothing to undo.", "译码器认为没有需要撤销的翻转。")
            : L(
                `The decoder assumes the fewest flips and applies ${tx("X")} to qubit ${c}.`,
                `译码器假定翻转最少，于是对量子比特 ${c} 施加 ${tx("X")}。`,
              )
        }</p><p class="verdict${r.some((x) => x) ? " bad" : ""}">${msg}</p>`;
      if (tbl)
        for (const tr of $$<HTMLTableRowElement>("tbody tr", tbl))
          tr.classList.toggle("hl", !!w && tr.dataset.s === key);
    };
    for (const b of qb)
      on(b, "click", () => {
        f[+(b.dataset.i ?? 0)] ^= 1;
        render();
      });
    render();
  })();

  /* ---------- Step 5: discretization ---------- */
  (() => {
    const root = $("#fig-disc", doc);
    if (!root) return;
    const th = $<HTMLInputElement>("input", root);
    const tv = $(".thv", root);
    const out = $(".out", root);
    const res = $(".res", root);
    let tally = [0, 0];
    let last = "";
    const ang = () => (+th.value * Math.PI) / 180;
    const render = () => {
      const t = ang();
      const c = Math.cos(t);
      const s = Math.sin(t);
      tv.textContent = `${th.value}°`;
      out.innerHTML =
        `<p class="mathline">${L("After the error: ", "出错之后：")}${tx(`${f2t(c)}\\,(a\\ket{000} + b\\ket{111}) + ${f2t(s)}\\,i\\,(a\\ket{001} + b\\ket{110})`)}</p>` +
        bars([
          [L("Syndrome (0, 0)", "校正子 (0, 0)"), c * c],
          [L("Syndrome (1, 0)", "校正子 (1, 0)"), s * s],
        ]);
      const n = tally[0] + tally[1];
      res.innerHTML =
        last +
        (n > 1
          ? L(
              ` Over ${n.toLocaleString("en")} fresh copies: (0, 0) came up ${pct(tally[0] / n)} of the time, against ${tx("\\cos^2\\theta")} = ${pct(c * c)}.`,
              `在 ${n.toLocaleString("en")} 个全新副本中，(0, 0) 出现的比例为 ${pct(tally[0] / n)}，理论值 ${tx("\\cos^2\\theta")} = ${pct(c * c)}。`,
            )
          : "");
    };
    const read = () => {
      const c = Math.cos(ang());
      const r = Math.random() < c * c ? 0 : 1;
      tally[r]++;
      return r;
    };
    on(th, "input", () => {
      tally = [0, 0];
      last = "";
      render();
    });
    on($("[data-act=one]", root), "click", () => {
      const r = read();
      last = r
        ? L("Read (1, 0). The data is now exactly ", "读出 (1, 0)。数据现在恰好是 ") +
          tx("a\\ket{001} + b\\ket{110}") +
          L(", with the factor ", "，整个态带有因子 ") +
          tx("i") +
          L(
            " on the whole state: one clean bit flip on qubit 0, which ",
            "：这是量子比特 0 上一次干净的比特翻转，对量子比特 0 施加 ",
          ) +
          tx("X") +
          L(" on qubit 0 undoes.", " 即可撤销。")
        : L("Read (0, 0). The data is now exactly ", "读出 (0, 0)。数据现在恰好是 ") +
          tx("a\\ket{000} + b\\ket{111}") +
          L(": the error is gone.", "：错误消失了。");
      render();
    });
    on($("[data-act=many]", root), "click", () => {
      tally = [0, 0];
      for (let k = 0; k < 1000; k++) read();
      last = "";
      render();
    });
    render();
  })();

  /* ---------- Step 6: two bases ---------- */
  (() => {
    const root = $("#fig-basis", doc);
    if (!root) return;
    const out = $(".out", root);
    const S = Math.SQRT1_2;
    const start = () => `${L("Start: ", "初始：")}${tx("0.80\\ket{0} + 0.60\\ket{1}")}.`;
    let a = 0.8;
    let b = 0.6;
    let msg = start();
    const sb = (l: string, v: number) =>
      `<div class="sbr"><span>${l}</span><span class="sb"><i style="left:${v < 0 ? 50 + v * 50 : 50}%;width:${Math.abs(v) * 50}%"></i></span><span class="v">${f2(v)}</span></div>`;
    const render = () => {
      const p = (a + b) * S;
      const m = (a - b) * S;
      out.innerHTML = `<div class="two"><div><h4>${L("0/1 view", "0/1 视图")}</h4>${sb(tx("\\ket{0}"), a)}${sb(tx("\\ket{1}"), b)}<p class="small">${L(
        `Reading 0/1 gives 0 with probability ${pct(a * a)}.`,
        `按 0/1 读出，得到 0 的概率为 ${pct(a * a)}。`,
      )}</p></div><div><h4>${tx("\\pm")}${L(" view", " 视图")}</h4>${sb(tx("\\ket{+}"), p)}${sb(tx("\\ket{-}"), m)}<p class="small">${L(
        `Reading ${tx("\\pm")} gives ${tx("+")} with probability ${pct(p * p)}.`,
        `按 ${tx("\\pm")} 读出，得到 ${tx("+")} 的概率为 ${pct(p * p)}。`,
      )}</p></div></div><p class="verdict">${msg}</p>`;
    };
    const act: Record<string, () => void> = {
      x: () => {
        [a, b] = [b, a];
        msg =
          L(
            "<b>Bit flip.</b> In the 0/1 view the bars swap. In the ",
            "<b>比特翻转：</b>在 0/1 视图中，两根柱条互换。在 ",
          ) +
          tx("\\pm") +
          L(" view they keep their lengths and only ", " 视图中，柱条长度不变，只有 ") +
          tx("\\ket{-}") +
          L(" changes sign.", " 改变符号。");
      },
      z: () => {
        b = -b;
        msg =
          L("<b>Sign flip.</b> In the 0/1 view only ", "<b>符号翻转：</b>在 0/1 视图中，只有 ") +
          tx("\\ket{1}") +
          L(" changes sign, so reading 0/1 cannot see it. In the ", " 改变符号，所以按 0/1 读出看不到它。在 ") +
          tx("\\pm") +
          L(" view the bars swap, like a NOT.", " 视图中，两根柱条互换，就像一次 NOT。");
      },
      h: () => {
        [a, b] = [(a + b) * S, (a - b) * S];
        msg = L("<b>Hadamard.</b> The two views trade places.", "<b>Hadamard：</b>两种视图互换位置。");
      },
      r: () => {
        a = 0.8;
        b = 0.6;
        msg = start();
      },
    };
    for (const btn of $$("[data-act]", root))
      on(btn, "click", () => {
        act[btn.dataset.act ?? "r"]();
        render();
      });
    render();
  })();

  /* ---------- Step 7: one circuit, two readings ---------- */
  (() => {
    const root = $("#fig-two", doc);
    if (!root) return;
    const S = 2;
    const cz = (w: number, ctrl?: boolean): Gate[] => [
      { t: "c", w: S },
      { t: ctrl ? "c" : "Z", w },
    ];
    const hx = (hl?: boolean): Gate[] => [{ t: "H", w: S, hl }];
    const m: Gate[] = [{ t: "m", w: S }];
    const F: { cols: Gate[][]; box?: Box[] }[] = [
      { cols: [hx(), cz(0), cz(1), hx(), m] },
      { cols: [hx(), cz(0, true), cz(1, true), hx(), m] },
      { cols: [hx(), cz(0, true), hx(true), hx(true), cz(1, true), hx(), m] },
      {
        cols: [hx(), cz(0, true), hx(), hx(), cz(1, true), hx(), m],
        box: [
          [0, 2, 0, L("CNOT from qubit 0", "来自量子比特 0 的 CNOT")],
          [3, 5, 1, L("CNOT from qubit 1", "来自量子比特 1 的 CNOT")],
        ],
      },
      {
        cols: [
          [
            { t: "c", w: 0 },
            { t: "x", w: S },
          ],
          [
            { t: "c", w: 1 },
            { t: "x", w: S },
          ],
          m,
        ],
      },
    ];
    const circ = $(".circ", root);
    const caps = $$(".caps [data-f]", root);
    const dots = $(".dots", root);
    let k = 0;
    dots.innerHTML = F.map(() => "<i></i>").join("");
    const show = () => {
      const cw = Math.max(36, Math.min(54, Math.floor(((circ.clientWidth || 700) - LW - 16) / 7)));
      circ.innerHTML = circuit(F[k].cols, { box: F[k].box, pad: true, span: 7, cw, label: plain(caps[k]) });
      caps.forEach((p, i) => {
        p.hidden = i !== k;
      });
      $$("i", dots).forEach((d, i) => {
        d.classList.toggle("on", i === k);
      });
      $<HTMLButtonElement>("[data-act=prev]", root).disabled = k === 0;
      $<HTMLButtonElement>("[data-act=next]", root).disabled = k === F.length - 1;
    };
    on($("[data-act=prev]", root), "click", () => {
      if (k > 0) {
        k--;
        show();
      }
    });
    on($("[data-act=next]", root), "click", () => {
      if (k < F.length - 1) {
        k++;
        show();
      }
    });
    on(root, "keydown", (e: KeyboardEvent) => {
      const tg = e.target as Element;
      if (tg.closest(".circ, .ctl") && !tg.closest(".split")) {
        if (e.key === "ArrowRight" && k < F.length - 1) {
          k++;
          show();
        }
        if (e.key === "ArrowLeft" && k > 0) {
          k--;
          show();
        }
      }
    });
    show();
    let lastW = circ.clientWidth;
    observe(
      new ResizeObserver(() => {
        if (circ.clientWidth !== lastW) {
          lastW = circ.clientWidth;
          show();
        }
      }),
    ).observe(circ);
    const out = $(".out", root);
    const cs = $$("[data-c]", root);
    let C = "zz";
    let psi = [0.6, 0, 0, 0.8];
    const apply = (v: number[]) => (C === "zz" ? [v[0], -v[1], -v[2], v[3]] : [v[3], v[2], v[1], v[0]]);
    const render = () => {
      const n = Math.hypot(...psi);
      const v = psi.map((x) => x / n);
      const cv = apply(v);
      const pp = v.map((x, i) => (x + cv[i]) / 2);
      const pm = v.map((x, i) => (x - cv[i]) / 2);
      const p0 = pp.reduce((s, x) => s + x * x, 0);
      const p1 = pm.reduce((s, x) => s + x * x, 0);
      const h = [
        (v[0] + v[1] + v[2] + v[3]) / 2,
        (v[0] - v[1] + v[2] - v[3]) / 2,
        (v[0] + v[1] - v[2] - v[3]) / 2,
        (v[0] - v[1] - v[2] + v[3]) / 2,
      ];
      const even = C === "zz" ? v[0] ** 2 + v[3] ** 2 : h[0] ** 2 + h[3] ** 2;
      const name = C === "zz" ? "Z\\otimes Z" : "X\\otimes X";
      const rows = KETS.map(
        (kt, i) =>
          `<tr><td>${tx(kt)}</td><td>${f2(v[i])}</td><td class="${Math.abs(cv[i] - v[i]) > 1e-9 ? "chg" : ""}">${f2(cv[i])}</td><td>${f2(pp[i])}</td><td>${f2(pm[i])}</td></tr>`,
      ).join("");
      const verdict1 =
        p1 < 1e-6
          ? L(
              `<b>${tx("C\\psi = \\psi")}:</b> ${tx("\\psi")} has no part that ${tx(name)} negates, so the scratch reads 0 every time.`,
              `<b>${tx("C\\psi = \\psi")}：</b>${tx("\\psi")} 中没有会被 ${tx(name)} 取负的部分，所以暂存位每次都读出 0。`,
            )
          : p0 < 1e-6
            ? L(
                `<b>${tx("C\\psi = -\\psi")}:</b> ${tx("\\psi")} has no part that ${tx(name)} keeps, so the scratch reads 1 every time.`,
                `<b>${tx("C\\psi = -\\psi")}：</b>${tx("\\psi")} 中没有会被 ${tx(name)} 保留的部分，所以暂存位每次都读出 1。`,
              )
            : L(
                `<b>${tx("C\\psi")} is neither ${tx("\\psi")} nor ${tx("-\\psi")},</b> so the scratch reads 0 with probability ${tx(`\\norm{P_+\\psi}^2 = ${f2t(p0)}`)} and 1 otherwise.`,
                `<b>${tx("C\\psi")} 既不是 ${tx("\\psi")}，也不是 ${tx("-\\psi")}，</b>所以暂存位以概率 ${tx(`\\norm{P_+\\psi}^2 = ${f2t(p0)}`)} 读出 0，否则读出 1。`,
              );
      const circuitReading = L(
        `<p class="small">Circuit reading: the branches with even ${C === "zz" ? "bit" : tx("\\pm")} parity carry probability ${f2(even)}${C === "xx" ? ` (computed after the Hadamards that turn ${tx("\\pm")} values into bits)` : ""}. Same number as ${tx("\\norm{P_+\\psi}^2")}.</p>`,
        `<p class="small">电路的读法：${C === "zz" ? "比特奇偶性" : `${tx("\\pm")} 奇偶性`}为偶的分支，概率合计为 ${f2(even)}${C === "xx" ? `（在把 ${tx("\\pm")} 值变成比特的 Hadamard 门之后计算）` : ""}，与 ${tx("\\norm{P_+\\psi}^2")} 相同。</p>`,
      );
      out.innerHTML =
        `<div class="scroll"><table class="stt"><thead><tr><th>${L("basis state", "基矢")}</th><th>${tx("\\psi")}</th><th>${tx("C\\psi")}</th><th>${tx("P_+\\psi")}</th><th>${tx("P_-\\psi")}</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td>${L("squared length", "长度的平方")}</td><td></td><td></td><td>${f2(p0)}</td><td>${f2(p1)}</td></tr></tfoot></table></div>` +
        `<p class="verdict">${verdict1}</p>${circuitReading}`;
    };
    for (const b of cs)
      on(b, "click", () => {
        C = b.dataset.c ?? "zz";
        press(cs, b);
        render();
      });
    for (const b of $$("[data-s]", root))
      on(b, "click", () => {
        psi = (b.dataset.s ?? "").split(",").map(Number);
        render();
      });
    render();
  })();

  /* ---------- Step 9: overlap counter ---------- */
  (() => {
    const root = $("#fig-overlap", doc);
    if (!root) return;
    const ov = $(".ov", root);
    const vd = $(".verdict", root);
    const NEXT: Record<string, string> = { I: "X", X: "Z", Z: "Y", Y: "I" };
    const rd = (s: string) => [...s].reverse();
    let A = rd("IIIZZ");
    let B = rd("IIIIX");
    // check: coloured by the flips it catches; error: by the flips it makes
    const chk: Record<string, string> = { X: "s", Z: "b", Y: "y", I: "" };
    const err: Record<string, string> = { X: "b", Z: "s", Y: "y", I: "" };
    const render = (focus?: [string, number]) => {
      let m = 0;
      const mk = A.map((a, i) => {
        const neg = a !== "I" && B[i] !== "I" && a !== B[i];
        if (neg) m++;
        return neg;
      });
      const cell = (row: string, l: string, i: number, cls: string) =>
        `<button type="button" class="lt ${cls}" data-row="${row}" data-i="${i}" aria-label="${L(
          `${row === "A" ? "check" : "error"} letter on qubit ${i}: ${l}`,
          `量子比特 ${i} 上的${row === "A" ? "校验" : "错误"}字母：${l}`,
        )}">${l}</button>`;
      const ord = A.map((_, i) => A.length - 1 - i);
      const each = (f: (i: number) => string) => ord.map(f).join("");
      ov.innerHTML =
        `<div class="ovr hd"><span></span>${each((i) => `<span>${L("qubit", "量子比特")} ${i}</span>`)}</div>` +
        `<div class="ovr"><span class="rl">${L("Check", "校验")} ${tx("C")}</span>${each((i) => cell("A", A[i], i, chk[A[i]]))}</div>` +
        `<div class="ovr"><span class="rl">${L("minus", "负号")}</span>${each((i) => `<span class="mk">${mk[i] ? tx("-1") : ""}</span>`)}</div>` +
        `<div class="ovr"><span class="rl">${L("Error", "错误")} ${tx("E")}</span>${each((i) => cell("B", B[i], i, err[B[i]]))}</div>`;
      const C_ = tx("C");
      const E_ = tx("E");
      vd.innerHTML =
        m % 2
          ? L(
              `<b>${tx(`m = ${m}`)}, odd, so ${tx("CE = -EC")}.</b> As an error, ${E_} flips ${C_}’s answer, so ${C_} detects it. Read as two checks, ${C_} and ${E_} can never both have definite answers.`,
              `<b>${tx(`m = ${m}`)} 是奇数，所以 ${tx("CE = -EC")}：</b>作为错误，${E_} 翻转 ${C_} 的答案，所以 ${C_} 能探测到它。若把两者都看作校验，${C_} 和 ${E_} 永远不能同时有确定的答案。`,
            )
          : L(
              `<b>${tx(`m = ${m}`)}, even, so ${tx("CE = EC")}.</b> As an error, ${E_} leaves ${C_}’s answer unchanged, so ${C_} cannot see it. Read as two checks, ${C_} and ${E_} can both be definite.`,
              `<b>${tx(`m = ${m}`)} 是偶数，所以 ${tx("CE = EC")}：</b>作为错误，${E_} 不改变 ${C_} 的答案，所以 ${C_} 探测不到它。若把两者都看作校验，${C_} 和 ${E_} 可以同时有确定的答案。`,
            );
      if (focus) {
        const nb = ov.querySelector<HTMLElement>(`[data-row="${focus[0]}"][data-i="${focus[1]}"]`);
        if (nb) nb.focus();
      }
    };
    on(ov, "click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("[data-row]");
      if (!b) return;
      const R = b.dataset.row === "A" ? A : B;
      const i = +(b.dataset.i ?? 0);
      R[i] = NEXT[R[i]];
      render([b.dataset.row ?? "A", i]);
    });
    for (const b of $$("[data-a]", root))
      on(b, "click", () => {
        A = rd(b.dataset.a ?? "");
        B = rd(b.dataset.b ?? "");
        render();
      });
    render();
  })();

  /* ---------- Step 12: CSS constructor ---------- */
  (() => {
    const root = $("#fig-css", doc);
    if (!root) return;
    const tbl = $(".mat", root);
    const ovg = $(".ovg", root);
    const out = $(".out", root);
    const keys = $$("[data-k]", root);
    const rows = (a: string[]) => a.map((r) => [...r].map(Number));
    const H7 = ["1010101", "0110011", "0001111"];
    const lat = (cyc: boolean) => {
      const Lt = makeLattice(3, 3, cyc);
      return { X: Lt.rowsX, Z: Lt.rowsZ };
    };
    const PRE: Record<string, { X: number[][]; Z: number[][] }> = {
      rep: { X: [], Z: rows(["110", "011"]) },
      c422: { X: rows(["1111"]), Z: rows(["1111"]) },
      steane: { X: rows(H7), Z: rows(H7) },
      shor: {
        X: rows(["111111000", "000111111"]),
        Z: rows(["110000000", "011000000", "000110000", "000011000", "000000110", "000000011"]),
      },
      surface: lat(false),
      toric: lat(true),
      broken: { X: rows(["110"]), Z: rows(["011"]) },
    };
    let n = 0;
    let HX: number[][] = [];
    let HZ: number[][] = [];
    let ex: number[] = [];
    let ez: number[] = [];
    const load = (k: string) => {
      const p = PRE[k];
      n = (p.X[0] || p.Z[0]).length;
      HX = p.X.map((r) => r.slice());
      HZ = p.Z.map((r) => r.slice());
      ex = new Array(n).fill(0);
      ez = new Array(n).fill(0);
    };
    const mask = (r: number[]) => r.reduce((m, v, j) => (v ? m | (1 << j) : m), 0);
    const pop = (x0: number) => {
      let x = x0 - ((x0 >>> 1) & 0x55555555);
      x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
      return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
    };
    // fewest 1s in a vector that Hd does not see and that is not a sum of rows of Hs
    const dist = (Hd: number[][], Hs: number[][]) => {
      const D = Hd.map(mask);
      const B: { v: number; p: number }[] = [];
      for (let v of Hs.map(mask)) {
        for (const b of B) if ((v >>> b.p) & 1) v ^= b.v;
        if (!v) continue;
        const p = 31 - Math.clz32(v);
        for (const b of B) if ((b.v >>> p) & 1) b.v ^= v;
        B.push({ v, p });
      }
      let best = 99;
      for (let e = 1; e < 1 << n; e++) {
        const w = pop(e);
        if (w >= best) continue;
        let ok = true;
        for (const r of D)
          if (pop(r & e) & 1) {
            ok = false;
            break;
          }
        if (!ok) continue;
        let t = e;
        for (const b of B) if ((t >>> b.p) & 1) t ^= b.v;
        if (t) best = w;
      }
      return best === 99 ? null : best;
    };
    const render = (focus?: [string, number]) => {
      const sZ = HZ.map((r) => dot(r, ex) & 1);
      const sX = HX.map((r) => dot(r, ez) & 1);
      const cols = n + 2;
      const cells = (r: number[], key: string, cls: string, lab: string) =>
        r
          .map(
            (v, j) =>
              `<td><button type="button" data-r="${key}" data-c="${j}" class="${v ? cls : ""}" aria-pressed="${!!v}" aria-label="${lab}${L(", qubit ", "，量子比特 ")}${j}">${v}</button></td>`,
          )
          .join("");
      const rowName = (i: number) => L(`row ${i}`, `第 ${i} 行`);
      let h = `<thead><tr><th scope="col">${L("qubit", "量子比特")}</th>${Array.from({ length: n }, (_, j) => `<th scope="col">${j}</th>`).join("")}<th scope="col" class="synh">${L("syn&shy;drome", "校正子")}</th></tr></thead><tbody>`;
      h += `<tr><th scope="row">${L("bit flips", "比特翻转")} ${tx("e_x")}</th>${cells(ex, "ex", "b1", L("bit flip", "比特翻转"))}<td></td></tr><tr><th scope="row">${L("sign flips", "符号翻转")} ${tx("e_z")}</th>${cells(ez, "ez", "s1", L("sign flip", "符号翻转"))}<td></td></tr>`;
      h += `<tr class="sec"><th colspan="${cols}">${L(`${tx("H_Z")}: bit-parity checks, which read ${tx("e_x")}`, `${tx("H_Z")}：比特奇偶校验，读取 ${tx("e_x")}`)}</th></tr>`;
      h += HZ.length
        ? HZ.map(
            (r, i) =>
              `<tr><th scope="row">${rowName(i)}</th>${cells(r, `z${i}`, "b1", L(`bit-parity row ${i}`, `比特奇偶校验第 ${i} 行`))}<td><span class="syn${sZ[i] ? " b" : ""}">${sZ[i]}</span></td></tr>`,
          ).join("")
        : `<tr><td colspan="${cols}" class="none">${L("none", "无")}</td></tr>`;
      h += `<tr class="sec"><th colspan="${cols}">${L(`${tx("H_X")}: phase-parity checks, which read ${tx("e_z")}`, `${tx("H_X")}：相位奇偶校验，读取 ${tx("e_z")}`)}</th></tr>`;
      h += HX.length
        ? HX.map(
            (r, i) =>
              `<tr><th scope="row">${rowName(i)}</th>${cells(r, `x${i}`, "s1", L(`phase-parity row ${i}`, `相位奇偶校验第 ${i} 行`))}<td><span class="syn${sX[i] ? " s" : ""}">${sX[i]}</span></td></tr>`,
          ).join("")
        : `<tr><td colspan="${cols}" class="none">${L("none", "无")}</td></tr>`;
      tbl.innerHTML = `${h}</tbody>`;
      let bad = 0;
      if (HX.length && HZ.length) {
        let g = `<table class="mat og"><thead><tr><th></th><th colspan="${HZ.length}" class="axl">${L(`row of ${tx("H_Z")}`, `${tx("H_Z")} 的行`)}</th></tr><tr><th class="axl">${L(`row of ${tx("H_X")}`, `${tx("H_X")} 的行`)}</th>${HZ.map((_, j) => `<th scope="col">${j}</th>`).join("")}</tr></thead><tbody>`;
        HX.forEach((r, i) => {
          g += `<tr><th scope="row">${i}</th>${HZ.map((z) => {
            const c = dot(r, z);
            if (c & 1) bad++;
            return `<td class="${c & 1 ? "odd" : c ? "ev" : ""}">${c}</td>`;
          }).join("")}</tr>`;
        });
        ovg.innerHTML = `${g}</tbody></table>`;
      } else
        ovg.innerHTML = `<p class="small">${L("Nothing to compare: one of the two matrices has no rows.", "无可比较：两个矩阵中有一个没有行。")}</p>`;
      const rX = basisOf(HX).length;
      const rZ = basisOf(HZ).length;
      const k = n - rX - rZ;
      let s = "";
      if (bad)
        s += L(
          `<p class="verdict bad"><b>Not a CSS code.</b> ${bad} ${bad === 1 ? "pair shares" : "pairs share"} an odd number of qubits (orange). Such checks anticommute, so no state gives them all definite answers, and ${tx("k")} and ${tx("d")} are undefined.</p>`,
          `<p class="verdict bad"><b>不是 CSS 码：</b>有 ${bad} 对校验共享奇数个量子比特（橙色）。这样的校验反对易，所以没有哪个态能让它们都有确定的答案，${tx("k")} 和 ${tx("d")} 也就无从谈起。</p>`,
        );
      else {
        s += L(
          `<p class="verdict"><b>Valid CSS code.</b> Every phase-parity row shares an even number of qubits with every bit-parity row.</p><p>Stored qubits: ${tx(`k = n - \\rank H_X - \\rank H_Z = ${n} - ${rX} - ${rZ} = ${k}`)}.</p>`,
          `<p class="verdict"><b>合格的 CSS 码：</b>每个相位奇偶校验行与每个比特奇偶校验行都共享偶数个量子比特。</p><p>存储的量子比特数：${tx(`k = n - \\rank H_X - \\rank H_Z = ${n} - ${rX} - ${rZ} = ${k}`)}。</p>`,
        );
        if (k > 0) {
          if (n > 20)
            s += L(
              "<p>Distance: too many qubits to search in the browser.</p>",
              "<p>码距：量子比特太多，无法在浏览器里搜索。</p>",
            );
          else {
            const dx = dist(HZ, HX) ?? 0;
            const dz = dist(HX, HZ) ?? 0;
            const code = tx(`[[${n}, ${k}, ${Math.min(dx, dz)}]]`);
            s += L(
              `<p>Fewest flips in a logical operator: ${dx} for bit flips and ${dz} for sign flips, so this is a ${code} code.</p>`,
              `<p>逻辑算符中最少的翻转数：比特翻转为 ${dx}，符号翻转为 ${dz}，所以这是一个 ${code} 码。</p>`,
            );
          }
        } else
          s += L(
            "<p>No qubit is stored, so there are no logical operators.</p>",
            "<p>没有存储任何量子比特，所以也没有逻辑算符。</p>",
          );
      }
      if (ex.includes(1) || ez.includes(1)) {
        const det = sZ.includes(1) || sX.includes(1);
        if (det) {
          const v = (x: number[]) => (x.length ? `(${x.join(", ")})` : L("\\text{none}", "\\text{无}"));
          s += L(
            `<p>Syndrome: ${tx(`s_Z = ${v(sZ)}`)}, ${tx(`s_X = ${v(sX)}`)}. The flips are detected.</p>`,
            `<p>校正子：${tx(`s_Z = ${v(sZ)}`)}，${tx(`s_X = ${v(sX)}`)}。校验探测到了这些翻转。</p>`,
          );
        } else if (!bad) {
          const lx = !inSpan(basisOf(HX), ex);
          const lz = !inSpan(basisOf(HZ), ez);
          s += L(
            `<p>No check fires. ${lx || lz ? `These flips are a logical ${lx && lz ? "bit flip and sign flip" : lx ? "bit flip" : "sign flip"}: the stored data changed unnoticed.` : "These flips equal a product of checks, so the data is unchanged."}</p>`,
            `<p>没有校验报警。${lx || lz ? `这些翻转构成一次${lx && lz ? "逻辑比特翻转，外加一次逻辑符号翻转" : lx ? "逻辑比特翻转" : "逻辑符号翻转"}：存储的数据在不知不觉中变了。` : "这些翻转等于若干校验的乘积，所以数据没有改变。"}</p>`,
          );
        }
      } else
        s += L(
          '<p class="small">Click cells in the two top rows to place bit flips and sign flips.</p>',
          '<p class="small">点击最上面两行的单元格，放置比特翻转和符号翻转。</p>',
        );
      out.innerHTML = s;
      if (focus) {
        const b = tbl.querySelector<HTMLElement>(`[data-r="${focus[0]}"][data-c="${focus[1]}"]`);
        if (b) b.focus();
      }
    };
    on(root, "click", (e) => {
      const b = (e.target as Element).closest<HTMLElement>("button");
      if (!b) return;
      if (b.dataset.k) {
        load(b.dataset.k);
        press(keys, b);
        render();
      } else if (b.dataset.r) {
        const r = b.dataset.r;
        const j = +(b.dataset.c ?? 0);
        const v = r === "ex" ? ex : r === "ez" ? ez : r[0] === "z" ? HZ[+r.slice(1)] : HX[+r.slice(1)];
        v[j] ^= 1;
        render([r, j]);
      } else if (b.dataset.e) {
        const a = b.dataset.e;
        const z = () => new Array(n).fill(0);
        if (a === "z+") HZ.push(z());
        if (a === "x+") HX.push(z());
        if (a === "z-") HZ.pop();
        if (a === "x-") HX.pop();
        if (a === "n+" && n < 20) {
          n++;
          for (const r of [ex, ez, ...HX, ...HZ]) r.push(0);
        }
        if (a === "n-" && n > 1) {
          n--;
          for (const r of [ex, ez, ...HX, ...HZ]) r.pop();
        }
        press(keys, null);
        render();
      }
    });
    load("steane");
    render();
  })();

  /* ---------- Step 14: product of two chains ---------- */
  (() => {
    const root = $("#fig-product", doc);
    if (!root) return;
    const svg = $<SVGSVGElement>("svg", root);
    const st = $(".status", root);
    const info = $(".info", root);
    let d = 3;
    let cyc = false;
    let mode = "x";
    let Lt: Lattice;
    let ex = new Uint8Array(0);
    let ez = new Uint8Array(0);
    let prev = new Set<string>();
    const build = () => {
      Lt = makeLattice(d, d, cyc);
      ex = new Uint8Array(Lt.n);
      ez = new Uint8Array(Lt.n);
      prev = new Set();
    };
    const draw = () => {
      const r = latSVG(Lt, ex, ez, { chains: true, edges: true }, prev);
      svg.setAttribute("viewBox", r.vb);
      svg.style.maxWidth = `${Math.round(r.vw * 1.45)}px`;
      svg.innerHTML = r.s;
      prev = r.lit;
      st.textContent =
        verdict(Lt, ex, ez) +
        (cyc
          ? ""
          : L(
              ` The distance is ${d}: a logical chain needs ${d} flips to cross the patch.`,
              `码距为 ${d}：一条逻辑链需要 ${d} 次翻转才能横穿这块区域。`,
            ));
    };
    bindLattice(svg, (i) => {
      (mode === "x" ? ex : ez)[i] ^= 1;
      draw();
    });
    const part = (v: number) =>
      v % 2 ? L(`check ${(v - 1) / 2}`, `校验 ${(v - 1) / 2}`) : L(`bit ${v / 2}`, `比特 ${v / 2}`);
    const hover = (t: SVGElement | null) => {
      for (const m of $$(".on.cm", svg)) m.classList.remove("on");
      if (!t) {
        info.textContent = L(
          "Point at any qubit or check to see the pair it comes from.",
          "指向任意一个量子比特或校验，可以看到它来自哪一对。",
        );
        return;
      }
      const x = +(t.dataset.x ?? 0);
      const y = +(t.dataset.y ?? 0);
      const kind =
        t.dataset.q !== undefined
          ? L("qubit", "量子比特")
          : t.dataset.k === "zc"
            ? L("bit-parity check", "比特奇偶校验")
            : L("phase-parity check", "相位奇偶校验");
      const a = svg.querySelector(`[data-cx="${x}"]`);
      const b = svg.querySelector(`[data-cy="${y}"]`);
      if (a) a.classList.add("on");
      if (b) b.classList.add("on");
      info.innerHTML = L(
        `This ${kind} is ${part(x)} of chain 1 ${tx("\\times")} ${part(y)} of chain 2.`,
        `这个${kind}是链 1 的${part(x)} ${tx("\\times")} 链 2 的${part(y)}。`,
      );
    };
    on(svg, "pointerover", (e) => hover((e.target as Element).closest<SVGElement>("[data-x]")));
    on(svg, "focusin", (e) => hover((e.target as Element).closest<SVGElement>("[data-x]")));
    on(svg, "pointerleave", () => hover(null));
    const ds = $$("[data-d]", root);
    const cs = $$("[data-cyc]", root);
    const ms = $$("[data-mode]", root);
    for (const b of ds)
      on(b, "click", () => {
        d = +(b.dataset.d ?? 3);
        press(ds, b);
        build();
        draw();
      });
    for (const b of cs)
      on(b, "click", () => {
        cyc = b.dataset.cyc === "1";
        press(cs, b);
        build();
        draw();
      });
    for (const b of ms)
      on(b, "click", () => {
        mode = b.dataset.mode ?? "x";
        press(ms, b);
      });
    on($("[data-act=lx]", root), "click", () => {
      const x0 = 2 * Math.floor(d / 2);
      Lt.Q.forEach((q, i) => {
        if (q.x === x0 && q.y % 2 === 0) ex[i] ^= 1;
      });
      draw();
    });
    on($("[data-act=lz]", root), "click", () => {
      const y0 = 2 * Math.floor(d / 2);
      Lt.Q.forEach((q, i) => {
        if (q.y === y0 && q.x % 2 === 0) ez[i] ^= 1;
      });
      draw();
    });
    on($("[data-act=clear]", root), "click", () => {
      build();
      draw();
    });
    build();
    draw();
  })();

  /* ---------- layout: side notes in the right margin from 1400px ---------- */
  (() => {
    const notes = $$(":scope>aside.note", doc);
    const mq = matchMedia("(min-width: 1400px)");
    // each note sits level with the paragraph it follows, and below the previous note
    const place = () => {
      const isOn = mq.matches && notes.length > 0;
      doc.classList.toggle("margins", isOn);
      if (!isOn) {
        for (const nt of notes) nt.style.top = "";
        doc.style.minHeight = "";
        return;
      }
      let prevBottom = -1e9;
      for (const nt of notes) {
        let a = nt.previousElementSibling as HTMLElement | null;
        while (a?.matches("aside.note")) a = a.previousElementSibling as HTMLElement | null;
        const t = Math.max(a ? a.offsetTop : 0, prevBottom + 16);
        nt.style.top = `${t}px`;
        prevBottom = t + nt.offsetHeight;
      }
      doc.style.minHeight = `${Math.ceil(prevBottom)}px`;
    };
    let raf = 0;
    const later = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          place();
        });
      env.rafs.push(raf);
    };
    on(mq, "change", place);
    observe(new ResizeObserver(later)).observe(doc);
    if (document.fonts) document.fonts.ready.then(() => !signal.aborted && later());
    on(window, "load", later);
    place();
  })();
}
