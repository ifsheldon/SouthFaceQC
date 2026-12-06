import { cacheLife } from "next/cache";
import { buildGuide, type Guide } from "./build";
import type { Lang } from "./i18n";

/** One language of the guide, built once per build and reused by every page that shows it. */
export async function getGuide(lang: Lang): Promise<Guide> {
  "use cache";
  cacheLife("max"); // the content only changes with a new build
  return buildGuide(lang);
}

/** Google Fonts subset with just the glyphs that the Red Hat fonts lack (Greek letters, ⊗, ⟩, subscripts). */
export const notoSubsetHref = (need: string) =>
  `https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;700&family=Noto+Sans+Math&text=${encodeURIComponent(need)}&display=swap`;
