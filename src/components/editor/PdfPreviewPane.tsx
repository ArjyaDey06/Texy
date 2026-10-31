"use client";

import React, { useState } from "react";
import {
  RefreshCw,
  Download,
  Code,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
} from "lucide-react";

interface PdfPreviewPaneProps {
  pdfUrl: string | null;
  latexCode: string;
  isCompiling: boolean;
  onCompile: () => void;
  paperTitle: string;
  paperId: string;
  compileLogs?: string;
}

export function PdfPreviewPane({
  pdfUrl,
  latexCode,
  isCompiling,
  onCompile,
  paperTitle,
  paperId,
  compileLogs,
}: PdfPreviewPaneProps) {
  const [activeTab, setActiveTab] = useState<"preview" | "latex">("preview");
  const [hasCopied, setHasCopied] = useState(false);
  const [showLogs, setShowLogs] = useState(false);

  const handleCopyLatex = () => {
    navigator.clipboard.writeText(latexCode);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      {/* PREVIEW TOP BAR */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-md select-none">
        <div className="flex items-center gap-1 bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
          <button
            onClick={() => setActiveTab("preview")}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium transition ${
              activeTab === "preview"
                ? "bg-zinc-800 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            PDF Preview
          </button>
          <button
            onClick={() => setActiveTab("latex")}
            className={`flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium transition ${
              activeTab === "latex"
                ? "bg-zinc-800 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Code className="h-3.5 w-3.5" />
            LaTeX (.tex)
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Status badge */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-400 mr-1">
            {isCompiling ? (
              <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                <RefreshCw className="h-3 w-3 animate-spin" />
                Compiling...
              </span>
            ) : pdfUrl ? (
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                PDF Updated
              </span>
            ) : null}
          </div>

          {/* Compile button */}
          <button
            onClick={onCompile}
            disabled={isCompiling}
            className="flex items-center gap-1.5 px-3 py-1 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/20 transition disabled:opacity-50"
            title="Compile to LaTeX PDF"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isCompiling ? "animate-spin" : ""}`} />
            Compile
          </button>

          {/* Download buttons */}
          {activeTab === "latex" ? (
            <button
              onClick={handleCopyLatex}
              className="flex items-center gap-1.5 px-3 py-1 text-xs rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
              title="Copy LaTeX Source"
            >
              {hasCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy TeX
                </>
              )}
            </button>
          ) : (
            <a
              href={pdfUrl || `/api/compile/download?paperId=${paperId}&tex=true`}
              download={`${paperTitle || "paper"}.pdf`}
              className="flex items-center gap-1.5 px-3 py-1 text-xs rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
              title="Download Document"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
          )}
        </div>
      </div>

      {/* COMPILATION LOGS NOTIFICATION IF AVAILABLE */}
      {compileLogs && (
        <div className="border-b border-zinc-800 bg-zinc-900/90 text-xs px-4 py-1.5 flex items-center justify-between text-zinc-400">
          <span className="truncate max-w-md">Compiler logs available</span>
          <button
            onClick={() => setShowLogs(!showLogs)}
            className="text-indigo-400 hover:underline text-[11px]"
          >
            {showLogs ? "Hide Logs" : "View Logs"}
          </button>
        </div>
      )}

      {showLogs && compileLogs && (
        <div className="p-3 bg-black border-b border-zinc-800 max-h-40 overflow-y-auto font-mono text-[11px] text-zinc-400 whitespace-pre-wrap">
          {compileLogs}
        </div>
      )}

      {/* PREVIEW CONTAINER */}
      <div className="flex-1 overflow-hidden relative bg-zinc-950">
        {activeTab === "preview" ? (
          pdfUrl ? (
            <iframe
              src={pdfUrl}
              className="w-full h-full border-none bg-white"
              title="PDF Preview"
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-zinc-500">
              <FileText className="h-12 w-12 text-zinc-700 mb-3" />
              <p className="text-sm font-medium text-zinc-400 mb-1">
                No PDF preview generated yet
              </p>
              <p className="text-xs text-zinc-500 max-w-sm mb-4">
                Click the "Compile" button above to turn your document into publication-ready LaTeX and render the PDF preview.
              </p>
              <button
                onClick={onCompile}
                disabled={isCompiling}
                className="px-4 py-2 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition disabled:opacity-50"
              >
                Compile Now
              </button>
            </div>
          )
        ) : (
          <div className="h-full overflow-y-auto p-6 font-mono text-xs text-zinc-300 bg-zinc-950 selection:bg-indigo-500/30">
            <pre className="whitespace-pre-wrap leading-relaxed">{latexCode}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
