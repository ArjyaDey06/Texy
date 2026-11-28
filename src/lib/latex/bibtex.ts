export interface BibEntry {
  key: string;
  type: string; // article, inproceedings, book, misc
  title: string;
  author: string;
  year: string;
  venue?: string;
  url?: string;
  raw: string;
}

function extractBalancedValue(str: string, startIdx: number): { value: string; endIdx: number } {
  const ch = str[startIdx];
  if (ch === "{" || ch === '"') {
    const closeCh = ch === "{" ? "}" : '"';
    let depth = ch === "{" ? 1 : 0;
    let i = startIdx + 1;
    let out = "";
    while (i < str.length) {
      const c = str[i];
      if (ch === "{") {
        if (c === "{") depth++;
        else if (c === "}") {
          depth--;
          if (depth === 0) return { value: out.trim(), endIdx: i + 1 };
        }
      } else {
        if (c === '"' && str[i - 1] !== "\\") {
          return { value: out.trim(), endIdx: i + 1 };
        }
      }
      out += c;
      i++;
    }
    return { value: out.trim(), endIdx: i };
  }
  // Bareword (e.g. year = 2024)
  let i = startIdx;
  while (i < str.length && !/[,}\s]/.test(str[i])) i++;
  return { value: str.slice(startIdx, i).trim(), endIdx: i };
}

export function parseBibtex(bibContent: string): BibEntry[] {
  if (!bibContent || !bibContent.trim()) return [];
  const entries: BibEntry[] = [];
  const headerRegex = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/g;
  let match: RegExpExecArray | null;

  while ((match = headerRegex.exec(bibContent)) !== null) {
    const type = match[1].toLowerCase();
    const key = match[2].trim();
    const bodyStart = match.index + match[0].length;

    // Find matching closing brace for the @entry{...}
    let depth = 1;
    let i = bodyStart;
    while (i < bibContent.length && depth > 0) {
      if (bibContent[i] === "{") depth++;
      else if (bibContent[i] === "}") depth--;
      i++;
    }
    const raw = bibContent.slice(match.index, i);
    const body = bibContent.slice(bodyStart, Math.max(bodyStart, i - 1));

    const fields: Record<string, string> = {};
    let cursor = 0;
    while (cursor < body.length) {
      const eqIdx = body.indexOf("=", cursor);
      if (eqIdx === -1) break;
      const fieldName = body
        .slice(cursor, eqIdx)
        .replace(/^[,\s]+/, "")
        .trim()
        .toLowerCase();
      let valStart = eqIdx + 1;
      while (valStart < body.length && /\s/.test(body[valStart])) valStart++;
      if (valStart >= body.length) break;

      const { value, endIdx } = extractBalancedValue(body, valStart);
      if (fieldName) {
        fields[fieldName] = value.replace(/\s+/g, " ").replace(/[{}]/g, "").trim();
      }
      cursor = endIdx;
      const commaIdx = body.indexOf(",", cursor);
      if (commaIdx === -1) break;
      cursor = commaIdx + 1;
    }

    entries.push({
      key,
      type,
      title: fields.title || key,
      author: fields.author || "Unknown Author",
      year: fields.year || "",
      venue: fields.journal || fields.booktitle || fields.publisher || "",
      url: fields.url || "",
      raw,
    });
  }

  return entries;
}

export function generateBibKey(author: string, year: string, title: string): string {
  const firstAuthor = (author || "author")
    .split(/\band\b|,/i)[0]
    .trim()
    .split(/\s+/)
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "ref";
  const cleanYear = (year || "").replace(/[^0-9]/g, "").slice(0, 4) || "2026";
  const firstWord = (title || "paper")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .find((w) => w.length > 3) || "paper";
  return `${firstAuthor}${cleanYear}${firstWord}`;
}

export function formatShortCitationLabel(entry: Pick<BibEntry, "author" | "year" | "key">): string {
  const firstAuthor = (entry.author || "").split(/\band\b|,/i)[0].trim();
  const lastName = firstAuthor.split(/\s+/).pop() || entry.key;
  const hasMultiple = /\band\b/i.test(entry.author || "");
  const authorPart = hasMultiple ? `${lastName} et al.` : lastName;
  return entry.year ? `${authorPart}, ${entry.year}` : authorPart;
}

export function serializeBibEntry(input: {
  key?: string;
  type?: string;
  title: string;
  author: string;
  year: string;
  venue?: string;
  url?: string;
}): string {
  const type = input.type || "article";
  const key =
    (input.key || "").trim().replace(/[^a-zA-Z0-9_-]/g, "") ||
    generateBibKey(input.author, input.year, input.title);

  const lines = [
    `@${type}{${key},`,
    `  author = {${input.author.trim()}},`,
    `  title = {${input.title.trim()}},`,
  ];
  if (input.year.trim()) {
    lines.push(`  year = {${input.year.trim()}},`);
  }
  if (input.venue?.trim()) {
    const venueField = type === "inproceedings" ? "booktitle" : "journal";
    lines.push(`  ${venueField} = {${input.venue.trim()}},`);
  }
  if (input.url?.trim()) {
    lines.push(`  url = {${input.url.trim()}},`);
  }
  lines.push("}");
  return lines.join("\n");
}
