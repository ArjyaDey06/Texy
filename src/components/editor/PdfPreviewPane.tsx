"use client";

import React, { useState } from "react";
import { CustomPdfViewer } from "./CustomPdfViewer";
import { authFetch } from "@/lib/authFetch";
import {
  RefreshCw,
  Download,
  Code,
  FileText,
  ExternalLink,
  Terminal,
  FolderArchive,
} from "lucide-react";

interface PdfPreviewPaneProps {
  pdfUrl: string | null;
  latexCode: string;
  isCompiling: boolean;
  isPdfOutdated?: boolean;
  onCompile: () => void;
  paperTitle: string;
  paperId: string;
  compileLogs?: string;
  compileErrors?: string[];
  compileStats?: { errors: number; warnings: number };
  onLatexChange?: (newCode: string) => void;
  onResetLatex?: () => void;
  isCustomLatex?: boolean;
  readOnly?: boolean;
}

export function PdfPreviewPane({
  pdfUrl,
  isCompiling,
  isPdfOutdated = false,
  onCompile,
  paperTitle,
  paperId,
  compileLogs,
  compileErrors = [],
  compileStats,
  readOnly = false,
}: PdfPreviewPaneProps) {
  const [showLogs, setShowLogs] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);

  const handleAuthenticatedDownload = async (
    format: "pdf" | "tex" | "zip",
    ext: string
  ) => {
    setDownloadOpen(false);
    try {
      const res = await authFetch(
        `/api/compile/download?paperId=${encodeURIComponent(paperId)}&format=${format}`
      );
      if (!res.ok) {
        const msg = await res.text();
        alert(msg || `Failed to download ${format.toUpperCase()}`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeTitle = (paperTitle || "paper").replace(/[^a-zA-Z0-9_-]/g, "_");
      a.download = format === "zip" ? `${safeTitle}_Overleaf.zip` : `${safeTitle}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert("Download error: " + (err.message || "Unknown error"));
    }
  };

  const actionControls = (
    <div className="flex items-center gap-1.5">
      {!readOnly && (
        <button
          onClick={onCompile}
          disabled={isCompiling}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg bg-[#138a07] hover:bg-[#0f7305] text-white font-semibold shadow-2xs transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          title="Recompile PDF"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isCompiling ? "animate-spin" : ""}`} />
          <span>{isCompiling ? "Compiling..." : "Recompile"}</span>
        </button>
      )}

      {isPdfOutdated && pdfUrl && !isCompiling && (
        <span
          className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200"
          title="Latest compile failed or source changed — showing previous PDF"
        >
          Outdated
        </span>
      )}

      {compileLogs && (
        <button
          onClick={() => setShowLogs((prev) => !prev)}
          className={`relative p-1.5 rounded-md border cursor-pointer transition ${
            compileStats && compileStats.errors > 0
              ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
              : showLogs
              ? "bg-slate-100 text-slate-900 border-slate-300"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
          title="Toggle Compiler Logs"
        >
          <Terminal className="h-3.5 w-3.5" />
          {compileStats && (compileStats.errors > 0 || compileStats.warnings > 0) && (
            <span
              className={`absolute -top-1.5 -right-1.5 px-1 min-w-[16px] h-4 rounded-full text-[9px] font-bold flex items-center justify-center text-white ${
                compileStats.errors > 0 ? "bg-red-600" : "bg-amber-500"
              }`}
            >
              {compileStats.errors > 0 ? compileStats.errors : compileStats.warnings}
            </span>
          )}
        </button>
      )}

      {/* Download Icon Dropdown (.pdf, .tex, .zip) */}
      <div className="relative">
        <button
          onClick={() => setDownloadOpen(!downloadOpen)}
          disabled={!pdfUrl || isCompiling}
          className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer disabled:opacity-40"
          title="Download PDF, .tex, or .zip"
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        {downloadOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setDownloadOpen(false)}
            />
            <div className="absolute left-0 mt-1.5 w-52 rounded-lg bg-white border border-slate-200 shadow-xl py-1 z-50 text-xs font-sans">
              <button
                onClick={() => handleAuthenticatedDownload("pdf", "pdf")}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-800 flex items-center gap-2.5 cursor-pointer transition"
              >
                <FileText className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                <span className="font-medium text-slate-900">Download PDF (.pdf)</span>
              </button>

              <button
                onClick={() => handleAuthenticatedDownload("tex", "tex")}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-800 flex items-center gap-2.5 cursor-pointer transition"
              >
                <Code className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="font-medium text-slate-900">Download LaTeX (.tex)</span>
              </button>

              <button
                onClick={() => handleAuthenticatedDownload("zip", "zip")}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-800 flex items-center gap-2.5 cursor-pointer transition"
              >
                <FolderArchive className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <span className="font-medium text-slate-900">Export Overleaf (.zip)</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Open PDF in Fresh Tab */}
      <button
        onClick={() => pdfUrl && window.open(pdfUrl, "_blank", "noopener,noreferrer")}
        disabled={!pdfUrl || isCompiling}
        className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition cursor-pointer disabled:opacity-40"
        title="Open PDF in New Tab"
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-[#f8fafc] border-l border-slate-200">
      {!pdfUrl && (
        <div className="h-11 px-3 bg-white border-b border-slate-200 flex items-center justify-between shrink-0 z-10">
          {actionControls}
          <span className="text-[11px] font-mono text-slate-400">
            {isCompiling ? "Compiling..." : "Not compiled"}
          </span>
        </div>
      )}

      {(showLogs || compileErrors.length > 0) && (compileLogs || compileErrors.length > 0) && (
        <div className="p-3 bg-slate-50 border-b border-slate-200 max-h-52 overflow-y-auto font-mono text-[11px] text-slate-700 whitespace-pre-wrap select-text space-y-2">
          {compileErrors.length > 0 && (
            <div className="p-2 rounded bg-red-50 border border-red-200 text-red-700 space-y-1">
              <div className="font-semibold text-[10px] uppercase tracking-wider">Errors</div>
              {compileErrors.map((err, i) => (
                <div key={i}>{err}</div>
              ))}
            </div>
          )}
          {showLogs && compileLogs && <div>{compileLogs}</div>}
        </div>
      )}

      {/* MAIN PDF VIEWER */}
      <div className="flex-1 overflow-hidden relative bg-slate-100">
        {pdfUrl ? (
          <CustomPdfViewer
            pdfUrl={pdfUrl}
            paperTitle={paperTitle}
            isCompiling={isCompiling}
            onCompile={onCompile}
            leftControls={actionControls}
          />
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400">
            <div className="h-12 w-12 rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-3 text-slate-500 shadow-xs">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="text-xs font-semibold text-slate-800 mb-1">
              Compiled PDF Output
            </h3>
            <p className="text-xs text-slate-500 max-w-xs mb-4 leading-relaxed">
              Click Recompile above to build your document and view the PDF here.
            </p>
            <button
              onClick={onCompile}
              disabled={isCompiling}
              className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs transition active:scale-[0.98] cursor-pointer"
            >
              Recompile Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
