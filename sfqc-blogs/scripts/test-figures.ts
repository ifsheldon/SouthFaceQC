// Drives every interactive figure, the switches and the in-page links of the running site, in both languages,
// and fails on any console error or warning (hydration mismatches included).
//
//   bun run build && bun run start -p 3123 &
//   SITE=http://localhost:3123 bun run guide:test
//
// With GUIDE_REF=/path/to/reference/index.html it also runs the same figure script on that single-file build of the
// guide and checks that both give the same text and the same figure pictures, step by step.
import fs from "node:fs";
import path from "node:path";
import pixelmatch from "pixelmatch";
import { type Browser, chromium, type Page } from "playwright";
import { PNG } from "pngjs";

const SITE = process.env.SITE ?? "http://localhost:3123";
const REF = process.env.GUIDE_REF;
const OUT = process.env.OUT ?? path.join(process.cwd(), ".compare", "figures");
fs.mkdirSync(OUT, { recursive: true });

type Lang = "en" | "zh";
let failures = 0;
const fail = (...a: unknown[]) => {
  failures++;
  console.log("FAIL", ...a);
};

async function open(b: Browser, url: string, lang: Lang, width = 1280) {
  const page = await b.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  const errs: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errs.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => errs.push(`pageerror: ${e.message}`));
  page.on("requestfailed", (q) => errs.push(`requestfailed: ${q.url()}`));
  await page.addInitScript((l) => {
    try {
      if (!sessionStorage.getItem("guide-test")) {
        sessionStorage.setItem("guide-test", "1");
        localStorage.setItem("css-page-lang", l);
        localStorage.setItem("css-page-theme", "light");
      }
    } catch {}
  }, lang);
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return { page, errs };
}

/** The figure script of the original test.js: returns the text each step shows, and a picture of each figure. */
async function drive(page: Page, tag: string) {
  const log: string[] = [];
  const shots: string[] = [];
  const L = (...a: unknown[]) => log.push(a.map(String).join(" "));
  const txt = async (s: string) =>
    (
      await page
        .locator(s)
        .first()
        .evaluate((el) => {
          const c = el.cloneNode(true) as HTMLElement;
          for (const n of c.querySelectorAll(".katex-html,annotation")) n.remove();
          return c.textContent ?? "";
        })
    )
      .replace(/\s+/g, " ")
      .trim();
  const shot = async (sel: string, name: string) => {
    const f = path.join(OUT, `${tag}-${name}.png`);
    await page.locator(sel).screenshot({ path: f, animations: "disabled" }); // finished state of the pulses
    shots.push(name);
  };
  const click = (s: string) => page.click(s);

  for (const p of ["0.6,0,0,0.8", "0,1,0,0"]) {
    await click(`#fig-parity [data-p="${p}"]`);
    await click("#fig-parity [data-act=read]");
    L("parity", p, "|", await txt("#fig-parity .out"), "|", await txt("#fig-parity .res"));
  }
  await shot("#fig-parity", "parity");
  // an entangled state: the reading is random, so only the figure's text before reading is compared
  await click('#fig-parity [data-p="0.6,0.8,0,0"]');
  L("parity 0.6,0.8,0,0 |", await txt("#fig-parity .out"));
  await click("#fig-parity [data-act=read]");
  L("~parity read", await txt("#fig-parity .res"));

  for (const [i, name] of [
    ["0", "q1"],
    ["1", "q1q2"],
    ["2", "all"],
    ["0", "q2q3"],
  ]) {
    await click(`#fig-rep [data-i="${i}"]`);
    L("rep", name, await txt("#fig-rep .out"), "| row", await page.locator("#rep-table tr.hl").getAttribute("data-s"));
  }
  await shot("#fig-rep", "rep");

  await click("#fig-disc [data-act=one]");
  await click("#fig-disc [data-act=many]");
  L("~disc", await txt("#fig-disc .out"));
  await shot("#fig-disc .out", "disc"); // the shots are random; only their layout is compared

  for (const a of ["z", "x", "h"]) {
    await click(`#fig-basis [data-act=${a}]`);
    L("basis", a, await txt("#fig-basis .out"));
  }
  await shot("#fig-basis", "basis");

  for (let i = 0; i < 5; i++) {
    await shot("#fig-two", `two${i}`);
    if (i < 4) await click("#fig-two [data-act=next]");
  }
  for (const c of ["zz", "xx"])
    for (const s of ["0.6,0,0,0.8", "0,0.70710678,0.70710678,0", "0.5,0.5,0.5,0.5"]) {
      await click(`#fig-two [data-c=${c}]`);
      await click(`#fig-two [data-s="${s}"]`);
      L("two", c, s, "|", await txt("#fig-two .out .verdict"), "|", await txt("#fig-two .out .small"));
    }

  for (const btn of await page.locator("#fig-overlap [data-a]").all()) {
    await btn.click();
    L("overlap", await btn.textContent(), "|", await txt("#fig-overlap .verdict"));
  }
  await page.locator('#fig-overlap [data-row=B][data-i="1"]').click();
  L("overlap after click", await txt("#fig-overlap .verdict"));
  await shot("#fig-overlap", "overlap");

  for (const k of ["rep", "c422", "steane", "shor", "surface", "toric", "broken"]) {
    await click(`#fig-css [data-k=${k}]`);
    L("css", k, "|", await txt("#fig-css .out"));
  }
  await click("#fig-css [data-k=steane]");
  await page.locator('#fig-css [data-r=ex][data-c="4"]').click();
  L("css steane flip q5", await txt("#fig-css .out"));
  await shot("#fig-css", "css");

  for (const cyc of ["0", "1"])
    for (const d of ["2", "3", "4", "5"]) {
      await click(`#fig-product [data-cyc="${cyc}"]`);
      await click(`#fig-product [data-d="${d}"]`);
      await click("#fig-product [data-act=lx]");
      const a = await txt("#fig-product .status");
      await click("#fig-product [data-act=clear]");
      await click("#fig-product [data-act=lz]");
      const z = await txt("#fig-product .status");
      L(
        "product cyc",
        cyc,
        "d",
        d,
        "| lx:",
        a,
        "| lz:",
        z,
        "| qubits",
        await page.locator("#fig-product [data-q]").count(),
      );
      await click("#fig-product [data-act=clear]");
    }
  await click('#fig-product [data-cyc="0"]');
  await click('#fig-product [data-d="3"]');
  await page.locator("#fig-product [data-q]").nth(4).hover();
  L("product hover", await txt("#fig-product .info"));
  await page.locator("#fig-product [data-q]").nth(4).click();
  await shot("#fig-product", "product");
  await click('#fig-product [data-cyc="1"]');
  await page.locator("#fig-product [data-q]").nth(0).click();
  await shot("#fig-product", "product-cyc");
  await shot("#fig-map", "map");

  // the side notes' own figures: the encoding circuit, and the four frames of the H rewrite
  L("note enc gates", await page.locator(".note .enc svg *").count());
  await shot(".note .enc", "enc");
  for (let i = 0; i < 4; i++) {
    L("xform", i, await txt(".note .xform [data-f]:not([hidden])"));
    await shot(".note .xform", `xform${i}`);
    if (i < 3) await click(".note .xform [data-act=next]");
  }
  await click(".note .xform [data-act=prev]");
  L("xform back", await txt(".note .xform [data-f]:not([hidden])"));
  return { log, shots };
}

function same(a: string, b: string, out: string) {
  const A = PNG.sync.read(fs.readFileSync(a));
  const B = PNG.sync.read(fs.readFileSync(b));
  if (A.width !== B.width || A.height !== B.height) return `size ${A.width}x${A.height} vs ${B.width}x${B.height}`;
  const D = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, B.data, D.data, A.width, A.height, { threshold: 0.1 });
  if (n) fs.writeFileSync(out, PNG.sync.write(D));
  return n > 30 ? `${n} pixels differ` : "";
}

async function links(page: Page) {
  return page.evaluate(() => {
    const a = [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
    const bad = a.filter((x) => !document.getElementById(decodeURIComponent(x.hash.slice(1)))).map((x) => x.hash);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    return { links: a.length, bad, dup, gloss: document.querySelectorAll(".gback").length };
  });
}

/** The language and theme switches: a language switch loads the other page and keeps the reader's place. */
async function switches(b: Browser) {
  const { page: p, errs } = await open(b, SITE, "en", 1440);
  const st = () =>
    p.evaluate(() => ({
      path: location.pathname,
      lang: document.documentElement.lang,
      pressed: [...document.querySelectorAll<HTMLElement>("button[data-lang][aria-pressed=true]")]
        .map((x) => x.dataset.lang)
        .join(","),
      stored: localStorage.getItem("css-page-lang"),
    }));
  const top = () => p.evaluate(() => Math.round(document.getElementById("step-9")?.getBoundingClientRect().top ?? NaN));
  await p.evaluate(() => document.getElementById("step-9")?.scrollIntoView());
  await p.waitForTimeout(400);
  const before = await top();
  await Promise.all([p.waitForURL(/\/zh$/), p.click("nav.side button[data-lang=zh]")]);
  await p.waitForTimeout(800);
  const s1 = await st();
  const after = await top();
  console.log("to zh", JSON.stringify(s1), "step-9 top before/after", before, after);
  if (s1.path !== "/zh" || s1.lang !== "zh-Hans" || s1.pressed !== "zh,zh,zh" || s1.stored !== "zh")
    fail("switch to zh", s1);
  if (Math.abs(before - after) > 2) fail("place not kept", before, after);
  const cur = await p.evaluate(() => document.querySelector("nav.side a[aria-current]")?.getAttribute("href"));
  if (cur !== "#step-9") fail("contents list marks", cur);

  // a saved Chinese choice sends / to /zh
  await p.goto(SITE);
  await p.waitForURL(/\/zh$/);
  console.log("/ with zh saved ->", new URL(p.url()).pathname);

  await p.click("nav.side button[data-th=dark]");
  const th = await p.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("css-page-theme")]);
  if (th.join() !== "dark,dark") fail("dark theme", th);
  await p.reload();
  await p.waitForTimeout(300);
  const th2 = await p.evaluate(() => [
    document.documentElement.dataset.theme,
    getComputedStyle(document.body).backgroundColor,
  ]);
  console.log("after reload, theme", th2.join(" "));
  if (th2[0] !== "dark") fail("theme not kept", th2);
  await p.click("nav.side button[data-th=light]");

  await p.evaluate(() => scrollTo(0, 0));
  await Promise.all([p.waitForURL((u) => u.pathname === "/"), p.click(".hero button[data-lang=en]")]);
  await p.waitForTimeout(400);
  const s2 = await st();
  console.log("hero switch", JSON.stringify(s2));
  if (s2.path !== "/" || s2.stored !== "en") fail("hero switch to en", s2);
  await p.click('#fig-rep [data-i="1"]');
  console.log(
    "rep after switches:",
    ((await p.locator("#fig-rep .out").textContent()) ?? "").slice(0, 50).replace(/\s+/g, " "),
  );

  // narrow window: the top bar's switches
  await p.setViewportSize({ width: 800, height: 900 });
  await Promise.all([p.waitForURL(/\/zh$/), p.click("nav.toc button[data-lang=zh]")]);
  console.log("top bar switch ->", new URL(p.url()).pathname);

  // a reader with nothing saved gets English
  const q = await b.newPage({ locale: "zh-CN" });
  await q.goto(SITE);
  await q.waitForTimeout(300);
  const d = await q.evaluate(() => document.documentElement.lang);
  console.log("zh browser, nothing saved ->", d);
  if (d !== "en") fail("default language", d);
  if (errs.length) fail("console", errs);
  await p.close();
  await q.close();
}

/** Side notes leave the text column from 1400px and must not overlap anything. */
async function margins(b: Browser) {
  for (const w of [1100, 1399, 1400, 1800, 2576]) {
    const { page: p } = await open(b, SITE, "en", w);
    const r = await p.evaluate(() => {
      const R = (e: Element) => e.getBoundingClientRect();
      const notes = [...document.querySelectorAll(".doc>aside.note")].map(R);
      const others = [...document.querySelectorAll(".doc>*:not(aside.note)")];
      const hits: string[] = [];
      for (const n of notes)
        for (const o of others) {
          const q = R(o);
          if (q.right > n.left + 1 && q.left < n.right - 1 && q.bottom > n.top + 1 && q.top < n.bottom - 1)
            hits.push((o.id || `${o.tagName}.${o.className}`).slice(0, 30));
        }
      return {
        sw: document.documentElement.scrollWidth,
        margins: document.querySelector(".doc")?.classList.contains("margins"),
        hits: [...new Set(hits)],
        doc: Math.round(R(document.querySelector(".doc") as Element).width),
      };
    });
    console.log("width", w, JSON.stringify(r));
    if (r.hits.length || r.sw > w || r.margins !== w >= 1400) fail("margins at", w, r);
    await p.close();
  }
}

const b = await chromium.launch();
for (const lang of ["en", "zh"] as Lang[]) {
  const url = `${SITE}${lang === "zh" ? "/zh" : "/"}`;
  const { page, errs } = await open(b, url, lang);
  const mine = await drive(page, `${lang}-site`);
  console.log(`\n${lang}:`);
  for (const l of mine.log) console.log("  ", l);
  const lk = await links(page);
  console.log("   links", JSON.stringify(lk));
  if (lk.bad.length || lk.dup.length) fail("links", lk);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(400);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  if (sw > 375) fail("page wider than a phone", sw);
  if (errs.length) fail(lang, "console", errs);
  await page.close();

  if (REF) {
    const { page: rp } = await open(b, `file://${REF}`, lang);
    const ref = await drive(rp, `${lang}-ref`);
    await rp.close();
    let diffs = 0;
    ref.log.forEach((l, i) => {
      // lines marked ~ show random outcomes
      if (l !== mine.log[i] && !l.startsWith("~")) {
        diffs++;
        fail(`${lang} text differs\n     ref:  ${l}\n     site: ${mine.log[i]}`);
      }
    });
    for (const s of ref.shots) {
      if (s === "disc") continue;
      const r = same(
        path.join(OUT, `${lang}-ref-${s}.png`),
        path.join(OUT, `${lang}-site-${s}.png`),
        path.join(OUT, `${lang}-diff-${s}.png`),
      );
      if (r) {
        diffs++;
        fail(lang, s, r);
      }
    }
    console.log(
      `   same as the reference: ${diffs ? `no, ${diffs} differences` : `yes (${ref.log.length} steps, ${ref.shots.length - 1} pictures)`}`,
    );
  }
}
await switches(b);
await margins(b);
await b.close();
console.log(failures ? `\n${failures} failures` : "\nall good");
process.exit(failures ? 1 : 0);
