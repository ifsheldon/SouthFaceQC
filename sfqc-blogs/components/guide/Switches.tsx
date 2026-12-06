"use client";
// Light / Dark and English / 中文 switches. Each appears in several places (top bar, under the contents list,
// under the title), and every copy shows the same state.
import { useSyncExternalStore } from "react";
import { LANG_KEY, LANG_PATH, type Lang, T, THEME_KEY } from "@/lib/guide/i18n";

const group = "flex-none self-center overflow-hidden rounded-[8px] border";
const shape =
  "min-h-[34px] rounded-none border-0 bg-transparent px-[14px] py-[4px] font-sans text-[13.5px] font-medium leading-[1.2] [&+&]:border-l";
const item = `${shape} text-mute [&+&]:border-line hover:bg-fig hover:text-ink aria-pressed:bg-ink aria-pressed:text-bg aria-pressed:hover:bg-ink aria-pressed:hover:text-bg`;

// ---------- colour theme ----------
type Theme = "light" | "dark";
const DARK = "(prefers-color-scheme: dark)";
const THEME_EVENT = "guide-theme";
function subscribeTheme(cb: () => void) {
  const mq = matchMedia(DARK);
  mq.addEventListener("change", cb);
  window.addEventListener(THEME_EVENT, cb);
  return () => {
    mq.removeEventListener("change", cb);
    window.removeEventListener(THEME_EVENT, cb);
  };
}
const currentTheme = (): Theme =>
  (document.documentElement.dataset.theme as Theme | undefined) ?? (matchMedia(DARK).matches ? "dark" : "light");

export function ThemeSwitch({ lang, className = "" }: { lang: Lang; className?: string }) {
  const t = T[lang];
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => null);
  const pick = (th: Theme) => {
    document.documentElement.dataset.theme = th;
    try {
      localStorage.setItem(THEME_KEY, th);
    } catch {}
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a legend and its own box; a labelled group says the same
    <div className={`inline-flex ${group} border-line bg-bg ${className}`} role="group" aria-label={t.theme}>
      {(["light", "dark"] as const).map((th) => (
        <button
          key={th}
          type="button"
          data-th={th}
          aria-pressed={theme === th}
          className={item}
          onClick={() => pick(th)}
        >
          {th === "light" ? t.light : t.dark}
        </button>
      ))}
    </div>
  );
}

// ---------- language ----------
/** where the reader is: the last heading above 30% of the window, and how far from the top it sits */
export const SPOT_KEY = "guide-spot";
function spot() {
  let best: { id: string; top: number } | null = null;
  for (const h of document.querySelectorAll<HTMLElement>(".doc h2[id], .doc h3[id], .doc .anchor[id]")) {
    const top = h.getBoundingClientRect().top;
    if (top < innerHeight * 0.3) best = { id: h.id, top };
  }
  return best;
}

const LANG_NAMES: [Lang, string][] = [
  ["en", "English"],
  ["zh", "中文"],
];
// under the title, on the dark band
const heroItem =
  `${shape} text-[#cfd8f3] [&+&]:border-[rgba(230,235,250,.38)] hover:bg-[rgba(255,255,255,.1)] hover:text-white ` +
  "aria-pressed:bg-[#e6ebfa] aria-pressed:text-[#0b1f4b] aria-pressed:hover:bg-[#e6ebfa] aria-pressed:hover:text-[#0b1f4b]";

export function LangSwitch({ lang, variant }: { lang: Lang; variant: "hero" | "side" | "top" }) {
  const go = (to: Lang) => {
    try {
      localStorage.setItem(LANG_KEY, to);
    } catch {}
    if (to === lang) return;
    // the other language opens at the same section, at the same height on the screen
    try {
      const s = spot();
      sessionStorage.setItem(SPOT_KEY, JSON.stringify(s ?? { y: scrollY }));
    } catch {}
    location.assign(LANG_PATH[to]);
  };
  const box =
    variant === "hero"
      ? "inline-flex mt-[20px] border-[rgba(230,235,250,.38)] bg-transparent"
      : variant === "side"
        ? "flex mt-[8px] w-max border-line bg-bg"
        : "inline-flex ml-[8px] border-line bg-bg";
  return (
    // biome-ignore lint/a11y/useSemanticElements: as for the theme switch
    <div className={`${group} ${box}`} role="group" aria-label="Language / 语言">
      {LANG_NAMES.map(([l, name]) => (
        <button
          key={l}
          type="button"
          data-lang={l}
          lang={l}
          aria-pressed={l === lang}
          className={variant === "hero" ? heroItem : item}
          onClick={() => go(l)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
