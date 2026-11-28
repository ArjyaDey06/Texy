import {
  serializeHeading,
  serializeParagraph,
  serializeBulletList,
  serializeOrderedList,
  serializeBlockquote,
  serializeCodeBlock,
  serializeImage,
  serializeTable,
  serializeInlineContent,
} from "./nodes";
import { TEMPLATE_CONFIGS, wrapInTemplate } from "./templates";

export interface SerializerOptions {
  templateId?: string;
  title?: string;
  authors?: string[];
  date?: string;
  autoIndex?: boolean;
  useChapters?: boolean;
  customPreamble?: string;
}

export function serializeBodyOnlyToLatex(
  docJson: any,
  options: { useChapters?: boolean } = {}
): string {
  if (!docJson) return "";
  const useChapters = Boolean(options.useChapters);
  let bodyContent = "";
  let figureCounter = 0;
  let tableCounter = 0;
  const content = docJson.content || [];

  const serializeChildNode = (node: any, pendingTableCaption?: string): string => {
    if (!node || !node.type) return "";
    switch (node.type) {
      case "doc":
        return (node.content || []).map((n: any) => serializeChildNode(n)).join("");
      case "heading":
        return serializeHeading(node, useChapters);
      case "paragraph":
        return serializeParagraph(node);
      case "bulletList":
        return serializeBulletList(node, (n) => serializeChildNode(n));
      case "orderedList":
        return serializeOrderedList(node, (n) => serializeChildNode(n));
      case "blockquote":
        return serializeBlockquote(node, (n) => serializeChildNode(n));
      case "codeBlock":
        return serializeCodeBlock(node);
      case "image":
        figureCounter++;
        return serializeImage(node, figureCounter);
      case "table":
        tableCounter++;
        return serializeTable(node, tableCounter, pendingTableCaption);
      case "horizontalRule":
        return "\\vspace{1em}\\hrule\\vspace{1em}\n\n";
      default:
        if (node.content && Array.isArray(node.content)) {
          return node.content.map((n: any) => serializeChildNode(n)).join("");
        }
        return "";
    }
  };

  for (let i = 0; i < content.length; i++) {
    const node = content[i];
    if (
      node.type === "paragraph" &&
      i + 1 < content.length &&
      content[i + 1].type === "table"
    ) {
      const inlineText = serializeInlineContent(node.content).trim();
      if (/^(\\textbf\{)?table(\s*\d*(?:\.\d+)?)?\s*[:.\-]/i.test(inlineText)) {
        const cleanCap = inlineText
          .replace(/^(\\textbf\{)?table(\s*\d*(?:\.\d+)?)?\s*[:.\-]\s*(\})?/i, "")
          .replace(/\}$/, "")
          .trim();
        tableCounter++;
        bodyContent += serializeTable(content[i + 1], tableCounter, cleanCap);
        i++;
        continue;
      }
    }
    bodyContent += serializeChildNode(node);
  }

  return bodyContent.trim() + "\n";
}

export function serializeDocumentToLatex(
  docJson: any,
  options: SerializerOptions = {}
): string {
  if (!docJson) return "";

  const config =
    TEMPLATE_CONFIGS[options.templateId || "standard-preprint"] ||
    TEMPLATE_CONFIGS["standard-preprint"];

  const useChapters =
    options.useChapters !== undefined
      ? options.useChapters
      : Boolean(config.useChapters);

  let title = options.title;
  let abstractText = "";
  let bodyContent = "";
  let figureCounter = 0;
  let tableCounter = 0;

  const content = docJson.content || [];
  let startIndex = 0;

  // If the first node is a Heading 1 that matches the paper title (or when not in chapter mode), use it as document title
  if (
    content.length > 0 &&
    content[0].type === "heading" &&
    content[0].attrs?.level === 1
  ) {
    const firstHeadingText = (content[0].content || [])
      .map((c: any) => c.text || "")
      .join("")
      .trim();

    if (!title && firstHeadingText) {
      title = firstHeadingText;
    }

    // Skip the first H1 only if it is the paper title itself and not "Chapter 1: ..."
    const isExplicitChapter = /^chapter\s+\d+/i.test(firstHeadingText);
    if (!isExplicitChapter && (!useChapters || firstHeadingText.toLowerCase() === (title || "").toLowerCase())) {
      startIndex = 1;
    }
  }

  const serializeChildNode = (node: any, pendingTableCaption?: string): string => {
    if (!node || !node.type) return "";

    switch (node.type) {
      case "doc":
        return (node.content || []).map((n: any) => serializeChildNode(n)).join("");
      case "heading":
        return serializeHeading(node, useChapters);
      case "paragraph":
        return serializeParagraph(node);
      case "bulletList":
        return serializeBulletList(node, (n) => serializeChildNode(n));
      case "orderedList":
        return serializeOrderedList(node, (n) => serializeChildNode(n));
      case "blockquote":
        return serializeBlockquote(node, (n) => serializeChildNode(n));
      case "codeBlock":
        return serializeCodeBlock(node);
      case "image":
        figureCounter++;
        return serializeImage(node, figureCounter);
      case "table":
        tableCounter++;
        return serializeTable(node, tableCounter, pendingTableCaption);
      case "horizontalRule":
        return "\\vspace{1em}\\hrule\\vspace{1em}\n\n";
      default:
        if (node.content && Array.isArray(node.content)) {
          return node.content.map((n: any) => serializeChildNode(n)).join("");
        }
        return "";
    }
  };

  for (let i = startIndex; i < content.length; i++) {
    const node = content[i];

    // Check if paragraph is an Abstract so we can place it cleanly in Front Matter
    if (node.type === "paragraph") {
      const inlineText = serializeInlineContent(node.content).trim();
      if (
        inlineText.toLowerCase().startsWith("\\textbf{abstract:}") ||
        inlineText.toLowerCase().startsWith("abstract:")
      ) {
        abstractText = inlineText
          .replace(/^(\\textbf\{abstract:\}|abstract:)/i, "")
          .trim();
        continue;
      }

      // Check if this paragraph is a Table Caption right before a table node (e.g. "Table: Performance Comparison")
      if (
        i + 1 < content.length &&
        content[i + 1].type === "table" &&
        /^(\\textbf\{)?table(\s*\d*(?:\.\d+)?)?\s*[:.\-]/i.test(inlineText)
      ) {
        const cleanCap = inlineText
          .replace(/^(\\textbf\{)?table(\s*\d*(?:\.\d+)?)?\s*[:.\-]\s*(\})?/i, "")
          .replace(/\}$/, "")
          .trim();
        tableCounter++;
        bodyContent += serializeTable(content[i + 1], tableCounter, cleanCap);
        i++; // skip the table node since we just serialized it with its caption
        continue;
      }
    }

    bodyContent += serializeChildNode(node);
  }

  return wrapInTemplate(bodyContent, {
    ...options,
    title: title || "Untitled Research Paper",
    abstractText,
    useChapters,
    hasFigures: figureCounter > 0,
    hasTables: tableCounter > 0,
  });
}
