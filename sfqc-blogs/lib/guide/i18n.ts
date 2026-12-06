// Words of the page chrome (contents lists, switches, footer) in each language.
export type Lang = "en" | "zh";
export const LANGS: Lang[] = ["en", "zh"];

/** Where each language lives. English is the default and sits at the root. */
export const LANG_PATH: Record<Lang, string> = { en: "/", zh: "/zh" };

/** localStorage keys, unchanged from the single-file page. */
export const THEME_KEY = "css-page-theme";
export const LANG_KEY = "css-page-lang";

export const PART_IDS = ["part-1", "part-2", "part-3", "part-4"] as const;
export type PartId = (typeof PART_IDS)[number];

export interface UiText {
  sections: string;
  theme: string;
  light: string;
  dark: string;
  contents: string;
  intro: string;
  start: string;
  glossary: string;
  references: string;
  parts: Record<PartId, string>;
  part: (n: number, name: string) => string;
  short: Record<number, string>;
  subs: Record<string, string>;
  title: string;
  description: string;
  foot: string;
  /** tooltip on a glossary term's link back to its first use */
  gback: string;
  /** shown after the reference list */
  checked: string;
  /** pointer under the key instance in Step 13 */
  productPointer: string;
  /** pointer under Step 10's examples */
  overlapPointer: string;
  /** stage names shown as tooltips on the part icons */
  stages: Record<"start" | PartId, string>;
  /** the line of the map of steps that opens each part */
  partRows: Record<number, [PartId, string, string]>;
}

export const T: Record<Lang, UiText> = {
  en: {
    sections: "Sections",
    theme: "Colour theme",
    light: "Light",
    dark: "Dark",
    contents: "Contents",
    intro: "Introduction",
    start: "Before you start",
    glossary: "Glossary",
    references: "References",
    parts: {
      "part-1": "Circuits",
      "part-2": "Matrices",
      "part-3": "Bits",
      "part-4": "Code families",
    },
    part: (n, name) => `Part ${n}: ${name}`,
    short: {
      1: "The goal and three obstacles",
      2: "Bit flips and sign flips",
      3: "Asking a parity question",
      4: "The repetition code",
      5: "Continuous errors become flips",
      6: "Catching sign flips",
      7: "A question as a matrix",
      8: "Definite answers",
      9: "Detection is a minus sign",
      10: "Checks that agree",
      11: "Bit vectors and check matrices",
      12: "CSS codes",
      13: "Three recipes",
      14: "Boundaries and logicals",
      15: "How the families relate",
    },
    subs: {
      "assumed-knowledge": "Assumed knowledge",
      conventions: "Conventions",
      "the-map-of-steps": "The map of steps",
    },
    title: "South Face of Quantum Error Correction: An introduction to QEC for CS learners",
    description:
      "A route up to CSS codes for learners who know linear algebra and basic quantum computing but no physics or classical coding theory.",
    foot: "Built from the teaching doc “CSS codes for CS students: a problem-first teaching path”, December 2026. Every figure computes its numbers live in your browser.",
    gback: "Where this term is introduced",
    checked: "Every link above was checked on December 6, 2026.",
    productPointer: 'See it built, with its boundaries, in <a href="#fig-product">the product figure in Step 14</a>.',
    overlapPointer:
      'Try both pairs in <a href="#fig-overlap">the figure in Step 9</a>: the presets “$Z_0$ and $X_0$” and “$Z_0Z_1$ and $X_0X_1$”.',
    stages: {
      start: "Base camp",
      "part-1": "Camp 1",
      "part-2": "Camp 2",
      "part-3": "Camp 3",
      "part-4": "Summit",
    },
    partRows: {
      1: ["part-1", "Part 1", " uses only circuits"],
      7: ["part-2", "Part 2", " adds matrices"],
      11: ["part-3", "Part 3", " turns everything into bits"],
      13: ["part-4", "Part 4", " places the code families on one map"],
    },
  },
  zh: {
    sections: "章节",
    theme: "配色",
    light: "浅色",
    dark: "深色",
    contents: "目录",
    intro: "引言",
    start: "出发之前",
    glossary: "术语表",
    references: "参考文献",
    parts: {
      "part-1": "电路",
      "part-2": "矩阵",
      "part-3": "比特",
      "part-4": "码族",
    },
    part: (n, name) => `第${"一二三四"[n - 1]}部分：${name}`,
    short: {
      1: "目标与三大障碍",
      2: "比特翻转与符号翻转",
      3: "问一个奇偶性问题",
      4: "重复码",
      5: "连续错误化为翻转",
      6: "捕获符号翻转",
      7: "问题写成矩阵",
      8: "确定的答案",
      9: "探测错误就是负号",
      10: "能同时确定的校验",
      11: "比特向量与校验矩阵",
      12: "CSS 码",
      13: "三种配方",
      14: "边界与逻辑算符",
      15: "各码族之间的关系",
    },
    subs: {
      "assumed-knowledge": "预备知识",
      conventions: "约定",
      "the-map-of-steps": "步骤一览",
    },
    title: "量子纠错的南坡：写给计算机背景学习者的量子纠错入门",
    description: "写给懂线性代数和量子计算基础、但没有物理或经典编码理论背景的学习者，一条通往 CSS 码的路线。",
    foot: "本指南由教学文档“CSS codes for CS students: a problem-first teaching path”（2026 年 12 月）改编而成。每幅图中的数字，都在你的浏览器里实时算出。",
    gback: "此术语首次出现的位置",
    checked: "以上链接均于 2026 年 12 月 6 日核实。",
    productPointer: '在<a href="#fig-product">第 14 步的乘积图</a>中，可以看到它是怎样构造出来的，以及它的边界。',
    overlapPointer:
      '在<a href="#fig-overlap">第 9 步的图</a>中试试这两对：预设“$Z_0$ 与 $X_0$”和“$Z_0Z_1$ 与 $X_0X_1$”。',
    stages: {
      start: "大本营",
      "part-1": "一号营地",
      "part-2": "二号营地",
      "part-3": "三号营地",
      "part-4": "峰顶",
    },
    partRows: {
      1: ["part-1", "第一部分", "只用电路"],
      7: ["part-2", "第二部分", "引入矩阵"],
      11: ["part-3", "第三部分", "把一切化为比特"],
      13: ["part-4", "第四部分", "把各码族放进同一张地图"],
    },
  },
};
