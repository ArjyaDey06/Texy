import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import type { CompileResponse } from "./types";

const COMPILE_TIMEOUT_MS = 60_000;

interface RunResult {
  exitCode: number | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  outDir: string;
}

function parseLatexErrors(logText: string): string[] {
  return logText
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.startsWith("!"));
}

function hasFileNotFoundError(logText: string): boolean {
  return (
    /! LaTeX Error: File `[^']+' not found/i.test(logText) ||
    /! I can't find file/i.test(logText) ||
    /Unable to load picture or PDF file/i.test(logText)
  );
}

function runLatexmkPass(
  cwd: string,
  targetArg: string,
  texInputs: string
): Promise<RunResult> {
  return new Promise((resolve) => {
    const outDir = path.join(cwd, "out");
    fs.mkdirSync(outDir, { recursive: true });

    const args = [
      "-pdf",
      "-interaction=nonstopmode",
      "-halt-on-error",
      "-no-shell-escape",
      "-outdir=out",
      targetArg,
    ];

    const child = spawn("latexmk", args, {
      cwd,
      env: {
        ...process.env,
        TEXINPUTS: texInputs,
      },
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, COMPILE_TIMEOUT_MS);

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: code,
        timedOut,
        stdout,
        stderr,
        outDir,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: 1,
        timedOut: false,
        stdout,
        stderr: `${stderr}\n${err.message}`,
        outDir,
      });
    });
  });
}

function readLogFileIfPresent(outDir: string, stem: string): string {
  const logPath = path.join(outDir, `${stem}.log`);
  try {
    if (fs.existsSync(logPath)) {
      return fs.readFileSync(logPath, "utf8");
    }
  } catch {
    // ignore
  }
  return "";
}

export async function compileWithLatexmk(
  rootDir: string,
  mainFile: string
): Promise<CompileResponse> {
  const mainDirRel = path.posix.dirname(mainFile);
  const stem = path.posix.basename(mainFile, path.posix.extname(mainFile));
  const texInputs =
    mainDirRel && mainDirRel !== "."
      ? `./:./${mainDirRel}//:`
      : "./:";

  // Pass 1: cwd = zip ROOT folder
  let result = await runLatexmkPass(rootDir, mainFile, texInputs);
  let combinedLog = [result.stdout, result.stderr, readLogFileIfPresent(result.outDir, stem)]
    .filter(Boolean)
    .join("\n");

  if (result.timedOut) {
    return {
      ok: false,
      log: combinedLog,
      errors: ["! Compilation timed out after 60 seconds (possible infinite loop in LaTeX)."],
    };
  }

  // Pass 2 (retry once): if file-not-found error and mainFile is in a subdirectory, retry with cwd = mainFile's folder
  if (
    result.exitCode !== 0 &&
    mainDirRel &&
    mainDirRel !== "." &&
    hasFileNotFoundError(combinedLog)
  ) {
    const mainFullDir = path.join(rootDir, mainDirRel);
    const mainBase = path.posix.basename(mainFile);
    result = await runLatexmkPass(mainFullDir, mainBase, "./:");
    combinedLog = [result.stdout, result.stderr, readLogFileIfPresent(result.outDir, stem)]
      .filter(Boolean)
      .join("\n");

    if (result.timedOut) {
      return {
        ok: false,
        log: combinedLog,
        errors: ["! Compilation timed out after 60 seconds (possible infinite loop in LaTeX)."],
      };
    }
  }

  const generatedPdfPath = path.join(result.outDir, `${stem}.pdf`);

  if (result.exitCode === 0 && fs.existsSync(generatedPdfPath)) {
    const pdfBytes = fs.readFileSync(generatedPdfPath);
    return {
      ok: true,
      pdf: pdfBytes.toString("base64"),
      log: combinedLog,
      mainFile,
    };
  }

  const parsedErrors = parseLatexErrors(combinedLog);
  return {
    ok: false,
    log: combinedLog,
    errors:
      parsedErrors.length > 0
        ? parsedErrors
        : [`! latexmk exited with code ${result.exitCode ?? "unknown"} and produced no PDF.`],
  };
}
