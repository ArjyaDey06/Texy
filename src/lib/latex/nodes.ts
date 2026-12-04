import { escapeLatex, escapeLatexPreservingMath } from "./escape";

export interface NodeSerializerContext {
  depth: number;
  inTable?: boolean;
  useChapters?: boolean;
  figureCount: number;
  tableCount: number;
}

export function serializeMark(markType: string, text: string, attrs?: any): string {
  switch (markType) {
    case "bold":
      return `\\textbf{${text}}`;
    case "italic":
      return `\\textit{${text}}`;
    case "strike":
      return `\\sout{${text}}`;
    case "code":
      // If text looks like a math formula or starts with $, handle as math
      if (text.startsWith("$") && text.endsWith("$")) {
        return text;
      }
      if (text.includes("\\") || text.includes("^") || text.includes("_")) {
        return `$${text}$`;
      }
      return `\\texttt{${text}}`;
    case "link":
      const href = attrs?.href || "";
      return `\\href{${href}}{${text}}`;
    case "underline":
      return `\\underline{${text}}`;
    default:
      return text;
  }
}

export function serializeInlineContent(nodes: any[]): string {
  if (!nodes || !Array.isArray(nodes)) return "";

  return nodes
    .map((node) => {
      if (node.type === "text") {
        let content = escapeLatexPreservingMath(node.text || "");
        if (node.marks && Array.isArray(node.marks)) {
          // Check for code marks first to not double-escape math
          const isCode = node.marks.some((m: any) => m.type === "code");
          if (isCode) {
            content = node.text || "";
          }
          for (const mark of node.marks) {
            content = serializeMark(mark.type, content, mark.attrs);
          }
        }
        return content;
      } else if (node.type === "citation") {
        const key = (node.attrs?.key || "").trim();
        return key ? `\\cite{${key}}` : "";
      } else if (node.type === "crossRef") {
        const target = (node.attrs?.targetLabel || "").trim();
        return target ? `\\ref{${target}}` : "";
      } else if (node.type === "hardBreak") {
        return "\\\\\n";
      }
      return "";
    })
    .join("");
}

/**
 * Strips manual numbering prefixes like "Chapter 1: ", "1. ", "1.1 ", etc.
 * so LaTeX's native \chapter, \section, \subsection counters number them cleanly without duplication.
 */
export function stripManualHeadingNumber(rawHeading: string): string {
  return rawHeading
    .replace(/^(?:chapter\s+\d+\s*[:.\-–—]?\s*)/i, "")
    .replace(/^\d+(?:\.\d+)*\.?\s+/, "")
    .trim() || rawHeading.trim();
}

export function serializeHeading(node: any, useChapters = false): string {
  const level = node.attrs?.level || 1;
  const rawContent = serializeInlineContent(node.content);
  const cleanTitle = stripManualHeadingNumber(rawContent);
  const labelSlug = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "sec";

  const isFrontMatter = /^(?:title\s*page|approval\s*sheet|certificate|acknowledgement|acknowledgments|declaration|abstract|list\s*of\s*abbreviations|abbreviations|bibliography)$/i.test(cleanTitle.trim());

  if (useChapters) {
    switch (level) {
      case 1:
        if (isFrontMatter) {
          if (/^title\s*page$/i.test(cleanTitle.trim())) {
            return `\\thispagestyle{empty}\n\n`;
          }
          return `\\chapter*{${cleanTitle}}\n\\addcontentsline{toc}{chapter}{${cleanTitle}}\n\n`;
        }
        return `\\chapter{${cleanTitle}}\n\\label{chap:${labelSlug}}\n\n`;
      case 2:
        return `\\section{${cleanTitle}}\n\\label{sec:${labelSlug}}\n\n`;
      case 3:
        return `\\subsection{${cleanTitle}}\n\\label{subsec:${labelSlug}}\n\n`;
      default:
        return `\\subsubsection{${cleanTitle}}\n\n`;
    }
  }

  switch (level) {
    case 1:
      return `\\section{${cleanTitle}}\n\\label{sec:${labelSlug}}\n\n`;
    case 2:
      return `\\subsection{${cleanTitle}}\n\\label{subsec:${labelSlug}}\n\n`;
    case 3:
      return `\\subsubsection{${cleanTitle}}\n\n`;
    default:
      return `\\paragraph{${cleanTitle}}\n\n`;
  }
}

export function serializeParagraph(node: any): string {
  const content = serializeInlineContent(node.content);
  if (!content.trim()) return "\n";

  // Check if this paragraph is solely a display math expression
  if (content.trim().startsWith("$$") && content.trim().endsWith("$$")) {
    const math = content.trim().slice(2, -2).trim();
    const needsAligned =
      (math.includes("&") || /\\\\/.test(math)) &&
      !/\\begin\{(?:aligned|align|cases|array|p?b?v?V?matrix|split)\}/.test(math);
    const wrappedMath = needsAligned
      ? `\\begin{aligned}\n${math}\n\\end{aligned}`
      : math;
    return `\\[\n${wrappedMath}\n\\]\n\n`;
  }

  // Check if paragraph starts with "Abstract:"
  if (
    content.toLowerCase().startsWith("\\textbf{abstract:}") ||
    content.toLowerCase().startsWith("abstract:")
  ) {
    const abstractBody = content
      .replace(/^(\\textbf\{abstract:\}|abstract:)/i, "")
      .trim();
    return `\\begin{abstract}\n${abstractBody}\n\\end{abstract}\n\n`;
  }

  return `${content}\n\n`;
}

export function serializeBulletList(node: any, serializeNode: (n: any) => string): string {
  const items = (node.content || [])
    .map((item: any) => {
      const itemContent = (item.content || [])
        .map((child: any) => serializeNode(child).trim())
        .join("\n  ");
      return `  \\item ${itemContent}`;
    })
    .join("\n");

  return `\\begin{itemize}\n${items}\n\\end{itemize}\n\n`;
}

export function serializeOrderedList(node: any, serializeNode: (n: any) => string): string {
  const items = (node.content || [])
    .map((item: any) => {
      const itemContent = (item.content || [])
        .map((child: any) => serializeNode(child).trim())
        .join("\n  ");
      return `  \\item ${itemContent}`;
    })
    .join("\n");

  return `\\begin{enumerate}\n${items}\n\\end{enumerate}\n\n`;
}

export function serializeBlockquote(node: any, serializeNode: (n: any) => string): string {
  const content = (node.content || [])
    .map((child: any) => serializeNode(child).trim())
    .join("\n\n");

  return `\\begin{quote}\n${content}\n\\end{quote}\n\n`;
}

export function serializeCodeBlock(node: any): string {
  const code = (node.content || []).map((c: any) => c.text || "").join("");
  if (
    node.attrs?.language === "latex-raw" ||
    /^\s*\\begin\{(?:tikzpicture|sidewaysfigure|sidewaystable|algorithm|algorithmic)\}/.test(code)
  ) {
    return `${code.trim()}\n\n`;
  }
  return `\\begin{verbatim}\n${code}\n\\end{verbatim}\n\n`;
}

export function serializeImage(node: any, figNum = 1): string {
  const src = node.attrs?.src || "";
  const rawAlt = (node.attrs?.alt || "Figure").replace(/^Figure\s*\d*(?:\.\d+)?\s*[:.\-]?\s*/i, "");
  const rawTitle = (node.attrs?.title || rawAlt || "Diagram").replace(/^Figure\s*\d*(?:\.\d+)?\s*[:.\-]?\s*/i, "");

  // If the image is an institute logo, insignia or crest, center it cleanly without a "Figure 1.1: Logo" caption
  const isLogo = /logo|insignia|crest|emblem/i.test(rawAlt) || /logo|insignia|crest|emblem/i.test(rawTitle) || /logo/i.test(src);
  if (isLogo) {
    return `\\begin{center}
  \\includegraphics[width=0.35\\linewidth]{${src}}
\\end{center}\n\n`;
  }

  const caption = escapeLatex(rawTitle || rawAlt || `Figure ${figNum}`);

  return `\\begin{figure}[H]
  \\centering
  \\includegraphics[width=0.82\\linewidth]{${src}}
  \\caption{${caption}}
  \\label{fig:fig_${figNum}}
\\end{figure}\n\n`;
}

export function serializeTable(node: any, tabNum = 1, customCaption?: string): string {
  const rows = node.content || [];
  if (rows.length === 0) return "";

  const firstRowCells = rows[0]?.content || [];
  const colCount = firstRowCells.length || 1;

  // Use wrapping p{...} columns when table has >= 4 columns or long cell text so tables never overflow off the page
  const maxCellLen = rows.reduce((maxL: number, row: any) => {
    for (const cell of row.content || []) {
      const txt = (cell.content || [])
        .map((p: any) => (p.content || []).map((t: any) => t.text || "").join(""))
        .join(" ");
      if (txt.length > maxL) maxL = txt.length;
    }
    return maxL;
  }, 0);

  const useWrappingCols = colCount >= 4 || maxCellLen > 32;
  const colWidthFrac = Math.max(0.08, Number((0.88 / colCount).toFixed(3)));
  const colSpec = useWrappingCols
    ? Array(colCount).fill(`p{${colWidthFrac}\\linewidth}`).join(" | ")
    : "l".repeat(colCount).split("").join(" | ");

  const latexRows = rows.map((row: any) => {
    const cells = (row.content || []).map((cell: any) => {
      const cellText = (cell.content || [])
        .map((p: any) => serializeInlineContent(p.content))
        .join(" ");
      return cellText;
    });
    return "  " + cells.join(" & ") + " \\\\";
  });

  // Infer a descriptive table caption if none was explicitly provided
  let captionText = customCaption;
  if (!captionText) {
    const headers = firstRowCells
      .map((cell: any) =>
        (cell.content || [])
          .map((p: any) => (p.content || []).map((t: any) => t.text || "").join(""))
          .join(" ")
          .trim()
      )
      .filter(Boolean);
    captionText =
      headers.length > 0
        ? escapeLatex(`Summary of ${headers.slice(0, 3).join(", ")}`)
        : `Data Table ${tabNum}`;
  }

  return `\\begin{table}[H]
  \\centering
  \\caption{${captionText}}
  \\label{tab:tab_${tabNum}}
  \\begin{tabular}{| ${colSpec} |}
  \\hline
${latexRows.join("\n  \\hline\n")}
  \\hline
  \\end{tabular}
\\end{table}\n\n`;
}
