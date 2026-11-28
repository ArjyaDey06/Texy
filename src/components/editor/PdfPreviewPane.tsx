"use client";

import React, { useState, useRef } from "react";
import { CustomPdfViewer } from "./CustomPdfViewer";
import { authFetch } from "@/lib/authFetch";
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
  Terminal,
  RotateCcw,
  Edit3,
  Printer,
  ChevronDown,
  FolderArchive,
} from "lucide-react";

interface PdfPreviewPaneProps {
  pdfUrl: string | null;
  latexCode: string;
  isCompiling: boolean;
  onCompile: () => void;
  paperTitle: string;
  paperId: string;
  compileLogs?: string;
  compileStats?: { errors: number; warnings: number };
  onLatexChange?: (newCode: string) => void;
  onResetLatex?: () => void;
  isCustomLatex?: boolean;
}

export function PdfPreviewPane({
  pdfUrl,
  latexCode,
  isCompiling,
  onCompile,
  paperTitle,
  paperId,
  compileLogs,
  compileStats,
  onLatexChange,
  onResetLatex,
  isCustomLatex = false,
}: PdfPreviewPaneProps) {
  const [activeTab, setActiveTab] = useState<"preview" | "latex">("preview");
  const [hasCopied, setHasCopied] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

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

  const handlePrint = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      try {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
        return;
      } catch (err) {
        console.error("Iframe print error:", err);
      }
    }
    if (pdfUrl) {
      window.open(pdfUrl, "_blank");
    }
  };

  const handleCopyLatex = () => {
    navigator.clipboard.writeText(latexCode);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const value = target.value;
      const newValue = value.substring(0, start) + "  " + value.substring(end);
      if (onLatexChange) {
        onLatexChange(newValue);
      }
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  const lineCount = latexCode ? latexCode.split("\n").length : 0;

  return (
    <div className="flex flex-col h-full bg-[#09090b] border-l border-[#1f1f23]">
      {/* PREVIEW TOP BAR */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#1f1f23] bg-[#0c0c0e] select-none z-10">
        {/* Tab Switcher */}
        <div className="flex items-center gap-0.5 bg-[#141416] p-0.5 rounded-md border border-[#242428]">
          <button
            onClick={() => setActiveTab("preview")}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition cursor-pointer ${
              activeTab === "preview"
                ? "bg-[#25252b] text-white font-medium"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF Preview</span>
          </button>

          <button
            onClick={() => setActiveTab("latex")}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded transition cursor-pointer ${
              activeTab === "latex"
                ? "bg-[#25252b] text-white font-medium"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Code className="h-3.5 w-3.5" />
            <span>LaTeX (.tex)</span>
            {lineCount > 0 && (
              <span className="text-[10px] px-1 rounded bg-[#18181b] text-zinc-400 font-mono">
                {lineCount}L
              </span>
            )}
          </button>
        </div>

        {/* Status & Actions */}
        <div className="flex items-center gap-2">
          {/* Status badge */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs mr-1 font-mono">
            {isCompiling ? (
              <span className="flex items-center gap-1.5 text-amber-400 bg-[#1e1b13] px-2 py-0.5 rounded border border-[#3b3420]">
                <RefreshCw className="h-3 w-3 animate-spin" />
                <span>Compiling...</span>
              </span>
            ) : pdfUrl ? (
              <span className="flex items-center gap-1.5 text-emerald-400 bg-[#111e15] px-2 py-0.5 rounded border border-[#1e3b26]">
                <CheckCircle2 className="h-3 w-3" />
                <span>Ready</span>
              </span>
            ) : null}
          </div>

          {/* Recompile Button (Overleaf-style green) */}
          <button
            onClick={onCompile}
            disabled={isCompiling}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            title="Recompile PDF"
          >
            <RefreshCw className={`h-3 w-3 ${isCompiling ? "animate-spin" : ""}`} />
            <span>Recompile</span>
          </button>

          {/* Overleaf-style Error / Warning Log Badge */}
          {compileStats && (compileStats.errors > 0 || compileStats.warnings > 0) && (
            <button
              onClick={() => setShowLogs((prev) => !prev)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border cursor-pointer transition ${
                compileStats.errors > 0
                  ? "bg-red-500/15 text-red-300 border-red-500/30"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
              }`}
              title="View compiler errors & warnings"
            >
              <AlertTriangle className="h-3 w-3" />
              <span>{compileStats.errors > 0 ? compileStats.errors : compileStats.warnings}</span>
            </button>
          )}

          {/* Actions: Print & Download Menu */}
          {activeTab === "latex" ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopyLatex}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#27272a] bg-[#141416] hover:bg-[#1c1c20] text-zinc-300 font-medium transition cursor-pointer"
                title="Copy LaTeX Source"
              >
                {hasCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy TeX</span>
                  </>
                )}
              </button>

              <button
                onClick={() => handleAuthenticatedDownload("tex", "tex")}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#27272a] bg-[#141416] hover:bg-[#1c1c20] text-zinc-300 font-medium transition cursor-pointer"
                title="Download .tex Source"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export .tex</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {/* Print / Save PDF direct button */}
              <button
                onClick={handlePrint}
                disabled={!pdfUrl || isCompiling}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#27272a] bg-[#141416] hover:bg-[#1c1c20] text-zinc-200 font-medium transition cursor-pointer disabled:opacity-40"
                title="Print or Save as PDF (A4 Segregated Pages)"
              >
                <Printer className="h-3.5 w-3.5 text-indigo-400" />
                <span className="hidden sm:inline">Print / Save PDF</span>
              </button>

              {/* Download Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setDownloadOpen(!downloadOpen)}
                  disabled={!pdfUrl || isCompiling}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md bg-white hover:bg-zinc-200 text-zinc-950 font-semibold shadow-sm transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                  title="Download Document"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                  <ChevronDown className="h-3 w-3 text-zinc-500" />
                </button>

                {downloadOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setDownloadOpen(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-56 rounded-lg bg-[#141416] border border-[#27272a] shadow-2xl py-1.5 z-50 text-xs font-sans">
                      <button
                        onClick={() => handleAuthenticatedDownload("pdf", "pdf")}
                        className="w-full px-3 py-2 text-left hover:bg-[#1c1c20] text-zinc-200 flex items-center gap-2.5 cursor-pointer transition"
                      >
                        <FileText className="h-4 w-4 text-indigo-400 shrink-0" />
                        <div>
                          <div className="font-medium text-white">Download PDF (.pdf)</div>
                          <div className="text-[10px] text-zinc-400">Compiled publication PDF</div>
                        </div>
                      </button>

                      <button
                        onClick={() => handleAuthenticatedDownload("tex", "tex")}
                        className="w-full px-3 py-2 text-left hover:bg-[#1c1c20] text-zinc-200 flex items-center gap-2.5 cursor-pointer transition"
                      >
                        <Code className="h-4 w-4 text-emerald-400 shrink-0" />
                        <div>
                          <div className="font-medium text-white">Download LaTeX (.tex)</div>
                          <div className="text-[10px] text-zinc-400">Pure LaTeX source code</div>
                        </div>
                      </button>

                      <button
                        onClick={() => handleAuthenticatedDownload("zip", "zip")}
                        className="w-full px-3 py-2 text-left hover:bg-[#1c1c20] text-zinc-200 flex items-center gap-2.5 cursor-pointer transition"
                      >
                        <FolderArchive className="h-4 w-4 text-amber-400 shrink-0" />
                        <div>
                          <div className="font-medium text-white">Export Overleaf (.zip)</div>
                          <div className="text-[10px] text-zinc-400">All .tex, .cls, .bib & figures</div>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* COMPILATION LOGS BAR IF AVAILABLE */}
      {compileLogs && (
        <div className="border-b border-[#1f1f23] bg-[#0c0c0e] px-3 py-1.5 flex items-center justify-between text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-1.5 truncate">
            <Terminal className="h-3.5 w-3.5 text-zinc-400" />
            <span className="truncate max-w-sm">Compiler Output</span>
          </div>
          <button
            onClick={() => setShowLogs(!showLogs)}
            className="text-zinc-400 hover:text-white text-[11px] underline cursor-pointer"
          >
            {showLogs ? "Hide Logs" : "Inspect Logs"}
          </button>
        </div>
      )}

      {showLogs && compileLogs && (
        <div className="p-3 bg-black border-b border-[#242428] max-h-48 overflow-y-auto font-mono text-[11px] text-zinc-400 whitespace-pre-wrap select-text">
          {compileLogs}
        </div>
      )}

      {/* MAIN PREVIEW CONTAINER */}
      <div className="flex-1 overflow-hidden relative bg-[#0c0c0e]">
        {activeTab === "preview" ? (
          pdfUrl ? (
            <CustomPdfViewer
              pdfUrl={pdfUrl}
              paperTitle={paperTitle}
              isCompiling={isCompiling}
              onCompile={onCompile}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-zinc-500">
              <div className="h-12 w-12 rounded-lg bg-[#141416] border border-[#242428] flex items-center justify-center mb-3 text-zinc-400">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-xs font-semibold text-zinc-200 mb-1">
                Live PDF Studio
              </h3>
              <p className="text-xs text-zinc-400 max-w-xs mb-4 leading-relaxed">
                Click "Compile" above to generate publication-ready LaTeX and render the PDF preview.
              </p>
              <button
                onClick={onCompile}
                disabled={isCompiling}
                className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-md bg-white hover:bg-zinc-200 text-zinc-950 font-semibold shadow-sm transition active:scale-[0.98] cursor-pointer"
              >
                Compile Document Now
              </button>
            </div>
          )
        ) : (
          /* INTERACTIVE LATEX CODE EDITOR */
          <div className="h-full flex flex-col bg-[#09090b]">
            {/* Editor Sub-header Bar */}
            <div className="flex items-center justify-between px-3 py-1.5 bg-[#0e0e11] border-b border-[#1f1f23] text-[11px] font-mono text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <Edit3 className="h-3 w-3 text-indigo-400" />
                  <span>TeX Source Editor</span>
                </span>
                {isCustomLatex && (
                  <span className="px-1.5 py-0.2 rounded bg-amber-950/60 border border-amber-800/60 text-amber-300 text-[10px]">
                    Custom edits active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {onResetLatex && isCustomLatex && (
                  <button
                    onClick={onResetLatex}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-zinc-400 hover:text-white hover:bg-[#1a1a1f] transition cursor-pointer"
                    title="Re-serialize LaTeX from rich-text document content"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>Re-sync from Doc</span>
                  </button>
                )}
                <span className="text-[10px] text-zinc-500">
                  Tab indents • Changes auto-save
                </span>
              </div>
            </div>

            {/* Editable Code Surface with Line Gutter */}
            <div className="flex-1 relative overflow-hidden flex font-mono text-xs">
              {/* Line numbers column */}
              <div
                aria-hidden="true"
                className="select-none py-4 px-2.5 bg-[#09090b] border-r border-[#1a1a1e] text-zinc-600 text-right font-mono text-[11px] leading-[22px] min-w-[42px] overflow-hidden"
              >
                {Array.from({ length: Math.max(lineCount, 1) }).map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>

              {/* Code Textarea or Read-Only display */}
              {onLatexChange ? (
                <textarea
                  value={latexCode}
                  onChange={(e) => onLatexChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  autoCorrect="off"
                  placeholder="% Type or paste LaTeX code here..."
                  className="flex-1 h-full p-4 bg-transparent text-zinc-200 outline-none resize-none font-mono text-[11px] leading-[22px] selection:bg-indigo-600/30 overflow-auto whitespace-pre tab-[2]"
                />
              ) : (
                <pre className="flex-1 h-full p-4 text-zinc-300 overflow-auto whitespace-pre leading-[22px] font-mono text-[11px]">
                  {latexCode}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
