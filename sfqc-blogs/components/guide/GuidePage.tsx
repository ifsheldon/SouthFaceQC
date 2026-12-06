// One language of the guide: hero, top bar (below 1100px), contents list (from 1100px), the document and the footer.
// The document's HTML is generated at build time from content/guide (lib/guide/build.ts); GuideRuntime makes its
// figures interactive in the browser.
import type { Guide } from "@/lib/guide/build";
import { notoSubsetHref } from "@/lib/guide/get";
import { type Lang, T } from "@/lib/guide/i18n";
import { GuideRuntime } from "./GuideRuntime";
import { SideNav } from "./SideNav";
import { LangSwitch, ThemeSwitch } from "./Switches";

function Hero({ g }: { g: Guide }) {
  return (
    <header className="hero bg-band px-[max(5vw,16px)] pt-[clamp(28px,4vw,56px)] pb-[20px] text-white">
      <div className="mx-auto max-w-[1240px] wide:max-w-[calc(var(--tw)+var(--g1)+1000px)] margin:max-w-[calc(var(--tw)+var(--g1)+var(--col)+var(--g2)+var(--nw))]">
        <div className="mb-[clamp(16px,2.4vw,28px)] grid gap-[14px] hero:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] hero:items-end hero:gap-x-[clamp(28px,4vw,64px)]">
          <div className="hero-title">
            <h1
              className="m-0 text-[clamp(34px,5.2vw,52px)] 2xl:text-[60px] [:lang(zh)_&]:tracking-[.02em]"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: generated at build time from our own content
              dangerouslySetInnerHTML={{ __html: g.h1 }}
            />
            <LangSwitch lang={g.lang} variant="hero" />
          </div>
          <p
            className="lead m-0 text-[17px] text-[#e6ebfa] xl:text-[19px] 2xl:text-[20.5px]"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: generated at build time from our own content
            dangerouslySetInnerHTML={{ __html: g.lead }}
          />
        </div>
        <figure
          className="hero-fig hero-mtn"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: the mountain drawing, generated at build time
          dangerouslySetInnerHTML={{ __html: g.heroFigure }}
        />
      </div>
    </header>
  );
}

function TopNav({ lang }: { lang: Lang }) {
  const t = T[lang];
  const P = t.parts;
  const links: [string, string][] = [
    ["intro", t.intro],
    ["start", t.start],
    ["part-1", `1 ${P["part-1"]}`],
    ["part-2", `2 ${P["part-2"]}`],
    ["part-3", `3 ${P["part-3"]}`],
    ["part-4", `4 ${P["part-4"]}`],
    ["glossary", t.glossary],
    ["references", t.references],
  ];
  return (
    <nav
      aria-label={t.sections}
      className="toc border-b border-line bg-bg hero:sticky hero:top-0 hero:z-[5] wide:hidden"
    >
      <div className="mx-auto flex max-w-[1240px] gap-[4px] overflow-x-auto px-[max(5vw,16px)] py-[8px]">
        {links.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="flex-none whitespace-nowrap rounded-[8px] px-[12px] py-[10px] text-[15px] font-medium no-underline hover:bg-fig"
          >
            {label}
          </a>
        ))}
        <ThemeSwitch lang={lang} className="ml-auto" />
        <LangSwitch lang={lang} variant="top" />
      </div>
    </nav>
  );
}

export function GuidePage({ g }: { g: Guide }) {
  const t = T[g.lang];
  return (
    <>
      {g.need && <link rel="stylesheet" href={notoSubsetHref(g.need)} precedence="default" />}
      <Hero g={g} />
      <TopNav lang={g.lang} />
      <div className="wide:mx-auto wide:grid wide:max-w-[calc(var(--tw)+var(--g1)+1000px+64px)] wide:grid-cols-[var(--tw)_minmax(0,1fr)] wide:gap-x-[var(--g1)] wide:px-[32px] margin:max-w-[calc(var(--tw)+var(--g1)+var(--col)+var(--g2)+var(--nw)+64px)] margin:grid-cols-[var(--tw)_calc(var(--col)+var(--g2)+var(--nw))]">
        <SideNav lang={g.lang} items={g.toc} />
        <main
          className="doc"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: generated at build time from our own content
          dangerouslySetInnerHTML={{ __html: g.body }}
        />
      </div>
      <footer className="border-t border-line px-[max(5vw,16px)] pt-[18px] pb-[40px] text-center text-[14px] text-mute">
        <p>{t.foot}</p>
      </footer>
      <GuideRuntime lang={g.lang} />
    </>
  );
}
