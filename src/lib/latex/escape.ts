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
 * Escapes LaTeX text while preserving:
 * - Already-escaped literal dollars (\$), so currency like \$2.5B never opens math mode
 * - Display math ($$...$$ and \[...\])
 * - Inline math (\(...\) and Pandoc-safe $...$ that have no leading/trailing space and aren't currency like "$10 to $20")
 */
const MATH_OR_ESCAPED_DOLLAR_REGEX =
  /(\\\$|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|(?<!\\)\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)(?<!\\)\$(?![0-9]))/g;

export function escapeLatexPreservingMath(text: string): string {
  if (!text) return "";
  const parts = text.split(MATH_OR_ESCAPED_DOLLAR_REGEX);
  return parts
    .map((part) => {
      if (!part) return "";
      if (part === "\\$") return "\\$";
      if (
        (part.startsWith("$$") && part.endsWith("$$")) ||
        (part.startsWith("\\[") && part.endsWith("\\]")) ||
        (part.startsWith("\\(") && part.endsWith("\\)")) ||
        (part.startsWith("$") && part.endsWith("$") && part.length >= 3)
      ) {
        return part;
      }
      return escapeLatex(part);
    })
    .join("");
}
