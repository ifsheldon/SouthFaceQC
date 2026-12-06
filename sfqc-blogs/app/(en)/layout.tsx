import { GuideHtml } from "@/components/guide/GuideHtml";

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <GuideHtml lang="en">{children}</GuideHtml>;
}
