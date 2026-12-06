import type { ReactNode } from "react";
import { fontVariables } from "@/app/fonts";
import { LANG_KEY, LANG_PATH, type Lang, THEME_KEY } from "@/lib/guide/i18n";
import "@/app/globals.css";

/** Runs in <head> before anything is drawn: applies the saved colour theme, and on the English page sends a
 * reader who chose Chinese to the Chinese page (English is the default; the choice is remembered). */
const headScript = (lang: Lang) =>
  `(function(){var r=document.documentElement,t,l;try{t=localStorage.getItem(${JSON.stringify(THEME_KEY)});l=localStorage.getItem(${JSON.stringify(LANG_KEY)})}catch(e){}` +
  `if(t==="light"||t==="dark")r.dataset.theme=t;` +
  (lang === "en"
    ? `if(l==="zh")location.replace(${JSON.stringify(LANG_PATH.zh)}+location.search+location.hash);`
    : "") +
  "})()";

/** The <html> element of one language. Each language has its own root layout, so the page's lang is right
 * from the first byte; switching language loads the other page. */
export function GuideHtml({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang === "zh" ? "zh-Hans" : "en"} className={fontVariables} suppressHydrationWarning>
      {/* biome-ignore lint/style/noHeadElement: a root layout of the App Router writes its own head */}
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed script, built from constants */}
        <script dangerouslySetInnerHTML={{ __html: headScript(lang) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Chinese text: Google serves Noto Sans SC in small slices, so a page only loads the characters it shows */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
