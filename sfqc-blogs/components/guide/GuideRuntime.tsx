"use client";
import { useEffect } from "react";
import type { Lang } from "@/lib/guide/i18n";
import { mountGuide } from "@/lib/guide/runtime";
import { SPOT_KEY } from "./Switches";

type Spot = { id?: string; top?: number; y?: number };
let spotRead = false;
let spotSaved: Spot | null = null;
/** The place saved by a language switch, read once per page load (effects may run twice in development). */
function takeSpot() {
  if (!spotRead) {
    spotRead = true;
    try {
      spotSaved = JSON.parse(sessionStorage.getItem(SPOT_KEY) ?? "null");
      sessionStorage.removeItem(SPOT_KEY);
    } catch {}
  }
  return spotSaved;
}

/** Starts the interactive figures and the side-note layout, and after a language switch puts the reader
 * back at the section they were reading. Renders nothing. */
export function GuideRuntime({ lang }: { lang: Lang }) {
  useEffect(() => {
    const doc = document.querySelector<HTMLElement>("main.doc");
    if (!doc) return;
    return mountGuide(lang, doc);
  }, [lang]);

  useEffect(() => {
    const spot = takeSpot();
    if (!spot) return;
    const back = () => {
      const h = spot.id ? document.getElementById(spot.id) : null;
      if (h) scrollTo({ top: scrollY + h.getBoundingClientRect().top - (spot.top ?? 0), behavior: "instant" });
      else if (spot.y !== undefined) scrollTo({ top: spot.y, behavior: "instant" });
    };
    back();
    // The page keeps changing height for a moment (web fonts, figures, side notes), so put the heading back each
    // time it does, until the reader takes over or things have long settled.
    let done = false;
    const ro = new ResizeObserver(() => {
      if (!done) back();
    });
    const off = new AbortController();
    const stop = () => {
      done = true;
      ro.disconnect();
      off.abort();
    };
    const main = document.querySelector("main.doc");
    if (main) ro.observe(main);
    for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"])
      addEventListener(ev, stop, { passive: true, signal: off.signal });
    document.fonts?.ready.then(() => requestAnimationFrame(() => !done && back()));
    const t = setTimeout(stop, 5000);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, []);

  return null;
}
