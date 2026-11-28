import { NextRequest, NextResponse } from "next/server";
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
import { getObject, extractStorageKeyFromUrl } from "@/lib/server/storage";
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

          if (pf.kind === "asset" && pf.url) {
            const storageKey = extractStorageKeyFromUrl(pf.url);
            if (storageKey) {
              const data = await getObject(storageKey);
              if (data) entries.push({ path: safePath, data });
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

        // Include any stored images referenced in the generated LaTeX
        const imgRegex = /\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/g;
        let match: RegExpExecArray | null;
        const added = new Set<string>();
        while ((match = imgRegex.exec(latex)) !== null) {
          const imgPath = match[1].trim().replace(/^["']|["']$/g, "");
          const storageKey = extractStorageKeyFromUrl(imgPath);
          if (storageKey) {
            const data = await getObject(storageKey);
            const baseName = path.basename(storageKey).replace(/^\d+_/, "");
            if (data && !added.has(baseName)) {
              added.add(baseName);
              entries.push({ path: baseName, data });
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
    if (paper.pdfUrl) {
      const pdfKey = extractStorageKeyFromUrl(paper.pdfUrl);
      if (pdfKey) {
        const fileBuffer = await getObject(pdfKey);
        if (fileBuffer) {
          return new NextResponse(new Uint8Array(fileBuffer), {
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": `attachment; filename="${sanitizedTitle}.pdf"`,
            },
          });
        }
      }
    }

    return new NextResponse("Compiled PDF not found. Please compile first.", {
      status: 404,
    });
  } catch (err: any) {
    return new NextResponse(err.message || "Download failed", { status: 500 });
  }
}
