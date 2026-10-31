export interface TemplateConfig {
  id: string;
  name: string;
  documentClass: string;
  packages: string[];
  extraPreamble?: string;
  isTwoColumn?: boolean;
}

export const TEMPLATE_CONFIGS: Record<string, TemplateConfig> = {
  "standard-preprint": {
    id: "standard-preprint",
    name: "Standard Academic Preprint",
    documentClass: "\\documentclass[11pt,a4paper]{article}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage[margin=1in]{geometry}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{booktabs}",
      "usepackage{microtype}",
      "usepackage{cite}",
      "usepackage{url}",
      "usepackage[colorlinks=true,linkcolor=blue,citecolor=blue,urlcolor=blue]{hyperref}",
    ],
    isTwoColumn: false,
  },
  "ieee-conference": {
    id: "ieee-conference",
    name: "IEEE Conference (Two-Column)",
    documentClass: "\\documentclass[conference,10pt]{IEEEtran}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{booktabs}",
      "usepackage{cite}",
      "usepackage{url}",
    ],
    isTwoColumn: true,
  },
  "acm-sigconf": {
    id: "acm-sigconf",
    name: "ACM SIGCONF Proceedings",
    documentClass: "\\documentclass[sigconf,nonacm]{acmart}",
    packages: [
      "usepackage[utf8]{inputenc}",
      "usepackage{amsmath,amssymb,amsfonts}",
      "usepackage{graphicx}",
      "usepackage{booktabs}",
      "usepackage{microtype}",
    ],
    isTwoColumn: true,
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
      "usepackage{times}",
      "usepackage{setspace}",
      "usepackage[superscript,biblabel]{cite}",
      "usepackage{hyperref}",
    ],
    extraPreamble: "\\doublespacing",
    isTwoColumn: false,
  },
};

export function wrapInTemplate(
  bodyContent: string,
  options: {
    templateId?: string;
    title?: string;
    authors?: string[];
    date?: string;
  }
): string {
  const config =
    TEMPLATE_CONFIGS[options.templateId || "standard-preprint"] ||
    TEMPLATE_CONFIGS["standard-preprint"];

  const packagesLatex = config.packages.map((p) => `\\${p}`).join("\n");
  const authorsList = (options.authors && options.authors.length > 0)
    ? options.authors.join(" \\and ")
    : "Author";

  const dateLatex = options.date || "\\today";

  return `% Generated deterministically by Texy Research Platform
${config.documentClass}

% Required Packages
${packagesLatex}
${config.extraPreamble ? `\n${config.extraPreamble}\n` : ""}

\\title{${options.title || "Untitled Research Paper"}}
\\author{${authorsList}}
\\date{${dateLatex}}

\\begin{document}

\\maketitle

${bodyContent.trim()}

\\end{document}
`;
}
