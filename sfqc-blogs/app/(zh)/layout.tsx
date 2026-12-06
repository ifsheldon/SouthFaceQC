import { GuideHtml } from "@/components/guide/GuideHtml";

export default function ChineseLayout({ children }: { children: React.ReactNode }) {
  return <GuideHtml lang="zh">{children}</GuideHtml>;
}
