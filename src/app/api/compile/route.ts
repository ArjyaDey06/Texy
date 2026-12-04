import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";
import {
  verifyFirebaseUser,
  isValidId,
  sanitizeRelativePath,
} from "@/lib/server/auth";
import {
  listObjects,
  getObject,
  putObject,
  deleteObject,
  extractStorageKeyFromUrl,
} from "@/lib/server/storage";
import { createZipBuffer, ZipEntry } from "@/lib/server/zip";
import type { ProjectFile } from "@/types";

const execFileAsync = promisify(execFile);

let availableCompiler: "tectonic" | "pdflatex" | null = null;
let resolvedTectonicBin: string | null = null;

function findTectonicBinary(): string | null {
  if (resolvedTectonicBin) return resolvedTectonicBin;
  const binName = process.platform === "win32" ? "tectonic.exe" : "tectonic";
  const localBin = path.join(process.cwd(), "bin", binName);
  if (fs.existsSync(localBin)) {
    resolvedTectonicBin = localBin;
    return localBin;
  }
  return null;
}

async function checkCompiler(): Promise<"tectonic" | "pdflatex" | null> {
  if (availableCompiler) return availableCompiler;

  const localTectonic = findTectonicBinary();
  if (localTectonic) {
    try {
      await execFileAsync(localTectonic, ["--version"], { timeout: 3500 });
      availableCompiler = "tectonic";
      return availableCompiler;
    } catch {}
  }

  try {
    await execFileAsync("tectonic", ["--version"], { timeout: 2500 });
    availableCompiler = "tectonic";
    return availableCompiler;
  } catch {}

  try {
    await execFileAsync("pdflatex", ["--version"], { timeout: 2500 });
    availableCompiler = "pdflatex";
    return availableCompiler;
  } catch {
    return null;
  }
}

function preprocessLatex(source: string): string {
  let out = source;

  // Strip quotes inside \includegraphics{"filename.ext"}
  out = out.replace(
    /\\includegraphics(\[[^\]]*\])?\{"([^"]+)"\}/g,
    "\\includegraphics$1{$2}"
  );

  // Replace problematic Unicode punctuation with standard LaTeX ASCII sequences (skipping verbatim / lstlisting code blocks)
  const codeBlockSplit = out.split(
    /(\\begin\{(?:lstlisting|verbatim)\}(?:\[[^\]]*\])?[\s\S]*?\\end\{(?:lstlisting|verbatim)\})/gi
  );
  out = codeBlockSplit
    .map((chunk, idx) => {
      if (idx % 2 === 1) return chunk;
      return chunk
        .replace(/—/g, "---")
        .replace(/–/g, "--")
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'");
    })
    .join("");

  // Inject Listings definition for JavaScript if code snippets use language=JavaScript
  if (
    (/\\usepackage(\[[^\]]*\])?\{listings\}/i.test(out) ||
      /\\begin\{lstlisting\}/i.test(out)) &&
    /language\s*=\s*JavaScript/i.test(out) &&
    !/\\lstdefinelanguage\{JavaScript\}/i.test(out)
  ) {
    const jsListingDef = `
\\lstdefinelanguage{JavaScript}{
  keywords={typeof, new, true, false, catch, function, return, null, switch, var, if, in, while, do, else, case, break, const, let, async, await},
  keywordstyle=\\color{blue}\\bfseries,
  ndkeywords={class, export, boolean, throw, implements, import, this},
  ndkeywordstyle=\\color{darkgray}\\bfseries,
  identifierstyle=\\color{black},
  sensitive=false,
  comment=[l]{//},
  morecomment=[s]{/*}{*/},
  commentstyle=\\color{gray}\\ttfamily,
  stringstyle=\\color{purple}\\ttfamily,
  morestring=[b]',
  morestring=[b]"
}
`;
    if (out.includes("\\begin{document}")) {
      out = out.replace("\\begin{document}", `${jsListingDef}\n\\begin{document}`);
    } else {
      out = jsListingDef + "\n" + out;
    }
  }

  return out;
}

function collectDirZipEntries(baseDir: string, currentDir = baseDir): ZipEntry[] {
  const entries: ZipEntry[] = [];
  for (const item of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, item.name);
    if (item.isDirectory()) {
      entries.push(...collectDirZipEntries(baseDir, full));
    } else if (item.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, "/");
      entries.push({ path: rel, data: fs.readFileSync(full) });
    }
  }
  return entries;
}

function parseLogStats(logs: string): { errors: number; warnings: number } {
  const errorMatches = logs.match(/(?:^|\n)(?:error:|! )/gi) || [];
  const warningMatches = logs.match(/(?:^|\n)(?:warning:|LaTeX Warning:)/gi) || [];
  return {
    errors: errorMatches.length,
    warnings: warningMatches.length,
  };
}

export async function POST(req: NextRequest) {
  let tempDir: string | null = null;

  try {
    const authResult = await verifyFirebaseUser(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const {
      paperId,
      workspaceId,
      title,
      contentJson,
      templateId,
      autoIndex = true,
      useChapters,
      authors,
      latexCode: customLatex,
      projectFiles,
      mainFile,
    } = await req.json();

    if (!isValidId(workspaceId) || !isValidId(paperId)) {
      return NextResponse.json(
        { error: "Valid workspaceId and paperId are required" },
        { status: 400 }
      );
    }

    if (!contentJson && !customLatex && (!Array.isArray(projectFiles) || projectFiles.length === 0)) {
      return NextResponse.json(
        { error: "contentJson, latexCode, or projectFiles is required" },
        { status: 400 }
      );
    }

    const effectiveTemplate = templateId || "thesis-report";
    const effectiveUseChapters =
      useChapters !== undefined
        ? Boolean(useChapters)
        : effectiveTemplate === "thesis-report" ||
          effectiveTemplate === "university-blackbook";

    const latexCode =
      customLatex ||
      serializeDocumentToLatex(contentJson, {
        templateId: effectiveTemplate,
        title: title || "Research Paper",
        authors: authors || ["Research Team"],
        autoIndex: Boolean(autoIndex),
        useChapters: effectiveUseChapters,
      });

    // Create isolated temp directory in OS tmpdir
    const buildId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    tempDir = path.join(os.tmpdir(), "texy_compile", buildId);
    fs.mkdirSync(tempDir, { recursive: true });

    // Copy ONLY this workspace's uploaded assets from storage (never other workspaces!)
    const ALLOWED_GRAPHIC_EXTS = new Set([
      ".png", ".jpg", ".jpeg", ".gif", ".webp", ".eps", ".pdf",
    ]);
    const wsPrefix = `uploads/${workspaceId}/`;
    const wsObjects = await listObjects(wsPrefix);
    const topLevelAssets = wsObjects.filter(
      (obj) =>
        !obj.key.slice(wsPrefix.length).startsWith("projects/") &&
        ALLOWED_GRAPHIC_EXTS.has(path.extname(obj.key).toLowerCase())
    );

    await Promise.all(
      topLevelAssets.map(async (obj) => {
        const data = await getObject(obj.key);
        if (!data || !tempDir) return;
        const fileName = path.basename(obj.key);
        fs.writeFileSync(path.join(tempDir, fileName), data);
        const stripped = fileName.replace(/^\d+_/, "");
        if (stripped !== fileName && !fs.existsSync(path.join(tempDir, stripped))) {
          fs.writeFileSync(path.join(tempDir, stripped), data);
        }
      })
    );

    // Helper to download any /api/storage?key=uploads/... images referenced in \includegraphics
    // and rewrite the URLs to local filenames inside tempDir (prevents %2F from acting as a LaTeX comment!)
    const resolveStorageImagesInLatex = async (texSource: string): Promise<string> => {
      let resolved = preprocessLatex(texSource);
      const includeGraphicsRegex = /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g;
      let match: RegExpExecArray | null;
      while ((match = includeGraphicsRegex.exec(texSource)) !== null) {
        const imgPath = match[1].trim().replace(/^["']|["']$/g, "");
        const storageKey = extractStorageKeyFromUrl(imgPath);
        if (storageKey && storageKey.startsWith(`uploads/${workspaceId}/`)) {
          const data = await getObject(storageKey);
          if (data && tempDir) {
            const baseName = path.basename(storageKey);
            const cleanName = baseName.replace(/^\d+_/, "");
            fs.writeFileSync(path.join(tempDir, cleanName), data);
            resolved = resolved.split(imgPath).join(cleanName);
          }
        }
      }
      return resolved;
    };

    // Write project files (either multi-file Overleaf bundle or single main.tex)
    let entryRelPath = "main.tex";
    const hasProjectFiles = Array.isArray(projectFiles) && projectFiles.length > 0;

    if (hasProjectFiles) {
      const safeMain = sanitizeRelativePath(mainFile || "main.tex");
      entryRelPath = safeMain || "main.tex";

      for (const pf of projectFiles as ProjectFile[]) {
        const safePath = sanitizeRelativePath(pf.path);
        if (!safePath) continue;

        const destPath = path.join(tempDir, safePath);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });

        if (pf.kind === "asset" && pf.url) {
          const storageKey = extractStorageKeyFromUrl(pf.url);
          if (storageKey && storageKey.startsWith(`uploads/${workspaceId}/`)) {
            const data = await getObject(storageKey);
            if (data) fs.writeFileSync(destPath, data);
          }
        } else if (typeof pf.content === "string") {
          const fileContent =
            pf.kind === "tex"
              ? await resolveStorageImagesInLatex(pf.content)
              : pf.content;
          fs.writeFileSync(destPath, fileContent, "utf8");
        }
      }

      // Ensure main entry exists even if user only edited customLatex
      const mainDest = path.join(tempDir, entryRelPath);
      if (!fs.existsSync(mainDest) && latexCode) {
        fs.writeFileSync(mainDest, await resolveStorageImagesInLatex(latexCode), "utf8");
      }

      // Guard against saved/imported main .tex files that invoke \maketitle without \title{...}
      if (fs.existsSync(mainDest)) {
        const mainSrc = fs.readFileSync(mainDest, "utf8");
        if (
          /\\maketitle\b/.test(mainSrc) &&
          !/\\title\s*\{/.test(mainSrc) &&
          /\\begin\{document\}/.test(mainSrc)
        ) {
          const safeTitle = (title || "Research Paper").replace(/[\\{}%#$&_]/g, " ");
          const safeAuthors = (Array.isArray(authors) && authors.length > 0 ? authors : ["Research Team"])
            .join(" \\and ")
            .replace(/[%#$&_]/g, " ");
          const patched = mainSrc.replace(
            /\\begin\{document\}/,
            `\\title{${safeTitle}}\n\\author{${safeAuthors}}\n\\date{\\today}\n\\begin{document}`
          );
          fs.writeFileSync(mainDest, patched, "utf8");
        }
      }
    } else {
      const resolvedLatex = await resolveStorageImagesInLatex(latexCode);
      fs.writeFileSync(path.join(tempDir, entryRelPath), resolvedLatex, "utf8");
    }

    const entryFullPath = path.join(tempDir, entryRelPath);
    const entryDir = path.dirname(entryFullPath);
    const entryStem = path.basename(entryRelPath, path.extname(entryRelPath));

    // Remove any pre-existing PDF (e.g. report.pdf bundled inside an uploaded .zip) so we never serve a stale PDF
    const preExistingPdf = path.join(entryDir, `${entryStem}.pdf`);
    if (fs.existsSync(preExistingPdf)) {
      try { fs.unlinkSync(preExistingPdf); } catch {}
    }

    // If COMPILE_SERVICE_URL is configured, delegate compilation to the TeX Live + latexmk Docker service
    const compileServiceUrl = process.env.COMPILE_SERVICE_URL?.trim().replace(/\/+$/, "");
    if (compileServiceUrl) {
      const zipEntries = collectDirZipEntries(tempDir);
      const zipBuffer = createZipBuffer(zipEntries);
      const form = new FormData();
      form.append(
        "file",
        new Blob([new Uint8Array(zipBuffer)], { type: "application/zip" }),
        "project.zip"
      );
      if (hasProjectFiles && mainFile) {
        form.append("mainFile", entryRelPath);
      }

      const headers: Record<string, string> = {};
      const secret = process.env.COMPILE_SERVICE_SECRET?.trim();
      if (secret) headers["x-compile-secret"] = secret;

      const svcRes = await fetch(`${compileServiceUrl}/compile`, {
        method: "POST",
        headers,
        body: form,
        cache: "no-store",
      });

      const svcJson = await svcRes.json().catch(() => ({
        ok: false,
        log: "Invalid JSON response from compile service.",
        errors: ["! Compile service returned an invalid response."],
      }));

      const svcLogs = String(svcJson.log || "");
      const svcStats = parseLogStats(svcLogs);

      if (!svcRes.ok || !svcJson.ok || !svcJson.pdf) {
        return NextResponse.json(
          {
            success: false,
            error:
              (Array.isArray(svcJson.errors) && svcJson.errors[0]) ||
              "LaTeX compilation failed.",
            logs: svcLogs,
            errors: svcJson.errors || [],
            candidates: svcJson.candidates,
            stats: svcStats,
            latexCode,
          },
          { status: 422 }
        );
      }

      try {
        const oldPdfs = await listObjects(`pdfs/${paperId}_`);
        await Promise.all(
          oldPdfs
            .filter((o) => o.key.endsWith(".pdf"))
            .map((o) => deleteObject(o.key))
        );
      } catch {}

      const pdfKey = `pdfs/${paperId}_${Date.now()}.pdf`;
      const pdfBuffer = Buffer.from(svcJson.pdf, "base64");
      const pdfUrl = await putObject(pdfKey, pdfBuffer, "application/pdf");

      return NextResponse.json({
        success: true,
        pdfUrl,
        downloadUrl: `/api/compile/download?paperId=${paperId}&format=pdf`,
        latexCode,
        logs: svcLogs,
        mainFile: svcJson.mainFile || entryRelPath,
        stats: svcStats,
      });
    }

    // If mainFile is inside a folder (e.g. "M.A.S.T.E.R/report.tex") AND references "\input{M.A.S.T.E.R/...",
    // run the compiler from tempDir so relative \input{M.A.S.T.E.R/...} paths resolve!
    let compileCwd = entryDir;
    const relDir = path.dirname(entryRelPath).replace(/\\/g, "/");
    if (relDir && relDir !== ".") {
      try {
        const entryContent = fs.readFileSync(entryFullPath, "utf8");
        const topSeg = relDir.split("/")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`\\\\(?:input|include|includegraphics)(?:\\[[^\\]]*\\])?\\{${topSeg}/`, "i").test(entryContent)) {
          compileCwd = tempDir;
        }
      } catch {}
    }

    let compileSuccess = false;
    let compileLogs = "";

    const compiler = await checkCompiler();
    if (!compiler) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No LaTeX compiler (tectonic or pdflatex) is available on this server.",
          logs: "Install Tectonic or TeX Live to compile PDFs.",
        },
        { status: 503 }
      );
    }

    const env = {
      ...process.env,
      LOCALAPPDATA:
        process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
      APPDATA:
        process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
    };

    let generatedPdfPath: string | null = null;
    try {
      if (compiler === "tectonic") {
        const tectonicBin = findTectonicBinary() || "tectonic";
        const { stdout, stderr } = await execFileAsync(
          tectonicBin,
          ["-Z", "continue-on-errors", "-o", entryDir, entryFullPath],
          { cwd: compileCwd, timeout: 90000, env, maxBuffer: 10 * 1024 * 1024 }
        );
        compileLogs = [stdout, stderr].filter(Boolean).join("\n");
      } else {
        const args = [
          "-no-shell-escape",
          "-interaction=nonstopmode",
          `-output-directory=${entryDir}`,
          entryFullPath,
        ];
        await execFileAsync("pdflatex", args, {
          cwd: compileCwd,
          timeout: 30000,
          env,
          maxBuffer: 10 * 1024 * 1024,
        });

        const hasBib =
          hasProjectFiles &&
          (projectFiles as ProjectFile[]).some((f) => f.kind === "bib");
        if (hasBib) {
          try {
            await execFileAsync("bibtex", [entryStem], {
              cwd: compileCwd,
              timeout: 15000,
              env,
            });
          } catch {}
        }

        const { stdout, stderr } = await execFileAsync("pdflatex", args, {
          cwd: compileCwd,
          timeout: 30000,
          env,
          maxBuffer: 10 * 1024 * 1024,
        });
        compileLogs = [stdout, stderr].filter(Boolean).join("\n");
      }

      const candidatePdf = path.join(entryDir, `${entryStem}.pdf`);
      if (fs.existsSync(candidatePdf)) {
        generatedPdfPath = candidatePdf;
        compileSuccess = true;
      }
    } catch (cmdErr: any) {
      compileLogs = [cmdErr.stdout, cmdErr.stderr, cmdErr.message]
        .filter(Boolean)
        .join("\n");

      const candidatePdf = path.join(entryDir, `${entryStem}.pdf`);
      if (fs.existsSync(candidatePdf)) {
        generatedPdfPath = candidatePdf;
        compileSuccess = true;
      }
    }

    const logFile = path.join(entryDir, `${entryStem}.log`);
    if (!compileSuccess && fs.existsSync(logFile)) {
      try {
        const logTail = fs.readFileSync(logFile, "utf8").slice(-6000);
        compileLogs = `${compileLogs}\n\n--- LaTeX .log tail ---\n${logTail}`;
      } catch {}
    }

    const stats = parseLogStats(compileLogs);

    if (!compileSuccess || !generatedPdfPath) {
      return NextResponse.json(
        {
          success: false,
          error: "LaTeX compilation failed. Check compiler logs for details.",
          logs: compileLogs || "No PDF was generated.",
          stats,
          latexCode,
        },
        { status: 422 }
      );
    }

    // Remove previous PDFs for this paperId in storage, then upload new PDF
    try {
      const oldPdfs = await listObjects(`pdfs/${paperId}_`);
      await Promise.all(
        oldPdfs
          .filter((o) => o.key.endsWith(".pdf"))
          .map((o) => deleteObject(o.key))
      );
    } catch {}

    const pdfKey = `pdfs/${paperId}_${Date.now()}.pdf`;
    const pdfBuffer = fs.readFileSync(generatedPdfPath);
    const pdfUrl = await putObject(pdfKey, pdfBuffer, "application/pdf");

    return NextResponse.json({
      success: true,
      pdfUrl,
      downloadUrl: `/api/compile/download?paperId=${paperId}&format=pdf`,
      latexCode,
      logs: compileLogs,
      stats,
    });
  } catch (error: any) {
    console.error("Compilation error:", error);
    return NextResponse.json(
      { error: error.message || "Compilation failed" },
      { status: 500 }
    );
  } finally {
    if (tempDir) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {}
    }
  }
}
