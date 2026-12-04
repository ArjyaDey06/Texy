import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { verifyFirebaseUser, isValidId } from "@/lib/server/auth";
import { extractZipSafe } from "@/lib/server/zip";
import { putObject } from "@/lib/server/storage";
import type { ProjectFile } from "@/types";

function resolveImageUrl(
  rawSrc: string,
  imageMap: Record<string, string>
): string {
  const trimmed = rawSrc.trim().replace(/\\/g, "/");
  const base = path.basename(trimmed);
  const baseLower = base.toLowerCase();
  const withoutExt = baseLower.replace(/\.[^.]+$/, "");

  return (
    imageMap[trimmed] ||
    imageMap[trimmed.toLowerCase()] ||
    imageMap[base] ||
    imageMap[baseLower] ||
    imageMap[withoutExt] ||
    trimmed
  );
}

function stripLatexCommentsSafe(source: string): string {
  // Preserve verbatim / lstlisting / minted blocks untouched so '%' inside code is never stripped
  const parts = source.split(
    /(\\begin\{(?:lstlisting|verbatim|minted)\}(?:\[[^\]]*\])?(?:\{[^}]*\})?[\s\S]*?\\end\{(?:lstlisting|verbatim|minted)\})/gi
  );
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part
        .split("\n")
        .map((line) => line.replace(/(^|[^\\])%.*$/, "$1"))
        .join("\n");
    })
    .join("");
}

/**
 * Converts a LaTeX tabular / tabularx / longtable body into Tiptap tableRows, splitting columns either by `&`
 * or by large `\hspace{...}` gaps (used in Certificate / Approval Sheet / Declaration signature blocks).
 */
function parseTabularToTiptapTable(tabularInner: string): any | null {
  const cleaned = tabularInner
    .replace(/\\endfirsthead|\\endhead|\\endfoot|\\endlastfoot/gi, "")
    .replace(/\\caption\*?(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\})*\}\s*(?:\\\\)?/gi, "")
    .replace(/\\label\{[^}]*\}/gi, "")
    .replace(/\\hline|\\toprule|\\midrule|\\bottomrule|\\tablesetup/gi, "")
    .replace(/\\(?:cline|cmidrule)(?:\([^)]*\))?\{[^}]*\}/gi, "")
    .replace(/\\multicolumn\{\d+\}\{[^}]*\}\{((?:[^{}]|\{[^{}]*\})*)\}/gi, "$1")
    .replace(/\\multirow\{\d+\}\{[^}]*\}\{((?:[^{}]|\{[^{}]*\})*)\}/gi, "$1")
    .replace(/\\vspace\*?\{[^}]*\}/gi, "")
    .replace(/\\tabularnewline/gi, "\\\\");

  const rawRows = cleaned
    .split("\\\\")
    .map((r) => r.trim())
    .filter((r) => cleanInlineLatex(r).length > 0);

  if (rawRows.length === 0) return null;

  const hasAmpersand = rawRows.some((r) => r.includes("&"));

  // Determine max column count across rows
  const parsedRows: string[][] = rawRows.map((rowStr) => {
    if (hasAmpersand) {
      return rowStr.split("&").map((c) => cleanInlineLatex(c));
    }
    // Check if row uses large \hspace{50mm..95mm} to separate left and right signatures
    if (/\\hspace\*?\{\s*(?:[3-9]\d|[1-9]\d\d)\s*(?:mm|cm|pt|in)\s*\}/i.test(rowStr)) {
      const parts = rowStr
        .split(/\\hspace\*?\{\s*(?:[3-9]\d|[1-9]\d\d)\s*(?:mm|cm|pt|in)\s*\}/i)
        .map((c) => cleanInlineLatex(c))
        .filter(Boolean);
      if (parts.length >= 2) return parts;
    }
    return [cleanInlineLatex(rowStr)];
  });

  const maxCols = Math.max(...parsedRows.map((r) => r.length), 1);

  const tableRows = parsedRows.map((cells, rIdx) => {
    const padded = [...cells];
    while (padded.length < maxCols) padded.push("");

    return {
      type: "tableRow",
      content: padded.map((cellText) => ({
        type: hasAmpersand && rIdx === 0 ? "tableHeader" : "tableCell",
        content: [
          {
            type: "paragraph",
            content: cellText ? [{ type: "text", text: cellText }] : [],
          },
        ],
      })),
    };
  });

  return {
    type: "table",
    content: tableRows,
  };
}

/**
 * Converts full multi-file LaTeX source (including Title Page, Certificate, Approval Sheet,
 * Acknowledgement, Declaration, Abstract, Abbreviations, Chapters, Figures, Tables, Bibliography, Appendices)
 * into ProseMirror/Tiptap JSON so writers see and edit the exact document in normal Rich-Text mode
 * and compile it with all images and pages preserved!
 */
function parseLatexToTiptapJson(
  fullLatex: string,
  imageMap: Record<string, string>,
  fallbackTitle: string
): {
  title: string;
  useChapters: boolean;
  customPreamble: string;
  contentJson: any;
} {
  // Strip LaTeX comments safely (preserving \% and code blocks)
  const cleanTex = stripLatexCommentsSafe(fullLatex);

  const docStartIdx = cleanTex.indexOf("\\begin{document}");
  const docEndIdx = cleanTex.indexOf("\\end{document}");

  let preamble = "";
  let body = cleanTex;
  if (docStartIdx !== -1) {
    preamble = cleanTex.substring(0, docStartIdx).trim();
    body = cleanTex.substring(
      docStartIdx + "\\begin{document}".length,
      docEndIdx !== -1 ? docEndIdx : cleanTex.length
    );
  }

  // Expand simple zero-argument \newcommand{\FOO}{replacement} macros in body (outside verbatim/lstlisting)
  const zeroArgMacros: Array<{ name: string; val: string }> = [];
  const macroRegex = /\\newcommand\*?\{\\([a-zA-Z@]+)\}\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g;
  let mMatch: RegExpExecArray | null;
  while ((mMatch = macroRegex.exec(preamble)) !== null) {
    zeroArgMacros.push({ name: mMatch[1], val: mMatch[2] });
  }
  if (zeroArgMacros.length > 0) {
    const bodyParts = body.split(
      /(\\begin\{(?:lstlisting|verbatim|tikzpicture)\}[\s\S]*?\\end\{(?:lstlisting|verbatim|tikzpicture)\})/gi
    );
    body = bodyParts
      .map((part, idx) => {
        if (idx % 2 === 1) return part;
        let out = part;
        for (const m of zeroArgMacros) {
          out = out.replace(new RegExp(`\\\\${m.name}\\b(?:\\{\\})?`, "g"), () => m.val);
        }
        return out;
      })
      .join("");
  }

  const useChapters =
    /\\documentclass[^\n]*\{(report|book|memoir)/i.test(preamble) ||
    /\\chapter\*?\{/.test(body);

  const nodes: any[] = [];
  let extractedTitle = "";

  // 1. Parse \begin{titlepage} ... \end{titlepage} (preserving college logo & all cover text!)
  const titlepageMatch = body.match(/\\begin\{titlepage\}([\s\S]*?)\\end\{titlepage\}/i);
  if (titlepageMatch) {
    const tpContent = titlepageMatch[1];

    // Add a Front-Matter Heading for the Title Page so the compiler knows to render it as the Cover Sheet
    nodes.push({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Title Page" }],
    });

    // Split titlepage around any \begin{figure}...\end{figure} or \includegraphics
    const tpSegments = tpContent.split(
      /(\\begin\{figure\}(?:\[[^\]]*\])?[\s\S]*?\\end\{figure\}|\\includegraphics(?:\[[^\]]*\])?\{[^}]+\})/gi
    );

    for (const seg of tpSegments) {
      const trimmedSeg = seg.trim();
      if (!trimmedSeg) continue;

      if (
        /^\\begin\{figure\}/i.test(trimmedSeg) ||
        /^\\includegraphics/i.test(trimmedSeg)
      ) {
        const imgMatch = trimmedSeg.match(
          /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/i
        );
        if (imgMatch) {
          const resolvedUrl = resolveImageUrl(imgMatch[1], imageMap);
          nodes.push({
            type: "image",
            attrs: {
              src: resolvedUrl,
              alt: "Institute Logo",
              title: "Institute Logo",
            },
          });
        }
        continue;
      }

      // Split cover text by \\ or newlines into clean centered cover lines
      const lines = trimmedSeg
        .replace(/\\vspace\*?\{[^}]*\}/gi, "\n")
        .replace(/\\hspace\*?\{[^}]*\}/gi, " ")
        .replace(/\\centering/gi, "")
        .split(/\\\\|\n/)
        .map((l) => cleanInlineLatex(l))
        .filter(Boolean);

      for (const line of lines) {
        if (
          !extractedTitle &&
          line.length > 4 &&
          !/^(a project report|submitted|bachelor|in|by|under|department|nba|academic)/i.test(
            line
          )
        ) {
          extractedTitle = line;
        }
        nodes.push({
          type: "paragraph",
          content: [{ type: "text", text: line }],
        });
      }
    }

    body = body.replace(titlepageMatch[0], "");
  }

  // Fallback title detection if not found in titlepage
  if (!extractedTitle) {
    const titleMatch =
      cleanTex.match(/\\title\{([^}]+)\}/) ||
      body.match(/\\chapter\*?\{([^}]+)\}/) ||
      body.match(/\\section\*?\{([^}]+)\}/);
    extractedTitle = titleMatch
      ? cleanInlineLatex(titleMatch[1])
      : fallbackTitle;
  }

  // Convert \begin{center} ... \textbf{Heading} ... \end{center} (e.g. Approval Sheet, CERTIFICATE, Declaration, Acknowledgement) into level-1 headings
  body = body.replace(
    /\\begin\{center\}\s*(?:\\large|\\Large|\\huge|\\Huge)?\s*\\textbf\{([^}]+)\}\s*\\end\{center\}/gi,
    "\n\\chapter*{$1}\n"
  );

  // Convert \begin{huge} \textbf{List of Abbreviations} \end{huge} into a heading
  body = body.replace(
    /\\begin\{(?:huge|Huge|Large|large)\}\s*\\textbf\{([^}]+)\}\s*\\end\{(?:huge|Huge|Large|large)\}/gi,
    "\n\\chapter*{$1}\n"
  );

  // Convert \begin{thebibliography} ... \end{thebibliography} into a Bibliography heading + enumerate list
  body = body.replace(
    /\\begin\{thebibliography\}\{[^}]*\}([\s\S]*?)\\end\{thebibliography\}/gi,
    (_, bibInner) => {
      const cleanedBib = bibInner.replace(
        /\\addcontentsline\{[^}]*\}\{[^}]*\}\{[^}]*\}/gi,
        ""
      );
      const bibItems = cleanedBib
        .split(/\\bibitem(?:\[[^\]]*\])?\{[^}]*\}/i)
        .map((b: string) => cleanInlineLatex(b))
        .filter(Boolean);

      if (bibItems.length === 0) return "";
      const itemsTex = bibItems.map((it: string) => `\\item ${it}`).join("\n");
      return `\n\\chapter*{Bibliography}\n\\begin{enumerate}\n${itemsTex}\n\\end{enumerate}\n`;
    }
  );

  // Remove structural commands that Texy's compiler generates automatically
  body = body
    .replace(/\\maketitle/gi, "")
    .replace(/\\tableofcontents/gi, "")
    .replace(/\\listoffigures/gi, "")
    .replace(/\\listoftables/gi, "")
    .replace(/\\pagenumbering\{[^}]+\}/gi, "")
    .replace(/\\thispagestyle\{[^}]+\}/gi, "")
    .replace(/\\newpage|\\clearpage|\\cleardoublepage|\\pagebreak/gi, "\n\n")
    .replace(/\\addcontentsline\{[^}]*\}\{[^}]*\}\{[^}]*\}/gi, "")
    .replace(/\\label\{[^}]*\}/gi, "")
    .replace(/\\vspace\*?\{[^}]*\}/gi, "")
    .replace(/\\hfill/gi, "");

  // Extract abstract if present
  const abstractMatch = body.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/i);
  if (abstractMatch) {
    const absText = cleanInlineLatex(abstractMatch[1]);
    if (absText) {
      nodes.push({
        type: "paragraph",
        content: [
          { type: "text", marks: [{ type: "bold" }], text: "Abstract: " },
          { type: "text", text: absText },
        ],
      });
    }
    body = body.replace(abstractMatch[0], "");
  }

  // Tokenize body into structured blocks (chapters, sections, subsections, figures, tables, longtables, tabularx, code listings, TikZ, lists, equations)
  const BRACED = "\\{(?:[^{}]|\\{[^{}]*\\})+\\}";
  const COLSPEC = "\\{(?:[^{}]|\\{[^{}]*\\}|\\{\\{[^{}]*\\}\\})*\\}";
  const blockRegex = new RegExp(
    "(" +
      [
        `\\\\begin\\{(?:lstlisting|verbatim)\\}(?:\\[[^\\]]*\\])?[\\s\\S]*?\\\\end\\{(?:lstlisting|verbatim)\\}`,
        `\\\\begin\\{minted\\}(?:\\[[^\\]]*\\])?\\{[^}]*\\}[\\s\\S]*?\\\\end\\{minted\\}`,
        `\\\\begin\\{(?:figure|sidewaysfigure)\\*?\\}(?:\\[[^\\]]*\\])?[\\s\\S]*?\\\\end\\{(?:figure|sidewaysfigure)\\*?\\}`,
        `\\\\begin\\{tikzpicture\\}(?:\\[[^\\]]*\\])?[\\s\\S]*?\\\\end\\{tikzpicture\\}`,
        `\\\\begin\\{algorithm\\*?\\}(?:\\[[^\\]]*\\])?[\\s\\S]*?\\\\end\\{algorithm\\*?\\}`,
        `\\\\includegraphics(?:\\[[^\\]]*\\])?\\{[^}]+\\}`,
        `\\\\begin\\{longtable\\}(?:\\[[^\\]]*\\])?${COLSPEC}[\\s\\S]*?\\\\end\\{longtable\\}`,
        `\\\\begin\\{(?:table|sidewaystable)\\*?\\}(?:\\[[^\\]]*\\])?[\\s\\S]*?\\\\end\\{(?:table|sidewaystable)\\*?\\}`,
        `\\\\begin\\{tabularx\\}\\{[^}]*\\}${COLSPEC}[\\s\\S]*?\\\\end\\{tabularx\\}`,
        `\\\\begin\\{tabular\\*?\\}(?:\\{[^}]*\\})?${COLSPEC}[\\s\\S]*?\\\\end\\{tabular\\*?\\}`,
        `\\\\begin\\{(?:itemize|enumerate|description)\\}(?:\\[[^\\]]*\\])?[\\s\\S]*?\\\\end\\{(?:itemize|enumerate|description)\\}`,
        `\\\\begin\\{(?:equation|align|gather|multline)\\*?\\}[\\s\\S]*?\\\\end\\{(?:equation|align|gather|multline)\\*?\\}`,
        `\\\\\\[[\\s\\S]*?\\\\\\]`,
        `\\$\\$[\\s\\S]*?\\$\\$`,
        `\\\\chapter\\*?${BRACED}`,
        `\\\\section\\*?${BRACED}`,
        `\\\\subsection\\*?${BRACED}`,
        `\\\\subsubsection\\*?${BRACED}`,
      ].join("|") +
      ")",
    "gi"
  );

  const segments = body.split(blockRegex);

  for (const rawSeg of segments) {
    const seg = rawSeg.trim();
    if (!seg) continue;

    // 0. Code listings (\begin{lstlisting}, \begin{verbatim}, \begin{minted})
    const codeMatch =
      seg.match(/^\\begin\{(?:lstlisting|verbatim)\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{(?:lstlisting|verbatim)\}$/i) ||
      seg.match(/^\\begin\{minted\}(?:\[[^\]]*\])?\{[^}]*\}([\s\S]*?)\\end\{minted\}$/i);
    if (codeMatch) {
      const rawCode = codeMatch[1].replace(/^\r?\n/, "").replace(/\r?\n\s*$/, "");
      if (rawCode.trim()) {
        nodes.push({
          type: "codeBlock",
          content: [{ type: "text", text: rawCode }],
        });
      }
      continue;
    }

    // 0b. Standalone TikZ or Algorithm blocks — preserve raw LaTeX losslessly
    if (/^\\begin\{(?:tikzpicture|algorithm\*?)\}/i.test(seg)) {
      nodes.push({
        type: "codeBlock",
        attrs: { language: "latex-raw" },
        content: [{ type: "text", text: seg }],
      });
      continue;
    }

    // 1. Headings (\chapter, \section, \subsection)
    const chapMatch = seg.match(/^\\chapter\*?\{([\s\S]+)\}$/i);
    if (chapMatch) {
      nodes.push({
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: cleanInlineLatex(chapMatch[1]) }],
      });
      continue;
    }

    const secMatch = seg.match(/^\\section\*?\{([\s\S]+)\}$/i);
    if (secMatch) {
      nodes.push({
        type: "heading",
        attrs: { level: useChapters ? 2 : 1 },
        content: [{ type: "text", text: cleanInlineLatex(secMatch[1]) }],
      });
      continue;
    }

    const subsecMatch = seg.match(/^\\subsection\*?\{([\s\S]+)\}$/i);
    if (subsecMatch) {
      nodes.push({
        type: "heading",
        attrs: { level: useChapters ? 3 : 2 },
        content: [{ type: "text", text: cleanInlineLatex(subsecMatch[1]) }],
      });
      continue;
    }

    const subsubMatch = seg.match(/^\\subsubsection\*?\{([\s\S]+)\}$/i);
    if (subsubMatch) {
      nodes.push({
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: cleanInlineLatex(subsubMatch[1]) }],
      });
      continue;
    }

    // 2. Figures, Sidewaysfigures & Standalone \includegraphics
    if (
      /^\\begin\{(?:figure|sidewaysfigure)\*?\}/i.test(seg) ||
      /^\\includegraphics/i.test(seg)
    ) {
      // If figure wraps a TikZ diagram without \includegraphics, preserve raw LaTeX losslessly
      if (/\\begin\{tikzpicture\}/i.test(seg) && !/\\includegraphics/i.test(seg)) {
        nodes.push({
          type: "codeBlock",
          attrs: { language: "latex-raw" },
          content: [{ type: "text", text: seg }],
        });
        continue;
      }

      const imgMatch = seg.match(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/i);
      const capMatch = seg.match(/\\caption\*?(?:\[[^\]]*\])?\{((?:[^{}]|\{[^{}]*\})+)\}/i);
      if (imgMatch) {
        const rawSrc = imgMatch[1].trim();
        const resolvedSrc = resolveImageUrl(rawSrc, imageMap);
        const caption = capMatch
          ? cleanInlineLatex(capMatch[1])
          : path.basename(rawSrc);

        nodes.push({
          type: "image",
          attrs: {
            src: resolvedSrc,
            alt: caption,
            title: caption,
          },
        });
      }
      continue;
    }

    // 3. Longtable (\begin{longtable}{...} ... \end{longtable})
    if (/^\\begin\{longtable\}/i.test(seg)) {
      const capMatch = seg.match(/\\caption\*?(?:\[[^\]]*\])?\{((?:[^{}]|\{[^{}]*\})+)\}/i);
      const ltMatch = seg.match(
        /^\\begin\{longtable\}(?:\[[^\]]*\])?\{(?:[^{}]|\{[^{}]*\}|\{\{[^{}]*\}\})*\}([\s\S]*?)\\end\{longtable\}$/i
      );
      if (capMatch) {
        nodes.push({
          type: "paragraph",
          content: [
            { type: "text", marks: [{ type: "bold" }], text: "Table: " },
            { type: "text", text: cleanInlineLatex(capMatch[1]) },
          ],
        });
      }
      if (ltMatch) {
        const parsedTable = parseTabularToTiptapTable(ltMatch[1]);
        if (parsedTable) nodes.push(parsedTable);
      }
      continue;
    }

    // 4. Wrapped \begin{table} / \begin{sidewaystable} (with tabular or tabularx inside)
    if (/^\\begin\{(?:table|sidewaystable)\*?\}/i.test(seg)) {
      const capMatch = seg.match(/\\caption\*?(?:\[[^\]]*\])?\{((?:[^{}]|\{[^{}]*\})+)\}/i);
      const tabMatch =
        seg.match(
          /\\begin\{tabularx\}\{[^}]*\}\{(?:[^{}]|\{[^{}]*\}|\{\{[^{}]*\}\})*\}([\s\S]*?)\\end\{tabularx\}/i
        ) ||
        seg.match(
          /\\begin\{tabular\*?\}(?:\{[^}]*\})?\{(?:[^{}]|\{[^{}]*\}|\{\{[^{}]*\}\})*\}([\s\S]*?)\\end\{tabular\*?\}/i
        );
      if (capMatch) {
        nodes.push({
          type: "paragraph",
          content: [
            { type: "text", marks: [{ type: "bold" }], text: "Table: " },
            { type: "text", text: cleanInlineLatex(capMatch[1]) },
          ],
        });
      }
      if (tabMatch) {
        const parsedTable = parseTabularToTiptapTable(tabMatch[1]);
        if (parsedTable) nodes.push(parsedTable);
      }
      continue;
    }

    // 5. Standalone \begin{tabularx} or \begin{tabular}
    if (/^\\begin\{tabular(?:x|\*)?\}/i.test(seg)) {
      const tabMatch =
        seg.match(
          /^\\begin\{tabularx\}\{[^}]*\}\{(?:[^{}]|\{[^{}]*\}|\{\{[^{}]*\}\})*\}([\s\S]*?)\\end\{tabularx\}$/i
        ) ||
        seg.match(
          /^\\begin\{tabular\*?\}(?:\{[^}]*\})?\{(?:[^{}]|\{[^{}]*\}|\{\{[^{}]*\}\})*\}([\s\S]*?)\\end\{tabular\*?\}$/i
        );
      if (tabMatch) {
        const parsedTable = parseTabularToTiptapTable(tabMatch[1]);
        if (parsedTable) nodes.push(parsedTable);
      }
      continue;
    }

    // 6. Lists (\begin{itemize} / \begin{enumerate} / \begin{description})
    if (/^\\begin\{(itemize|enumerate|description)\}/i.test(seg)) {
      const isOrdered = /^\\begin\{enumerate\}/i.test(seg);
      const inner = seg
        .replace(/^\\begin\{(?:itemize|enumerate|description)\}(?:\[[^\]]*\])?/i, "")
        .replace(/\\end\{(?:itemize|enumerate|description)\}$/i, "");
      const rawItems = inner.split(/\\item(?:\s*\[([^\]]*)\])?(?=\s|$|\{)/);
      // split with capture group produces: [before, optLabel1, body1, optLabel2, body2, ...]
      const items: string[] = [];
      for (let i = 1; i < rawItems.length; i += 2) {
        const optLabel = rawItems[i] ? cleanInlineLatex(rawItems[i]) : "";
        const itemBody = cleanInlineLatex(rawItems[i + 1] || "");
        const combined = optLabel && itemBody ? `${optLabel}: ${itemBody}` : itemBody || optLabel;
        if (combined) items.push(combined);
      }
      if (items.length > 0) {
        nodes.push({
          type: isOrdered ? "orderedList" : "bulletList",
          content: items.map((itemText) => ({
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: itemText }],
              },
            ],
          })),
        });
      }
      continue;
    }

    // 7. Display Equations (\begin{equation}, \begin{align}, \begin{gather}, \[...\], $$...$$)
    const eqMatch =
      seg.match(/^\\begin\{(?:equation|align|gather|multline)\*?\}([\s\S]*?)\\end\{(?:equation|align|gather|multline)\*?\}$/i) ||
      seg.match(/^\\\[([\s\S]*?)\\\]$/) ||
      seg.match(/^\$\$([\s\S]*?)\$\$$/);
    if (eqMatch) {
      const cleanEq = eqMatch[1]
        .replace(/\\label\{[^}]*\}/gi, "")
        .replace(/\\nonumber\b|\\notag\b/gi, "")
        .trim();
      if (cleanEq) {
        nodes.push({
          type: "paragraph",
          content: [
            {
              type: "text",
              marks: [{ type: "code" }],
              text: `$$ ${cleanEq} $$`,
            },
          ],
        });
      }
      continue;
    }

    // 8. Standard paragraphs (split on \par or blank lines; avoid splitting \\ inside inline math)
    const strippedWrapper = seg.replace(/\\(?:begin|end)\{(?:center|flushleft|flushright|quote|quotation|minipage)\}(?:\{[^}]*\})?/gi, "");
    const paras = strippedWrapper.split(/(?:\\par\b|\n\s*\n)/);
    for (const p of paras) {
      const cleaned = cleanInlineLatex(p);
      if (cleaned) {
        nodes.push({
          type: "paragraph",
          content: [{ type: "text", text: cleaned }],
        });
      }
    }
  }

  if (nodes.length === 0) {
    nodes.push({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Introduction" }],
    });
  }

  return {
    title: extractedTitle || fallbackTitle,
    useChapters,
    customPreamble: preamble,
    contentJson: {
      type: "doc",
      content: nodes,
    },
  };
}

const INLINE_MATH_SPLIT_REGEX =
  /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|(?<!\\)\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)(?<!\\)\$(?![0-9]))/g;

function cleanProseSegment(raw: string): string {
  let s = raw
    .replace(/``/g, '"')
    .replace(/''/g, '"')
    .replace(/~/g, " ");

  // 1. Convert inline references, citations, URLs, and footnotes into clean readable text
  s = s.replace(/\\cite[a-zA-Z*]*\s*(?:\[[^\]]*\])*\s*\{([^}]*)\}/gi, "[$1]");
  s = s.replace(/\\(?:ref|eqref|autoref|pageref|nameref)\s*\{([^}]*)\}/gi, "$1");
  s = s.replace(/\\href\s*\{[^}]*\}\s*\{((?:[^{}]|\{[^{}]*\})*)\}/gi, "$1");
  s = s.replace(/\\url\s*\{([^}]*)\}/gi, "$1");
  s = s.replace(/\\footnote\s*\{((?:[^{}]|\{[^{}]*\})*)\}/gi, " ($1)");

  // 2. Unwrap nested font styles (up to 4 passes for nested \textbf{\textit{...}})
  for (let pass = 0; pass < 4; pass++) {
    s = s.replace(
      /\\(?:textbf|textit|textsc|textsf|texttt|textrm|emph|underline|text|mbox)\s*\{([^{}]*)\}/gi,
      "$1"
    );
  }

  // 3. Strip font size & alignment declarations
  s = s.replace(
    /\\(?:tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge|justifying|raggedright|raggedleft|centering|noindent|sloppy|fussy|normalfont|selectfont|bf|it|rm|sc|tt)\b\s*/g,
    ""
  );
  s = s.replace(
    /\\(?:tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)(?=[^a-zA-Z]|$|[A-Z])/g,
    ""
  );

  // 4. Remove spacing / page-break macros
  s = s.replace(/\\(?:par|vfill|hfill|newpage|clearpage|cleardoublepage|pagebreak|linebreak|allowbreak)\b\s*/gi, " ");
  s = s.replace(/\\(?:hspace|vspace|vskip|hskip)\*?\{[^}]*\}/gi, " ");
  s = s.replace(/\\\\(?:\[[^\]]*\])?/g, " ");

  // 5. Unescape standard LaTeX escaped punctuation into clean readable characters
  s = s.replace(/\\&/g, "&");
  s = s.replace(/\\_/g, "_");
  s = s.replace(/\\%/g, "%");
  s = s.replace(/\\\$/g, "$");
  s = s.replace(/\\#/g, "#");
  s = s.replace(/\\\{/g, "{");
  s = s.replace(/\\\}/g, "}");

  // 6. Strip any remaining unknown LaTeX control words in prose so stray '\foo' never corrupts compilation
  s = s.replace(/\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?\s*/g, "");

  // 7. Remove leftover grouping braces in prose
  s = s.replace(/[{}]/g, "");
  return s;
}

function cleanInlineLatex(str: string): string {
  // Split around inline/display math so math formulas ($y \in \{0, 1\}$, $10\,\mu\text{M}$, $\text{IC}_{50}$) remain 100% intact!
  const parts = str.split(INLINE_MATH_SPLIT_REGEX);
  const processed = parts
    .map((part, idx) => {
      if (idx % 2 === 1) {
        return part;
      }
      return cleanProseSegment(part);
    })
    .join("");

  return processed.replace(/\s+/g, " ").trim();
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await verifyFirebaseUser(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const workspaceId = formData.get("workspaceId") as string | null;

    if (!file || !isValidId(workspaceId)) {
      return NextResponse.json(
        { error: "Template file and valid workspaceId are required" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const fileName = file.name.toLowerCase();

    const imageMap: Record<string, string> = {};
    const projectFiles: ProjectFile[] = [];
    const extractedAssets: Array<{
      name: string;
      url: string;
      storagePath: string;
      mimeType: string;
      size: number;
    }> = [];
    let combinedLatex = "";
    let mainFile = "main.tex";
    const projectBundleId = `bundle_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const TEXT_TEX_EXTS = new Set([".tex"]);
    const BIB_EXTS = new Set([".bib", ".bst"]);
    const STYLE_EXTS = new Set([".cls", ".sty", ".def", ".cfg", ".clo"]);
    const ASSET_EXTS = new Set([
      ".png",
      ".jpg",
      ".jpeg",
      ".gif",
      ".webp",
      ".pdf",
      ".eps",
      ".ttf",
      ".otf",
    ]);

    if (fileName.endsWith(".zip")) {
      const rawEntries = extractZipSafe(buffer);
      if (rawEntries.length === 0) {
        return NextResponse.json(
          { error: "The uploaded .zip archive is empty." },
          { status: 400 }
        );
      }

      // Detect if all entries share a single top-level wrapper folder (e.g. "ZipWrapper/main.tex")
      // Only strip it if the main .tex file does NOT already reference paths starting with that folder!
      const firstSegments = new Set(
        rawEntries.map((e) => e.path.split("/")[0]).filter(Boolean)
      );
      const candidateTop =
        firstSegments.size === 1 && rawEntries.every((e) => e.path.includes("/"))
          ? Array.from(firstSegments)[0]
          : "";
      let shouldStripTop = Boolean(candidateTop);
      if (candidateTop) {
        const texCandidate = rawEntries.find(
          (e) =>
            e.path.toLowerCase().endsWith(".tex") &&
            /\\documentclass/i.test(e.data.toString("utf8"))
        );
        if (texCandidate) {
          const mainBody = texCandidate.data.toString("utf8");
          const escapedTop = candidateTop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          if (new RegExp(`\\\\(?:input|include|includegraphics)(?:\\[[^\\]]*\\])?\\{${escapedTop}/`, "i").test(mainBody)) {
            shouldStripTop = false;
          }
        }
      }
      const sharedPrefix = shouldStripTop ? candidateTop + "/" : "";

      const entries = rawEntries.map((e) => ({
        path: sharedPrefix ? e.path.slice(sharedPrefix.length) : e.path,
        data: e.data,
      }));

      const texFilesByPath: Record<string, string> = {};
      const texLookup: Record<string, string> = {};

      for (const entry of entries) {
        const ext = path.extname(entry.path).toLowerCase();
        const base = path.basename(entry.path);
        const baseLower = base.toLowerCase();
        const stemLower = baseLower.replace(/\.[^.]+$/, "");
        const normPath = entry.path.replace(/\\/g, "/");
        const normLower = normPath.toLowerCase();

        if (TEXT_TEX_EXTS.has(ext)) {
          const content = entry.data.toString("utf8");
          texFilesByPath[normPath] = content;
          texLookup[normPath] = content;
          texLookup[normLower] = content;
          texLookup[base] = content;
          texLookup[baseLower] = content;
          texLookup[stemLower] = content;
          texLookup[`${normPath}.tex`] = content;
          texLookup[`${normLower}.tex`] = content;

          projectFiles.push({
            path: normPath,
            kind: "tex",
            content,
            editable: true,
          });
        } else if (BIB_EXTS.has(ext)) {
          const content = entry.data.toString("utf8");
          projectFiles.push({
            path: normPath,
            kind: "bib",
            content,
            editable: ext === ".bib",
          });
        } else if (STYLE_EXTS.has(ext)) {
          const content = entry.data.toString("utf8");
          projectFiles.push({
            path: normPath,
            kind: "style",
            content,
            editable: false,
          });
        } else if (ASSET_EXTS.has(ext)) {
          const mimeMap: Record<string, string> = {
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".gif": "image/gif",
            ".webp": "image/webp",
            ".pdf": "application/pdf",
            ".eps": "application/postscript",
            ".ttf": "font/ttf",
            ".otf": "font/otf",
          };
          const mimeType = mimeMap[ext] || "application/octet-stream";
          const storageKey = `uploads/${workspaceId}/projects/${projectBundleId}/${normPath}`;
          const publicUrl = await putObject(storageKey, entry.data, mimeType);

          imageMap[normPath] = publicUrl;
          imageMap[normLower] = publicUrl;
          imageMap[base] = publicUrl;
          imageMap[baseLower] = publicUrl;
          imageMap[stemLower] = publicUrl;

          projectFiles.push({
            path: normPath,
            kind: "asset",
            url: publicUrl,
            editable: false,
          });

          if ([".png", ".jpg", ".jpeg", ".gif", ".webp"].includes(ext)) {
            extractedAssets.push({
              name: base,
              url: publicUrl,
              storagePath: storageKey,
              mimeType,
              size: entry.data.length,
            });
          }
        }
      }

      const resolveInputs = (texContent: string, currentFilePath: string, depth = 0): string => {
        if (depth > 6) return texContent;
        const uncommented = stripLatexCommentsSafe(texContent);
        const currentDir = path.posix.dirname(currentFilePath);
        return uncommented.replace(
          /\\(?:input|include)\{([^}]+)\}/gi,
          (_, targetName) => {
            const cleanTarget = targetName.trim().replace(/^\.\//, "").replace(/\\/g, "/");
            const relFromDir =
              currentDir && currentDir !== "."
                ? `${currentDir}/${cleanTarget}`
                : cleanTarget;
            const relLower = relFromDir.toLowerCase();
            const cleanLower = cleanTarget.toLowerCase();
            const baseTarget = path.posix.basename(cleanTarget);
            const baseLower = baseTarget.toLowerCase();

            const candidates = [
              relFromDir,
              `${relFromDir}.tex`,
              relLower,
              `${relLower}.tex`,
              cleanTarget,
              `${cleanTarget}.tex`,
              cleanLower,
              `${cleanLower}.tex`,
              baseTarget,
              `${baseTarget}.tex`,
              baseLower,
              `${baseLower}.tex`,
            ];

            for (const c of candidates) {
              const exactPath = Object.keys(texFilesByPath).find(
                (p) => p.toLowerCase() === c.toLowerCase()
              );
              if (exactPath) {
                return "\n" + resolveInputs(texFilesByPath[exactPath], exactPath, depth + 1) + "\n";
              }
              if (texLookup[c]) {
                return "\n" + resolveInputs(texLookup[c], currentFilePath, depth + 1) + "\n";
              }
            }
            return "";
          }
        );
      };

      // Find the root .tex file: if multiple files have \documentclass, pick the one with the largest resolved content
      const texPaths = Object.keys(texFilesByPath);
      const docClassCandidates = texPaths.filter((p) =>
        /\\documentclass/i.test(texFilesByPath[p])
      );

      let detectedMain = "";
      if (docClassCandidates.length > 1) {
        let bestLen = -1;
        for (const cand of docClassCandidates) {
          const resolvedLen = resolveInputs(texFilesByPath[cand], cand).length;
          if (resolvedLen > bestLen) {
            bestLen = resolvedLen;
            detectedMain = cand;
          }
        }
      } else {
        detectedMain =
          docClassCandidates[0] ||
          texPaths.find((p) =>
            /^(main|report|thesis|paper)\.tex$/i.test(path.basename(p))
          ) ||
          texPaths[0];
      }

      if (!detectedMain) {
        return NextResponse.json(
          { error: "No .tex files found inside the uploaded .zip archive." },
          { status: 400 }
        );
      }

      mainFile = detectedMain;

      // Mark mainFile and parse editable sub-.tex files into Tiptap JSON for Visual editing
      for (const pf of projectFiles) {
        if (pf.path === mainFile) {
          pf.isMain = true;
        } else if (pf.kind === "tex" && pf.content) {
          try {
            const subParsed = parseLatexToTiptapJson(
              pf.content,
              imageMap,
              path.basename(pf.path, ".tex")
            );
            pf.contentJson = subParsed.contentJson;
          } catch {}
        }
      }

      combinedLatex = resolveInputs(texFilesByPath[mainFile], mainFile);
    } else if (fileName.endsWith(".tex")) {
      combinedLatex = buffer.toString("utf8");
      mainFile = file.name;
      projectFiles.push({
        path: mainFile,
        kind: "tex",
        content: combinedLatex,
        editable: true,
      });
    } else {
      return NextResponse.json(
        { error: "Please upload a .zip template archive or a .tex file." },
        { status: 400 }
      );
    }

    const fallbackTitle = file.name.replace(/\.(zip|tex)$/i, "");
    const parsed = parseLatexToTiptapJson(
      combinedLatex,
      imageMap,
      fallbackTitle
    );

    return NextResponse.json({
      success: true,
      title: parsed.title,
      useChapters: parsed.useChapters,
      templateId: parsed.useChapters
        ? "university-blackbook"
        : "standard-preprint",
      customPreamble: parsed.customPreamble,
      contentJson: parsed.contentJson,
      rawLatex: combinedLatex,
      mainFile,
      projectBundleId,
      projectFiles,
      extractedAssets,
      extractedImagesCount: extractedAssets.length,
    });
  } catch (err: any) {
    console.error("Template import error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to import template" },
      { status: 500 }
    );
  }
}
