import type { Metadata } from "next";
import { GuidePage } from "@/components/guide/GuidePage";
import { getGuide } from "@/lib/guide/get";
import { T } from "@/lib/guide/i18n";

export const metadata: Metadata = {
  title: T.en.title,
  description: T.en.description,
  alternates: { languages: { en: "/", "zh-Hans": "/zh" } },
};

export default async function Page() {
  return <GuidePage g={await getGuide("en")} />;
}
