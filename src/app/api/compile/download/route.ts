import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";
import {
  verifyFirebaseUser,
  isValidId,
  sanitizeRelativePath,
  fetchFirestoreDocAsUser,
  fetchFirestoreSubcollectionAsUser,
} from "@/lib/server/auth";
import { createZipBuffer, ZipEntry } from "@/lib/server/zip";
import type { ProjectFile } from "@/types";

export async function GET(req: NextRequest) {
  try {
    const authResult = await verifyFirebaseUser(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { searchParams } = new URL(req.url);
    const paperId = searchParams.get("paperId");
    const format =
      searchParams.get("format") ||
      (searchParams.get("tex") === "true" ? "tex" : "pdf");

    if (!isValidId(paperId)) {
      return new NextResponse("Valid paperId is required", { status: 400 });
    }

    const paper = await fetchFirestoreDocAsUser(
      "papers",
      paperId,
      authResult.user!.idToken
    );
    if (!paper) {
      return new NextResponse("Paper not found or access denied", { status: 404 });
    }
    const sanitizedTitle = (paper.title || "paper").replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );

    const latex =
      paper.latexCode ||
      serializeDocumentToLatex(paper.contentJson, {
        templateId: paper.templateId,
        title: paper.title,
        autoIndex: paper.autoIndex,
        useChapters: paper.useChapters,
        customPreamble: paper.customPreamble,
      });

    // 1. Download Overleaf-ready .zip bundle
    if (format === "zip") {
      const entries: ZipEntry[] = [];
      const subFiles = await fetchFirestoreSubcollectionAsUser(
        "papers",
        paperId,
        "files",
        authResult.user!.idToken
      );
      const projectFiles: ProjectFile[] =
        subFiles.length > 0
          ? (subFiles as ProjectFile[])
          : Array.isArray(paper.projectFiles)
          ? paper.projectFiles
          : [];

      if (projectFiles.length > 0) {
        for (const pf of projectFiles) {
          const safePath = sanitizeRelativePath(pf.path);
          if (!safePath) continue;

          if (pf.kind === "asset" && pf.url && pf.url.startsWith("/uploads/")) {
            const diskRel = sanitizeRelativePath(pf.url.replace(/^\/+/, ""));
            if (diskRel) {
              const diskPath = path.join(process.cwd(), "public", diskRel);
              if (fs.existsSync(diskPath)) {
                entries.push({ path: safePath, data: fs.readFileSync(diskPath) });
              }
            }
          } else if (typeof pf.content === "string") {
            entries.push({
              path: safePath,
              data: Buffer.from(pf.content, "utf8"),
            });
          }
        }
      } else {
        entries.push({
          path: "main.tex",
          data: Buffer.from(latex, "utf8"),
        });

        // Include any /uploads/... images referenced in the generated LaTeX
        const imgRegex = /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g;
        let match: RegExpExecArray | null;
        const added = new Set<string>();
        while ((match = imgRegex.exec(latex)) !== null) {
          const imgPath = match[1].trim().replace(/^["']|["']$/g, "");
          if (imgPath.startsWith("/uploads/")) {
            const diskRel = sanitizeRelativePath(imgPath.replace(/^\/+/, ""));
            if (diskRel) {
              const diskPath = path.join(process.cwd(), "public", diskRel);
              const baseName = path.basename(diskPath).replace(/^\d+_/, "");
              if (fs.existsSync(diskPath) && !added.has(baseName)) {
                added.add(baseName);
                entries.push({
                  path: baseName,
                  data: fs.readFileSync(diskPath),
                });
              }
            }
          }
        }
      }

      const zipBuf = createZipBuffer(entries);
      return new NextResponse(new Uint8Array(zipBuf), {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${sanitizedTitle}_Overleaf.zip"`,
        },
      });
    }

    // 2. Download .tex source
    if (format === "tex") {
      return new NextResponse(latex, {
        headers: {
          "Content-Type": "application/x-tex; charset=utf-8",
          "Content-Disposition": `attachment; filename="${sanitizedTitle}.tex"`,
        },
      });
    }

    // 3. Download compiled PDF
    if (paper.pdfUrl && paper.pdfUrl.split("?")[0].endsWith(".pdf")) {
      const pdfFileName = path.basename(paper.pdfUrl.split("?")[0]);
      const pdfFilePath = path.join(process.cwd(), "public", "pdfs", pdfFileName);
      if (fs.existsSync(pdfFilePath)) {
        const fileBuffer = fs.readFileSync(pdfFilePath);
        return new NextResponse(new Uint8Array(fileBuffer), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${sanitizedTitle}.pdf"`,
          },
        });
      }
    }

    return new NextResponse("Compiled PDF not found. Please compile first.", {
      status: 404,
    });
  } catch (err: any) {
    return new NextResponse(err.message || "Download failed", { status: 500 });
  }
}
