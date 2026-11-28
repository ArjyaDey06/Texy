import fs from "fs";
import path from "path";
import os from "os";
import JSZip from "jszip";
import type { UploadedFileEntry } from "./types";

const STALE_BUILD_EXTS = new Set([
  ".aux",
  ".log",
  ".toc",
  ".bbl",
  ".out",
  ".lof",
  ".lot",
]);

export function createTempWorkDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "texy-compile-"));
}

export function cleanupDir(dirPath: string): void {
  try {
    fs.rmSync(dirPath, { recursive: true, force: true });
  } catch {
    // ignore cleanup errors
  }
}

export function validateRelativePath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, "/").trim();
  if (
    !normalized ||
    normalized.startsWith("/") ||
    normalized.startsWith("\\") ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.includes("\0")
  ) {
    throw new Error(`Invalid or absolute path rejected: "${rawPath}"`);
  }

  const segments = normalized.split("/").filter(Boolean);
  for (const seg of segments) {
    if (seg === ".." || seg === ".") {
      throw new Error(`Path traversal rejected: "${rawPath}"`);
    }
  }

  return segments.join("/");
}

export async function extractZipEntries(zipBuffer: Buffer): Promise<UploadedFileEntry[]> {
  const zip = await JSZip.loadAsync(zipBuffer);
  const entries: UploadedFileEntry[] = [];

  for (const [rawName, zipObj] of Object.entries(zip.files)) {
    if (zipObj.dir) continue;
    if (rawName.startsWith("__MACOSX/") || rawName.includes("/__MACOSX/") || rawName.endsWith(".DS_Store")) {
      continue;
    }

    const safePath = validateRelativePath(rawName);
    const data = await zipObj.async("nodebuffer");
    entries.push({ relativePath: safePath, data });
  }

  return entries;
}

export function writeEntriesToRoot(rootDir: string, entries: UploadedFileEntry[]): string[] {
  const writtenPaths: string[] = [];
  for (const entry of entries) {
    const safePath = validateRelativePath(entry.relativePath);
    const dest = path.resolve(rootDir, safePath);
    if (!dest.startsWith(path.resolve(rootDir) + path.sep)) {
      throw new Error(`Path escapes build root: "${entry.relativePath}"`);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, entry.data);
    writtenPaths.push(safePath);
  }
  return writtenPaths;
}

export function detectMainCandidates(rootDir: string, relPaths: string[]): string[] {
  const texPaths = relPaths.filter((p) => p.toLowerCase().endsWith(".tex"));
  const candidates: string[] = [];

  for (const rel of texPaths) {
    const full = path.join(rootDir, rel);
    try {
      const content = fs.readFileSync(full, "utf8");
      if (/\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/.test(content)) {
        candidates.push(rel);
      }
    } catch {
      // ignore unreadable file
    }
  }

  return candidates;
}

/**
 * Deletes ONLY stale build artifacts (.aux, .log, .toc, .bbl, .out, .lof, .lot)
 * and the PDF with the exact same stem & directory as mainFile.
 * Never deletes other PDFs (they may be figures).
 */
export function cleanStaleBuildArtifacts(
  rootDir: string,
  relPaths: string[],
  mainFile: string
): void {
  const mainDir = path.posix.dirname(mainFile);
  const mainStem = path.posix.basename(mainFile, path.posix.extname(mainFile));
  const mainPdfRel =
    mainDir && mainDir !== "." ? `${mainDir}/${mainStem}.pdf` : `${mainStem}.pdf`;

  for (const rel of relPaths) {
    const ext = path.posix.extname(rel).toLowerCase();
    if (STALE_BUILD_EXTS.has(ext) || rel === mainPdfRel) {
      const target = path.join(rootDir, rel);
      try {
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      } catch {
        // ignore
      }
    }
  }
}
