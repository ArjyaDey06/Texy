"use client";

import React, { useState } from "react";
import { ArrowRight, ClipboardPaste } from "lucide-react";
import { TeX } from "./TeX";

const RAW = `## 3. Results

Our model improves **perplexity by 18%**
at 128k context. Key findings:

- Scaling stabilises early layers
- Gains hold across *all* seeds

$$ \\mathcal{L} = -\\sum_i y_i \\log \\hat{y}_i $$

| Model    | PPL  |
|----------|------|
| Baseline | 12.6 |
| Ours     | 8.31 |`;

const LATEX = `\\section{Results}

Our model improves \\textbf{perplexity by 18\\%}
at 128k context. Key findings:

\\begin{itemize}
  \\item Scaling stabilises early layers
  \\item Gains hold across \\emph{all} seeds
\\end{itemize}

\\begin{equation}
  \\mathcal{L} = -\\sum_i y_i \\log \\hat{y}_i
\\end{equation}

\\begin{table}[h]
  \\centering
  \\begin{tabular}{lr}
    \\toprule
    Model & PPL \\\\ \\midrule
    Baseline & 12.6 \\\\
    Ours & 8.31 \\\\ \\bottomrule
  \\end{tabular}
\\end{table}`;

function highlightTex(src: string) {
  return src.split("\n").map((line, i) => {
    const parts = line.split(/(\\[a-zA-Z]+|\{[^}]*\}|%.*$)/g).filter(Boolean);
    return (
      <div key={i} className="whitespace-pre">
        {parts.map((p, j) =>
          p.startsWith("\\") ? (
            <span key={j} className="text-[#1d4ed8]">{p}</span>
          ) : p.startsWith("{") ? (
            <span key={j} className="text-[#0f766e]">{p}</span>
          ) : (
            <span key={j}>{p}</span>
          )
        )}
        {line === "" ? " " : null}
      </div>
    );
  });
}

export default function PasteDemo() {
  const [view, setView] = useState<"visual" | "latex">("visual");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1.15fr] gap-4 lg:gap-0 items-stretch">
      {/* Raw paste */}
      <div className="rounded-2xl border border-neutral-200 bg-[#fafaf9] overflow-hidden flex flex-col">
        <div className="h-11 px-4 flex items-center justify-between border-b border-neutral-200">
          <span className="flex items-center gap-2 text-[12px] text-neutral-600">
            <ClipboardPaste className="h-3.5 w-3.5" /> Clipboard · from an AI chat
          </span>
          <span className="font-code text-[10.5px] text-neutral-400">markdown</span>
        </div>
        <pre className="flex-1 p-5 font-code text-[12px] leading-[1.75] text-neutral-500 overflow-x-auto">{RAW}</pre>
      </div>

      {/* Connector */}
      <div className="flex lg:flex-col items-center justify-center px-5 py-1">
        <div className="hidden lg:block w-px flex-1 bg-gradient-to-b from-transparent via-neutral-200 to-neutral-200" />
        <span className="h-9 w-9 rounded-full bg-neutral-950 text-white flex items-center justify-center shadow-md rotate-90 lg:rotate-0 my-2">
          <ArrowRight className="h-4 w-4" />
        </span>
        <span className="font-code text-[10px] text-neutral-400 uppercase tracking-[0.14em] ml-3 lg:ml-0 lg:mt-1">⌘V</span>
        <div className="hidden lg:block w-px flex-1 bg-gradient-to-b from-neutral-200 via-neutral-200 to-transparent mt-2" />
      </div>

      {/* Result */}
      <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden flex flex-col shadow-[0_24px_48px_-24px_rgba(15,23,42,0.18)]">
        <div className="h-11 px-4 flex items-center justify-between border-b border-neutral-200">
          <span className="flex items-center gap-2 text-[12px] text-neutral-800 font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> In Texy
          </span>
          <div className="flex items-center bg-neutral-100 p-0.5 rounded-lg text-[11.5px] font-medium">
            {(["visual", "latex"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`px-3 py-1 rounded-md transition cursor-pointer ${
                  view === v ? "bg-white text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)]" : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {v === "visual" ? "Visual" : "Generated .tex"}
              </button>
            ))}
          </div>
        </div>

        {view === "visual" ? (
          <div className="flex-1 p-6 sm:p-7 font-serif text-[#111827]">
            <h4 className="font-ui text-[18px] font-semibold tracking-[-0.015em] text-slate-900 border-b border-slate-200 pb-1.5 mb-3">
              3&ensp;Results
            </h4>
            <p className="text-[14px] leading-[1.75]">
              Our model improves <strong>perplexity by 18%</strong> at 128k context. Key findings:
            </p>
            <ul className="list-disc pl-5 my-2 text-[14px] leading-[1.75] marker:text-slate-400">
              <li>Scaling stabilises early layers</li>
              <li>
                Gains hold across <em>all</em> seeds
              </li>
            </ul>
            <div className="relative my-3 text-[14px]">
              <TeX display math={"\\mathcal{L} = -\\sum_i y_i \\log \\hat{y}_i"} />
              <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[13px] text-slate-500">(2)</span>
            </div>
            <div className="text-center font-ui text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">Table 2</div>
            <table className="mx-auto text-[13px] border-t-[1.5px] border-b-[1.5px] border-slate-900 min-w-[220px]">
              <thead>
                <tr className="border-b border-slate-400">
                  <th className="text-left font-semibold px-3 py-1">Model</th>
                  <th className="text-right font-semibold px-3 py-1">PPL</th>
                </tr>
              </thead>
              <tbody>
                <tr><td className="px-3 pt-1">Baseline</td><td className="px-3 pt-1 text-right tabular-nums">12.6</td></tr>
                <tr><td className="px-3 pb-1">Ours</td><td className="px-3 pb-1 text-right tabular-nums font-semibold">8.31</td></tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex-1 p-5 font-code text-[11.5px] leading-[1.7] text-neutral-700 bg-[#fcfcfd] overflow-x-auto">
            {highlightTex(LATEX)}
          </div>
        )}
      </div>
    </div>
  );
}
