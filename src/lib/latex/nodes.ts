import { escapeLatex } from "./escape";

export interface NodeSerializerContext {
  depth: number;
  inTable?: boolean;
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
        let content = escapeLatex(node.text || "");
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
      } else if (node.type === "hardBreak") {
        return "\\\\\n";
      }
      return "";
    })
    .join("");
}

export function serializeHeading(node: any): string {
  const level = node.attrs?.level || 1;
  const content = serializeInlineContent(node.content);

  switch (level) {
    case 1:
      return `\\section{${content}}\n\n`;
    case 2:
      return `\\subsection{${content}}\n\n`;
    case 3:
      return `\\subsubsection{${content}}\n\n`;
    default:
      return `\\paragraph{${content}}\n\n`;
  }
}

export function serializeParagraph(node: any): string {
  const content = serializeInlineContent(node.content);
  if (!content.trim()) return "\n";

  // Check if this paragraph is solely a display math expression
  if (content.trim().startsWith("$$") && content.trim().endsWith("$$")) {
    const math = content.trim().slice(2, -2).trim();
    return `\\[\n${math}\n\\]\n\n`;
  }

  // Check if paragraph starts with "Abstract:"
  if (content.toLowerCase().startsWith("\\textbf{abstract:}") || content.toLowerCase().startsWith("abstract:")) {
    const abstractBody = content.replace(/^(\\textbf{abstract:}|abstract:)/i, "").trim();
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
  return `\\begin{verbatim}\n${code}\n\\end{verbatim}\n\n`;
}

export function serializeImage(node: any): string {
  const src = node.attrs?.src || "";
  const alt = escapeLatex(node.attrs?.alt || "Figure");
  const caption = escapeLatex(node.attrs?.title || alt);

  return `\\begin{figure}[htbp]
  \\centering
  \\includegraphics[width=0.85\\linewidth]{${src}}
  \\caption{${caption}}
\\end{figure}\n\n`;
}

export function serializeTable(node: any): string {
  const rows = node.content || [];
  if (rows.length === 0) return "";

  // Inspect column count from first row
  const firstRowCells = rows[0]?.content || [];
  const colCount = firstRowCells.length || 1;
  const colSpec = "l".repeat(colCount).split("").join(" | ");

  const latexRows = rows.map((row: any) => {
    const cells = (row.content || []).map((cell: any) => {
      const cellText = (cell.content || [])
        .map((p: any) => serializeInlineContent(p.content))
        .join(" ");
      return cellText;
    });
    return "  " + cells.join(" & ") + " \\\\";
  });

  return `\\begin{table}[htbp]
  \\centering
  \\begin{tabular}{| ${colSpec} |}
  \\hline
${latexRows.join("\n  \\hline\n")}
  \\hline
  \\end{tabular}
\\end{table}\n\n`;
}
