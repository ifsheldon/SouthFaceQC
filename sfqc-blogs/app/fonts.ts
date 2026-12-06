// The guide's Latin type, self-hosted by next/font. The weights are the ones the design uses, so text that asks
// for another weight renders as before (for example the hero subtitle asks Red Hat Display for 500 and gets 700).
// next/font's generated fallback face is turned off: it would sit before Noto Sans in the stacks of app/guide.css.
import { Red_Hat_Display, Red_Hat_Mono, Red_Hat_Text } from "next/font/google";

const text = Red_Hat_Text({
  weight: ["400", "500", "700"],
  style: ["normal", "italic"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-rh-text",
  display: "swap",
  adjustFontFallback: false, // a glyph Red Hat lacks must come from Noto Sans (next in the stack), not a metric-matched Arial
});
const display = Red_Hat_Display({
  weight: ["700"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-rh-display",
  display: "swap",
  adjustFontFallback: false, // a glyph Red Hat lacks must come from Noto Sans (next in the stack), not a metric-matched Arial
});
const mono = Red_Hat_Mono({
  weight: ["400", "600"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-rh-mono",
  display: "swap",
  adjustFontFallback: false, // a glyph Red Hat lacks must come from Noto Sans (next in the stack), not a metric-matched Arial
});

export const fontVariables = `${text.variable} ${display.variable} ${mono.variable}`;
