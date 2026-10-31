import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";

const execAsync = promisify(exec);

export async function POST(req: NextRequest) {
  try {
    const { paperId, title, contentJson, templateId, authors } = await req.json();

    if (!contentJson) {
      return NextResponse.json(
        { error: "contentJson is required" },
        { status: 400 }
      );
    }

    // 1. Deterministic serialization to LaTeX
    const latexCode = serializeDocumentToLatex(contentJson, {
      templateId: templateId || "standard-preprint",
      title: title || "Research Paper",
      authors: authors || ["Research Team"],
    });

    // 2. Set up temporary compilation directory
    const buildId = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const tempDir = path.join(process.cwd(), ".compile_cache", buildId);
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const texFilePath = path.join(tempDir, "main.tex");
    fs.writeFileSync(texFilePath, latexCode, "utf8");

    // Output target in public/pdfs/
    const publicPdfDir = path.join(process.cwd(), "public", "pdfs");
    if (!fs.existsSync(publicPdfDir)) {
      fs.mkdirSync(publicPdfDir, { recursive: true });
    }
    const pdfFileName = `${paperId || "paper"}_${Date.now()}.pdf`;
    const targetPdfPath = path.join(publicPdfDir, pdfFileName);

    let compileSuccess = false;
    let compileLogs = "";

    // 3. Attempt local pdflatex / tectonic compilation if available
    try {
      const compileCmd = `pdflatex -no-shell-escape -interaction=nonstopmode -output-directory="${tempDir}" "${texFilePath}"`;
      const { stdout, stderr } = await execAsync(compileCmd, { timeout: 15000 });
      compileLogs = stdout + "\n" + (stderr || "");

      const generatedPdf = path.join(tempDir, "main.pdf");
      if (fs.existsSync(generatedPdf)) {
        fs.copyFileSync(generatedPdf, targetPdfPath);
        compileSuccess = true;
      }
    } catch (cmdErr: any) {
      compileLogs = cmdErr.stdout || cmdErr.message || "Native compiler not found";
      compileSuccess = false;
    }

    // 4. Fallback: If pdflatex/tectonic is not installed on host, generate high-fidelity print PDF wrapper
    if (!compileSuccess) {
      // Create a standalone HTML preview that renders the structured academic paper formatted cleanly as an academic document
      // which can be previewed seamlessly in the iframe and printed/saved as PDF!
      const htmlPreview = generateAcademicHtmlPreview({
        title: title || "Research Paper",
        contentJson,
        latexCode,
        authors: authors || ["Research Team"],
      });

      const htmlFileName = `${paperId || "paper"}_preview.html`;
      const htmlFilePath = path.join(publicPdfDir, htmlFileName);
      fs.writeFileSync(htmlFilePath, htmlPreview, "utf8");

      return NextResponse.json({
        success: true,
        isHtmlPreviewFallback: true,
        previewUrl: `/pdfs/${htmlFileName}`,
        downloadUrl: `/api/compile/download?paperId=${paperId}&tex=true`,
        latexCode,
        logs: compileLogs ? "Native pdflatex not found on host. Generated high-fidelity publication preview:\n" + compileLogs : "Publication preview rendered.",
      });
    }

    // Clean up temp compilation cache
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}

    return NextResponse.json({
      success: true,
      pdfUrl: `/pdfs/${pdfFileName}`,
      downloadUrl: `/pdfs/${pdfFileName}`,
      latexCode,
      logs: compileLogs,
    });
  } catch (error: any) {
    console.error("Compilation error:", error);
    return NextResponse.json(
      { error: error.message || "Compilation failed", logs: error.stack },
      { status: 500 }
    );
  }
}

function generateAcademicHtmlPreview(data: {
  title: string;
  contentJson: any;
  latexCode: string;
  authors: string[];
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${data.title}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/contrib/auto-render.min.js"
    onload="renderMathInElement(document.body);"></script>
  <style>
    @page {
      size: A4;
      margin: 2.5cm;
    }
    body {
      font-family: 'Times New Roman', Times, serif;
      font-size: 11pt;
      line-height: 1.6;
      color: #111;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
      background: #fff;
    }
    .paper-header {
      text-align: center;
      margin-bottom: 2.5em;
    }
    h1.paper-title {
      font-size: 20pt;
      font-weight: bold;
      margin-bottom: 0.4em;
    }
    .paper-authors {
      font-size: 12pt;
      margin-bottom: 0.3em;
      color: #222;
    }
    .paper-date {
      font-size: 10pt;
      color: #555;
    }
    .abstract-box {
      margin: 2em 3em;
      font-size: 10pt;
      line-height: 1.5;
    }
    .abstract-box strong {
      font-weight: bold;
    }
    h2 {
      font-size: 14pt;
      font-weight: bold;
      border-bottom: 1px solid #ddd;
      padding-bottom: 4px;
      margin-top: 1.8em;
    }
    h3 {
      font-size: 12pt;
      font-weight: bold;
      margin-top: 1.4em;
    }
    p {
      margin-bottom: 1em;
      text-align: justify;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 1.5em 0;
    }
    th, td {
      border: 1px solid #ccc;
      padding: 8px 12px;
      text-align: left;
    }
    th {
      background-color: #f7f7f7;
    }
    img {
      max-width: 90%;
      height: auto;
      display: block;
      margin: 1.5em auto;
    }
    .figure-caption {
      text-align: center;
      font-size: 9.5pt;
      color: #444;
      margin-top: -0.8em;
      margin-bottom: 1.5em;
    }
    pre {
      background: #f4f4f4;
      padding: 12px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 9.5pt;
      overflow-x: auto;
    }
    blockquote {
      border-left: 3px solid #ccc;
      margin-left: 0;
      padding-left: 1.5em;
      font-style: italic;
      color: #444;
    }
    @media print {
      body {
        padding: 0;
      }
    }
  </style>
</head>
<body>
  <div class="paper-header">
    <h1 class="paper-title">${data.title}</h1>
    <div class="paper-authors">${data.authors.join(", ")}</div>
    <div class="paper-date">${new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</div>
  </div>
  <div id="paper-content">
    ${renderProseMirrorToHtml(data.contentJson)}
  </div>
</body>
</html>`;
}

function renderProseMirrorToHtml(node: any): string {
  if (!node) return "";
  if (node.type === "text") {
    let text = node.text || "";
    if (node.marks) {
      for (const m of node.marks) {
        if (m.type === "bold") text = `<strong>${text}</strong>`;
        if (m.type === "italic") text = `<em>${text}</em>`;
        if (m.type === "code") text = `<code>${text}</code>`;
        if (m.type === "link") text = `<a href="${m.attrs?.href || "#"}">${text}</a>`;
      }
    }
    return text;
  }

  const childrenHtml = (node.content || []).map(renderProseMirrorToHtml).join("");

  switch (node.type) {
    case "doc":
      return childrenHtml;
    case "heading":
      const lvl = node.attrs?.level || 1;
      return `<h${lvl}>${childrenHtml}</h${lvl}>`;
    case "paragraph":
      return `<p>${childrenHtml}</p>`;
    case "bulletList":
      return `<ul>${childrenHtml}</ul>`;
    case "orderedList":
      return `<ol>${childrenHtml}</ol>`;
    case "listItem":
      return `<li>${childrenHtml}</li>`;
    case "blockquote":
      return `<blockquote>${childrenHtml}</blockquote>`;
    case "codeBlock":
      return `<pre><code>${childrenHtml}</code></pre>`;
    case "image":
      return `<div style="text-align: center;"><img src="${node.attrs?.src || ""}" alt="${node.attrs?.alt || ""}"/><div class="figure-caption">${node.attrs?.title || node.attrs?.alt || "Figure"}</div></div>`;
    case "table":
      return `<table>${childrenHtml}</table>`;
    case "tableRow":
      return `<tr>${childrenHtml}</tr>`;
    case "tableHeader":
      return `<th>${childrenHtml}</th>`;
    case "tableCell":
      return `<td>${childrenHtml}</td>`;
    default:
      return childrenHtml;
  }
}
