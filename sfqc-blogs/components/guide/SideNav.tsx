"use client";
// The contents list left of the text from 1100px: sticky, it marks the section being read and keeps it in view.
import { useEffect, useRef, useState } from "react";
import type { TocItem } from "@/lib/guide/build";
import { type Lang, T } from "@/lib/guide/i18n";
import { LangSwitch, ThemeSwitch } from "./Switches";

const link =
  "flex gap-[8px] rounded-[6px] px-[10px] no-underline hover:bg-fig hover:text-ink " +
  "aria-[current=location]:rounded-[0_6px_6px_0] aria-[current=location]:bg-fig aria-[current=location]:text-ink " +
  "aria-[current=location]:shadow-[inset_3px_0_0_var(--ink)]";

export function SideNav({ lang, items }: { lang: Lang; items: TocItem[] }) {
  const t = T[lang];
  const nav = useRef<HTMLElement>(null);
  const [cur, setCur] = useState(-1);

  // the current section: the last heading above 30% of the window
  useEffect(() => {
    const side = nav.current;
    if (!side) return;
    const hs = items.map((it) => document.getElementById(it.id));
    const upd = () => {
      if (!side.offsetParent) return;
      const y = innerHeight * 0.3;
      let k = -1;
      hs.forEach((h, i) => {
        if (h && h.getBoundingClientRect().top < y) k = i;
      });
      setCur(k);
    };
    let raf = 0;
    const onScroll = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          upd();
        });
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", upd);
    upd();
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", upd);
      cancelAnimationFrame(raf);
    };
  }, [items]);

  // keep the marked entry in view inside the list
  useEffect(() => {
    const side = nav.current;
    if (!side || cur < 0) return;
    const a = side.querySelectorAll("a")[cur];
    if (a.offsetTop < side.scrollTop + 40 || a.offsetTop + a.offsetHeight > side.scrollTop + side.clientHeight - 110)
      side.scrollTop = a.offsetTop - side.clientHeight / 2;
  }, [cur]);

  return (
    <nav
      ref={nav}
      aria-label={t.contents}
      className="side sticky top-0 hidden max-h-screen self-start overflow-y-auto overscroll-contain pt-[30px] pr-[6px] pb-[32px] text-[14px] leading-[1.3] [scrollbar-width:thin] wide:block 2xl:text-[15px]"
    >
      <p className="mt-0 mr-0 mb-[8px] ml-[10px] font-sans text-[11.5px] font-bold uppercase leading-[1.2] tracking-[.09em] text-mute">
        {t.contents}
      </p>
      <ol className="m-0 list-none p-0">
        {items.map((it, i) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              aria-current={i === cur ? "location" : undefined}
              className={`${link} ${it.kind === "pt" ? `font-bold text-ink ${i ? "mt-[12px]" : ""}` : "text-mute"} ${it.kind === "sub" ? "py-[3px]" : "py-[5px]"}`}
            >
              {it.kind === "pt" ? (
                it.label
              ) : (
                <>
                  <span className="min-w-[1.6em] flex-none text-right font-mono text-[12.5px] font-medium leading-[1.45]">
                    {it.n ?? ""}
                  </span>
                  <span>{it.label}</span>
                </>
              )}
            </a>
          </li>
        ))}
      </ol>
      <div className="sticky bottom-[-32px] mt-[18px] bg-bg px-[10px] pt-[12px] pb-[32px]">
        <ThemeSwitch lang={lang} />
        <LangSwitch lang={lang} variant="side" />
      </div>
    </nav>
  );
}
