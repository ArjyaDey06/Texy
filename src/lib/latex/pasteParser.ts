/**
 * Converts pasted AI-generated Markdown (headings, bold, italic, code, lists,
 * blockquotes, tables, and LaTeX math \[...\], \(...\), $$...$$, $...$)
 * into structured Tiptap/ProseMirror JSON nodes.
 */

export function normalizeAiMathDelimiters(text: string): string {
  return text
    .replace(/\\\[\s*([\s\S]*?)\s*\\\]/g, (_, inner) => `\n$$ ${inner.trim()} $$\n`)
    .replace(/\\\(\s*([\s\S]*?)\s*\\\)/g, (_, inner) => `$${inner.trim()}$`);
}

export function looksLikeMarkdown(text: string): boolean {
  if (!text) return false;
  return (
    /^#{1,4}\s+/m.test(text) ||
    /\*\*[^*]+\*\*/.test(text) ||
    /^[-*+]\s+/m.test(text) ||
    /^\d+\.\s+/m.test(text) ||
    /^\|.+\|\s*$/m.test(text) ||
    /```[\s\S]*?```/.test(text) ||
    /\\\[[\s\S]*?\\\]/.test(text) ||
    /\\\([\s\S]*?\\\)/.test(text) ||
    /\$\$[\s\S]*?\$\$/.test(text)
  );
}

function parseInlineMarkdown(line: string): any[] {
  const nodes: any[] = [];
  // Tokenize **bold**, *italic*, `code`, and $math$
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\$[^$\n]+\$)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      nodes.push({ type: "text", text: line.slice(lastIdx, match.index) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push({
        type: "text",
        marks: [{ type: "bold" }],
        text: token.slice(2, -2),
      });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push({
        type: "text",
        marks: [{ type: "italic" }],
        text: token.slice(1, -1),
      });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push({
        type: "text",
        marks: [{ type: "code" }],
        text: token.slice(1, -1),
      });
    } else if (token.startsWith("$") && token.endsWith("$")) {
      nodes.push({
        type: "text",
        marks: [{ type: "code" }],
        text: token,
      });
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < line.length) {
    nodes.push({ type: "text", text: line.slice(lastIdx) });
  }

  return nodes.length > 0 ? nodes : [];
}

export function parseAiMarkdownToTiptapNodes(rawText: string): any[] {
  const normalized = normalizeAiMathDelimiters(rawText.replace(/\r\n/g, "\n"));
  const lines = normalized.split("\n");
  const nodes: any[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Fenced code block ```...```
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      nodes.push({
        type: "codeBlock",
        content: [{ type: "text", text: codeLines.join("\n") }],
      });
      continue;
    }

    // 2. Display math block $$ ... $$
    if (trimmed.startsWith("$$")) {
      let mathBlock = trimmed;
      if (!trimmed.endsWith("$$") || trimmed === "$$") {
        i++;
        while (i < lines.length) {
          mathBlock += "\n" + lines[i];
          if (lines[i].trim().endsWith("$$")) {
            break;
          }
          i++;
        }
      }
      const cleanMath = mathBlock.replace(/^\$\$|\$\$$/g, "").trim();
      nodes.push({
        type: "paragraph",
        content: [
          {
            type: "text",
            marks: [{ type: "code" }],
            text: `$$ ${cleanMath} $$`,
          },
        ],
      });
      i++;
      continue;
    }

    // 3. Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3;
      const inline = parseInlineMarkdown(headingMatch[2].trim());
      nodes.push({
        type: "heading",
        attrs: { level },
        content: inline.length > 0 ? inline : [{ type: "text", text: headingMatch[2].trim() }],
      });
      i++;
      continue;
    }

    // 4. Markdown Table (| col1 | col2 |)
    if (
      trimmed.startsWith("|") &&
      trimmed.endsWith("|") &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
    ) {
      const tableRows: any[] = [];
      const parseRow = (rowLine: string, isHeader: boolean) => {
        const cells = rowLine
          .trim()
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());
        return {
          type: "tableRow",
          content: cells.map((cellText) => ({
            type: isHeader ? "tableHeader" : "tableCell",
            content: [
              {
                type: "paragraph",
                content: parseInlineMarkdown(cellText),
              },
            ],
          })),
        };
      };

      tableRows.push(parseRow(lines[i], true));
      i += 2; // skip header + separator |---|---|
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableRows.push(parseRow(lines[i], false));
        i++;
      }

      nodes.push({ type: "table", content: tableRows });
      continue;
    }

    // 5. Bullet List (- item or * item)
    if (/^[-*+]\s+/.test(trimmed)) {
      const listItems: any[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, "");
        listItems.push({
          type: "listItem",
          content: [{ type: "paragraph", content: parseInlineMarkdown(itemText) }],
        });
        i++;
      }
      nodes.push({ type: "bulletList", content: listItems });
      continue;
    }

    // 6. Ordered List (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: any[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, "");
        listItems.push({
          type: "listItem",
          content: [{ type: "paragraph", content: parseInlineMarkdown(itemText) }],
        });
        i++;
      }
      nodes.push({ type: "orderedList", content: listItems });
      continue;
    }

    // 7. Blockquote (> quote)
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      nodes.push({
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: parseInlineMarkdown(quoteLines.join(" ")),
          },
        ],
      });
      continue;
    }

    // 8. Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      nodes.push({ type: "horizontalRule" });
      i++;
      continue;
    }

    // 9. Standard paragraph
    const inline = parseInlineMarkdown(trimmed);
    nodes.push({
      type: "paragraph",
      content: inline,
    });
    i++;
  }

  return nodes;
}
