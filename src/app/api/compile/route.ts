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

  // Replace problematic Unicode punctuation with standard LaTeX ASCII sequences
  out = out
    .replace(/—/g, "---")
    .replace(/–/g, "--")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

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

    // Create isolated temp directory
    const buildId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    tempDir = path.join(process.cwd(), ".compile_cache", buildId);
    fs.mkdirSync(tempDir, { recursive: true });

    // Copy ONLY this workspace's uploaded assets (never other workspaces!)
    const ALLOWED_GRAPHIC_EXTS = new Set([
      ".png", ".jpg", ".jpeg", ".gif", ".webp", ".eps", ".pdf",
    ]);
    const wsUploadDir = path.join(process.cwd(), "public", "uploads", workspaceId);

    if (fs.existsSync(wsUploadDir)) {
      const entries = fs.readdirSync(wsUploadDir);
      for (const file of entries) {
        const srcPath = path.join(wsUploadDir, file);
        try {
          if (!fs.statSync(srcPath).isFile()) continue;
        } catch {
          continue;
        }
        const ext = path.extname(file).toLowerCase();
        if (!ALLOWED_GRAPHIC_EXTS.has(ext)) continue;

        fs.copyFileSync(srcPath, path.join(tempDir, file));
        const stripped = file.replace(/^\d+_/, "");
        if (stripped !== file && !fs.existsSync(path.join(tempDir, stripped))) {
          fs.copyFileSync(srcPath, path.join(tempDir, stripped));
        }
      }
    }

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

        if (pf.kind === "asset" && pf.url && pf.url.startsWith(`/uploads/${workspaceId}/`)) {
          const diskRel = pf.url.replace(/^\/+/, "");
          const srcDisk = path.join(process.cwd(), "public", diskRel);
          if (fs.existsSync(srcDisk)) {
            fs.copyFileSync(srcDisk, destPath);
          }
        } else if (typeof pf.content === "string") {
          const fileContent =
            pf.kind === "tex" ? preprocessLatex(pf.content) : pf.content;
          fs.writeFileSync(destPath, fileContent, "utf8");
        }
      }

      // Ensure main entry exists even if user only edited customLatex
      const mainDest = path.join(tempDir, entryRelPath);
      if (!fs.existsSync(mainDest) && latexCode) {
        fs.writeFileSync(mainDest, preprocessLatex(latexCode), "utf8");
      }
    } else {
      let resolvedLatex = preprocessLatex(latexCode);

      // Rewrite /uploads/<workspaceId>/... paths in \includegraphics to local filenames
      const includeGraphicsRegex = /\\includegraphics(\[[^\]]*\])?\{([^}]+)\}/g;
      let match: RegExpExecArray | null;
      while ((match = includeGraphicsRegex.exec(latexCode)) !== null) {
        const imgPath = match[2].trim().replace(/^["']|["']$/g, "");
        if (imgPath.startsWith(`/uploads/${workspaceId}/`)) {
          const relFromPublic = imgPath.replace(/^\/+/, "");
          const safeRel = sanitizeRelativePath(relFromPublic);
          if (safeRel) {
            const diskPath = path.join(process.cwd(), "public", safeRel);
            if (fs.existsSync(diskPath)) {
              const baseName = path.basename(diskPath);
              const cleanName = baseName.replace(/^\d+_/, "");
              fs.copyFileSync(diskPath, path.join(tempDir, cleanName));
              resolvedLatex = resolvedLatex.split(imgPath).join(cleanName);
            }
          }
        }
      }

      fs.writeFileSync(path.join(tempDir, entryRelPath), resolvedLatex, "utf8");
    }

    const entryFullPath = path.join(tempDir, entryRelPath);
    const entryDir = path.dirname(entryFullPath);
    const entryStem = path.basename(entryRelPath, path.extname(entryRelPath));

    const publicPdfDir = path.join(process.cwd(), "public", "pdfs");
    fs.mkdirSync(publicPdfDir, { recursive: true });

    // Clean up previous PDFs for this paperId so disk doesn't fill up
    try {
      for (const existing of fs.readdirSync(publicPdfDir)) {
        if (existing.startsWith(`${paperId}_`) && existing.endsWith(".pdf")) {
          fs.unlinkSync(path.join(publicPdfDir, existing));
        }
      }
    } catch {}

    const pdfFileName = `${paperId}_${Date.now()}.pdf`;
    const targetPdfPath = path.join(publicPdfDir, pdfFileName);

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

    try {
      if (compiler === "tectonic") {
        const tectonicBin = findTectonicBinary() || "tectonic";
        const { stdout, stderr } = await execFileAsync(
          tectonicBin,
          ["-Z", "continue-on-errors", "-o", entryDir, entryFullPath],
          { cwd: entryDir, timeout: 90000, env, maxBuffer: 10 * 1024 * 1024 }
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
          cwd: entryDir,
          timeout: 30000,
          env,
          maxBuffer: 10 * 1024 * 1024,
        });

        // Run bibtex if a .bib file exists in the project
        const hasBib =
          hasProjectFiles &&
          (projectFiles as ProjectFile[]).some((f) => f.kind === "bib");
        if (hasBib) {
          try {
            await execFileAsync("bibtex", [entryStem], {
              cwd: entryDir,
              timeout: 15000,
              env,
            });
          } catch {}
        }

        const { stdout, stderr } = await execFileAsync("pdflatex", args, {
          cwd: entryDir,
          timeout: 30000,
          env,
          maxBuffer: 10 * 1024 * 1024,
        });
        compileLogs = [stdout, stderr].filter(Boolean).join("\n");
      }

      const generatedPdf = path.join(entryDir, `${entryStem}.pdf`);
      if (fs.existsSync(generatedPdf)) {
        fs.copyFileSync(generatedPdf, targetPdfPath);
        compileSuccess = true;
      }
    } catch (cmdErr: any) {
      compileLogs = [cmdErr.stdout, cmdErr.stderr, cmdErr.message]
        .filter(Boolean)
        .join("\n");

      const generatedPdf = path.join(entryDir, `${entryStem}.pdf`);
      if (fs.existsSync(generatedPdf)) {
        fs.copyFileSync(generatedPdf, targetPdfPath);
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

    if (!compileSuccess) {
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

    return NextResponse.json({
      success: true,
      pdfUrl: `/pdfs/${pdfFileName}?t=${Date.now()}`,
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
