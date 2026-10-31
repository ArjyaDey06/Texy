import {
  serializeHeading,
  serializeParagraph,
  serializeBulletList,
  serializeOrderedList,
  serializeBlockquote,
  serializeCodeBlock,
  serializeImage,
  serializeTable,
} from "./nodes";
import { wrapInTemplate } from "./templates";

export interface SerializerOptions {
  templateId?: string;
  title?: string;
  authors?: string[];
  date?: string;
}

export function serializeNode(node: any): string {
  if (!node || !node.type) return "";

  switch (node.type) {
    case "doc":
      return (node.content || []).map(serializeNode).join("");
    case "heading":
      return serializeHeading(node);
    case "paragraph":
      return serializeParagraph(node);
    case "bulletList":
      return serializeBulletList(node, serializeNode);
    case "orderedList":
      return serializeOrderedList(node, serializeNode);
    case "blockquote":
      return serializeBlockquote(node, serializeNode);
    case "codeBlock":
      return serializeCodeBlock(node);
    case "image":
      return serializeImage(node);
    case "table":
      return serializeTable(node);
    case "horizontalRule":
      return "\\vspace{1em}\\hrule\\vspace{1em}\n\n";
    default:
      if (node.content && Array.isArray(node.content)) {
        return node.content.map(serializeNode).join("");
      }
      return "";
  }
}

export function serializeDocumentToLatex(
  docJson: any,
  options: SerializerOptions = {}
): string {
  if (!docJson) return "";

  let title = options.title;
  let bodyContent = "";

  // If top node is heading level 1, use it as paper title if not already provided
  const content = docJson.content || [];
  let startIndex = 0;
  if (content.length > 0 && content[0].type === "heading" && content[0].attrs?.level === 1) {
    if (!title && content[0].content) {
      title = content[0].content.map((c: any) => c.text || "").join("");
    }
    // skip the first heading in body so it's not duplicated with \maketitle
    startIndex = 1;
  }

  for (let i = startIndex; i < content.length; i++) {
    bodyContent += serializeNode(content[i]);
  }

  return wrapInTemplate(bodyContent, {
    ...options,
    title: title || "Untitled Research Paper",
  });
}
