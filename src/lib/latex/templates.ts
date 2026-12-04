export interface TemplateConfig {
  id: string;
  name: string;
  documentClass: string;
  packages: string[];
  extraPreamble?: string;
  isTwoColumn?: boolean;
  useChapters?: boolean;
  includeToc?: boolean;
  includeLof?: boolean;
  includeLot?: boolean;
  includeRomanFrontMatter?: boolean;
  includeBlackBookCover?: boolean;
}

export const TEMPLATE_CONFIGS: Record<string, TemplateConfig> = {
  "thesis-report": {
    id: "thesis-report",
    name: "Thesis / Project Report (Chapters + Auto-Index)",
    documentClass: "\\documentclass[12pt,oneside,a4paper]{report}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage[top=1in,bottom=1in,left=1.25in,right=1in]{geometry}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{float}",
      "usepackage{booktabs}",
      "usepackage{array}",
      "usepackage{setspace}",
      "usepackage{titlesec}",
      "usepackage[colorlinks=true,linkcolor=black,citecolor=blue,urlcolor=blue]{hyperref}",
    ],
    extraPreamble: "\\onehalfspacing",
    isTwoColumn: false,
    useChapters: true,
    includeToc: true,
    includeLof: true,
    includeLot: true,
    includeRomanFrontMatter: true,
  },
  "university-blackbook": {
    id: "university-blackbook",
    name: "University Black Book Format (BE / BTech Report)",
    documentClass: "\\documentclass[12pt,oneside,a4paper]{report}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage{times}",
      "usepackage[top=1in,bottom=1in,left=1.5in,right=1in]{geometry}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{float}",
      "usepackage{booktabs}",
      "usepackage{multirow}",
      "usepackage{setspace}",
      "usepackage{fancyhdr}",
      "usepackage[colorlinks=true,linkcolor=black,citecolor=black,urlcolor=blue]{hyperref}",
    ],
    extraPreamble:
      "\\renewcommand{\\baselinestretch}{1.5}\n\\setlength{\\parskip}{0.5em}",
    isTwoColumn: false,
    useChapters: true,
    includeToc: true,
    includeLof: true,
    includeLot: true,
    includeRomanFrontMatter: true,
  },
  "standard-preprint": {
    id: "standard-preprint",
    name: "Standard Academic Preprint",
    documentClass: "\\documentclass[11pt,a4paper]{article}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage[margin=1in]{geometry}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{float}",
      "usepackage{booktabs}",
      "usepackage{microtype}",
      "usepackage{cite}",
      "usepackage{url}",
      "usepackage[colorlinks=true,linkcolor=blue,citecolor=blue,urlcolor=blue]{hyperref}",
    ],
    isTwoColumn: false,
    useChapters: false,
    includeToc: false,
    includeLof: false,
    includeLot: false,
  },
  "ieee-conference": {
    id: "ieee-conference",
    name: "IEEE Conference (Two-Column)",
    documentClass: "\\documentclass[conference,10pt]{IEEEtran}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{float}",
      "usepackage{booktabs}",
      "usepackage{cite}",
      "usepackage{url}",
    ],
    isTwoColumn: true,
    useChapters: false,
  },
  "acm-sigconf": {
    id: "acm-sigconf",
    name: "ACM SIGCONF Proceedings",
    documentClass: "\\documentclass[sigconf,nonacm]{acmart}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{float}",
      "usepackage{booktabs}",
      "usepackage{microtype}",
    ],
    isTwoColumn: true,
    useChapters: false,
  },
  "nature-letter": {
    id: "nature-letter",
    name: "Nature Letter Format",
    documentClass: "\\documentclass[12pt]{article}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage[margin=1.2in]{geometry}",
      "usepackage{amsmath,amssymb}",
      "usepackage{graphicx}",
      "usepackage{float}",
      "usepackage{times}",
      "usepackage{setspace}",
      "usepackage[superscript,biblabel]{cite}",
      "usepackage{hyperref}",
    ],
    extraPreamble: "\\doublespacing",
    isTwoColumn: false,
    useChapters: false,
  },
};

export interface WrapTemplateOptions {
  templateId?: string;
  title?: string;
  authors?: string[];
  date?: string;
  abstractText?: string;
  autoIndex?: boolean;
  useChapters?: boolean;
  customPreamble?: string;
  hasFigures?: boolean;
  hasTables?: boolean;
}

export function wrapInTemplate(
  bodyContent: string,
  options: WrapTemplateOptions
): string {
  const config =
    TEMPLATE_CONFIGS[options.templateId || "standard-preprint"] ||
    TEMPLATE_CONFIGS["standard-preprint"];

  const useChapters =
    options.useChapters !== undefined
      ? options.useChapters
      : Boolean(config.useChapters);
  const autoIndex =
    options.autoIndex !== undefined
      ? options.autoIndex
      : Boolean(config.includeToc);

  const authorsList =
    options.authors && options.authors.length > 0
      ? options.authors.join(" \\and ")
      : "Author";

  const dateLatex = options.date || "\\today";
  const paperTitle = options.title || "Untitled Research Paper";

  // Preamble: use custom uploaded preamble if present, otherwise deterministic template preamble
  let preambleBlock = "";
  if (options.customPreamble && options.customPreamble.trim()) {
    preambleBlock = options.customPreamble.trim();
    if (!/\\title\s*\{/.test(preambleBlock)) {
      preambleBlock += `\n\\title{${paperTitle}}\n\\author{${authorsList}}\n\\date{${dateLatex}}`;
    }
  } else {
    const packagesLatex = config.packages.map((p) => `\\${p}`).join("\n");
    preambleBlock = `% Generated deterministically by Texy Research Platform (Live BTS Sync)
${config.documentClass}

% Required Packages
${packagesLatex}
${config.extraPreamble ? `\n${config.extraPreamble}\n` : ""}
\\title{${paperTitle}}
\\author{${authorsList}}
\\date{${dateLatex}}`;
  }

  // Front matter & Automatic Indexing (TOC, LOF, LOT, Roman/Arabic numbering)
  let frontMatter = "";

  const hasTitlePageInBody =
    bodyContent.includes("\\begin{titlepage}") ||
    bodyContent.includes("\\titlepage") ||
    bodyContent.includes("\\thispagestyle{empty}") ||
    /project report on/i.test(bodyContent);

  if (!hasTitlePageInBody) {
    frontMatter += `\n\\maketitle\n`;
  }

  if (autoIndex && useChapters) {
    frontMatter += `\\pagenumbering{roman}\n`;
  }

  if (options.abstractText && options.abstractText.trim()) {
    frontMatter += `\n\\begin{abstract}\n${options.abstractText.trim()}\n\\end{abstract}\n`;
    if (useChapters) {
      frontMatter += `\\newpage\n`;
    }
  }

  if (autoIndex) {
    frontMatter += `
% --- AUTOMATIC INDEXES (TOC, LOF, LOT) ---
\\tableofcontents
${useChapters ? "\\newpage" : "\\vspace{1em}"}
`;
    if (options.hasFigures || config.includeLof) {
      frontMatter += `\\listoffigures\n${useChapters ? "\\newpage\n" : ""}`;
    }
    if (options.hasTables || config.includeLot) {
      frontMatter += `\\listoftables\n${useChapters ? "\\newpage\n" : ""}`;
    }
  }

  if ((config.includeRomanFrontMatter || (autoIndex && useChapters))) {
    frontMatter += `\n% --- MAIN CHAPTERS (ARABIC NUMBERING) ---\n\\pagenumbering{arabic}\n`;
  }

  const hasCitations = /\\cite\{/.test(bodyContent);
  const hasBibBlock =
    /\\bibliography\{/.test(bodyContent) ||
    /\\begin\{thebibliography\}/.test(bodyContent);
  const bibStyle =
    options.templateId === "ieee-conference" ? "IEEEtran" : "unsrt";
  const autoBibBlock =
    hasCitations && !hasBibBlock
      ? `\n\\bibliographystyle{${bibStyle}}\n\\bibliography{references}\n`
      : "";

  return `${preambleBlock}

\\begin{document}
${frontMatter}
${bodyContent.trim()}
${autoBibBlock}
\\end{document}
`;
}
