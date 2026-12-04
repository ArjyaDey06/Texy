import express, { Request, Response } from "express";
import multer from "multer";
import {
  createTempWorkDir,
  cleanupDir,
  extractZipEntries,
  writeEntriesToRoot,
  detectMainCandidates,
  cleanStaleBuildArtifacts,
  validateRelativePath,
} from "./files";
import { compileWithLatexmk } from "./compiler";
import type { UploadedFileEntry } from "./types";

const app = express();
const port = Number(process.env.PORT || 8080);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max per file/zip
    files: 500,
  },
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "texy-compile-service" });
});

app.post(
  "/compile",
  (req: Request, res: Response, next) => {
    const expectedSecret = process.env.COMPILE_SERVICE_SECRET?.trim();
    if (expectedSecret) {
      const provided = req.header("x-compile-secret") || "";
      if (provided !== expectedSecret) {
        res.status(401).json({
          ok: false,
          log: "",
          errors: ["! Unauthorized compile-service request."],
        });
        return;
      }
    }
    next();
  },
  upload.any(),
  async (req: Request, res: Response): Promise<void> => {
    const tempDir = createTempWorkDir();

    try {
      const uploadedFiles = (req.files as Express.Multer.File[]) || [];
      if (uploadedFiles.length === 0) {
        res.status(400).json({
          ok: false,
          log: "",
          errors: ["! No .zip or project files were provided."],
        });
        return;
      }

      const rawMainFile =
        typeof req.body?.mainFile === "string" ? req.body.mainFile.trim() : "";

      let entries: UploadedFileEntry[] = [];

      // Check if a single .zip was uploaded
      const zipFile = uploadedFiles.find((f) =>
        f.originalname.toLowerCase().endsWith(".zip")
      );

      if (zipFile) {
        entries = await extractZipEntries(zipFile.buffer);
      } else {
        // List of files with relative paths (passed via originalname or req.body.paths)
        const bodyPaths: string[] = Array.isArray(req.body?.paths)
          ? req.body.paths
          : typeof req.body?.paths === "string"
          ? [req.body.paths]
          : [];

        entries = uploadedFiles.map((f, idx) => ({
          relativePath: validateRelativePath(bodyPaths[idx] || f.originalname),
          data: f.buffer,
        }));
      }

      if (entries.length === 0) {
        res.status(400).json({
          ok: false,
          log: "",
          errors: ["! Uploaded archive or file list is empty."],
        });
        return;
      }

      const writtenPaths = writeEntriesToRoot(tempDir, entries);
      const candidates = detectMainCandidates(tempDir, writtenPaths);

      let chosenMainFile = "";
      if (rawMainFile) {
        const safeOverride = validateRelativePath(rawMainFile);
        if (!writtenPaths.includes(safeOverride)) {
          res.status(400).json({
            ok: false,
            log: "",
            errors: [`! Specified mainFile "${safeOverride}" was not found in project.`],
            candidates,
          });
          return;
        }
        chosenMainFile = safeOverride;
      } else if (candidates.length === 1) {
        chosenMainFile = candidates[0];
      } else if (candidates.length > 1) {
        res.status(422).json({
          ok: false,
          log: "Multiple LaTeX files contain \\documentclass. Please select the main document.",
          errors: ["! Multiple \\documentclass candidates found."],
          candidates,
        });
        return;
      } else {
        res.status(400).json({
          ok: false,
          log: "",
          errors: ["! No .tex file containing \\documentclass was found."],
        });
        return;
      }

      cleanStaleBuildArtifacts(tempDir, writtenPaths, chosenMainFile);

      const result = await compileWithLatexmk(tempDir, chosenMainFile);
      res.status(result.ok ? 200 : 422).json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown compile error";
      res.status(400).json({
        ok: false,
        log: msg,
        errors: [`! ${msg}`],
      });
    } finally {
      cleanupDir(tempDir);
    }
  }
);

app.listen(port, "0.0.0.0", () => {
  console.log(`texy-compile-service listening on port ${port}`);
});
