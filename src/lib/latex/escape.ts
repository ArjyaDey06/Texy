/**
 * Safely escapes special LaTeX characters in text content.
 * Does not escape content inside raw math expressions.
 */
export function escapeLatex(text: string): string {
  if (!text) return "";
  return text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}

/**
 * Escapes LaTeX text while preserving inline math ($...$) and display math ($$...$$).
 */
export function escapeLatexPreservingMath(text: string): string {
  if (!text) return "";
  const parts = text.split(
    /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$[^$\n]+?\$|\\\([\s\S]*?\\\))/g
  );
  return parts
    .map((part) => {
      if (
        (part.startsWith("$$") && part.endsWith("$$")) ||
        (part.startsWith("\\[") && part.endsWith("\\]")) ||
        (part.startsWith("$") && part.endsWith("$")) ||
        (part.startsWith("\\(") && part.endsWith("\\)"))
      ) {
        return part;
      }
      return escapeLatex(part);
    })
    .join("");
}
