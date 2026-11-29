"use client";

import React, { useEffect, useState } from "react";
import {
  Bold,
  Italic,
  List,
  Quote,
  Sigma,
  Table2,
  ImageIcon,
  Heading2,
  RefreshCw,
  Download,
  ChevronDown,
  FileText,
  Folder,
  FileCode2,
  Lock,
  Check,
  Minus,
  Plus,
  Undo2,
  Redo2,
  Share2,
} from "lucide-react";
import { TeX } from "./TeX";

const TYPED =
  "Without this factor, logits grow with dₖ and the softmax saturates, starving early layers of gradient.";

type Phase = "typing" | "idle" | "compiling" | "compiled";

function useStudioLoop() {
  const [typed, setTyped] = useState(0);
  const [phase, setPhase] = useState<Phase>("typing");
  const [compiledText, setCompiledText] = useState(false);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    if (phase === "typing") {
      if (typed < TYPED.length) {
        const ch = TYPED[typed];
        const delay = ch === " " ? 55 : ch === "," ? 220 : 28 + Math.random() * 40;
        t = setTimeout(() => setTyped((n) => n + 1), delay);
      } else {
        t = setTimeout(() => setPhase("compiling"), 700);
      }
    } else if (phase === "compiling") {
      t = setTimeout(() => {
        setCompiledText(true);
        setPhase("compiled");
      }, 1500);
    } else if (phase === "compiled") {
      t = setTimeout(() => setPhase("idle"), 4200);
    } else if (phase === "idle") {
      t = setTimeout(() => {
        setTyped(0);
        setCompiledText(false);
        setPhase("typing");
      }, 900);
    }
    return () => clearTimeout(t);
  }, [phase, typed]);

  return { typed: TYPED.slice(0, typed), phase, compiledText };
}

const OUTLINE: { label: string; depth: number; active?: boolean; kind?: "fig" | "tab" }[] = [
  { label: "Abstract", depth: 0 },
  { label: "1  Introduction", depth: 0 },
  { label: "2  Method", depth: 0 },
  { label: "2.1  Attention Scaling", depth: 1, active: true },
  { label: "2.2  Rotary Positions", depth: 1 },
  { label: "3  Experiments", depth: 0 },
  { label: "Table 1 · Perplexity", depth: 1, kind: "tab" },
  { label: "Figure 2 · Loss curves", depth: 1, kind: "fig" },
  { label: "4  Conclusion", depth: 0 },
  { label: "References", depth: 0 },
];

export default function HeroStudio() {
  const { typed, phase, compiledText } = useStudioLoop();
  const compiling = phase === "compiling";

  return (
    <div className="window-shadow rounded-[14px] bg-white overflow-hidden text-left select-none">
      {/* Browser chrome */}
      <div className="h-10 px-4 flex items-center gap-4 border-b border-neutral-200/80 bg-[#fafafa]">
        <div className="flex items-center gap-1.5">
          <span className="h-[11px] w-[11px] rounded-full bg-[#ff5f57] ring-1 ring-black/5" />
          <span className="h-[11px] w-[11px] rounded-full bg-[#febc2e] ring-1 ring-black/5" />
          <span className="h-[11px] w-[11px] rounded-full bg-[#28c840] ring-1 ring-black/5" />
        </div>
        <div className="flex-1 flex justify-center">
          <div className="flex items-center gap-1.5 h-6 px-3 rounded-md bg-white border border-neutral-200 text-[11px] text-neutral-500 font-code min-w-0 max-w-[420px] w-full justify-center">
            <Lock className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate min-w-0">
              texy.app/<span className="text-neutral-400">w/nlp-lab/p/</span>
              <span className="text-neutral-800">attention-scaling</span>
            </span>
          </div>
        </div>
        <div className="w-[46px]" />
      </div>

      {/* App header */}
      <div className="h-12 px-4 flex items-center justify-between border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-6 w-6 rounded-md bg-slate-900 text-white flex items-center justify-center font-display italic text-[15px] leading-none shrink-0">
            T
          </span>
          <div className="flex items-center gap-1.5 text-[12px] min-w-0">
            <span className="text-slate-500 hidden sm:inline">NLP Lab</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span className="text-slate-900 font-medium truncate">
              Attention Scaling in Long-Context Transformers
            </span>
            <span className="hidden md:inline-flex items-center gap-1 ml-2 text-[10.5px] text-slate-400">
              <Check className="h-3 w-3" /> Saved
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden md:flex -space-x-1">
            {[
              ["AD", "bg-amber-100 text-amber-800"],
              ["RK", "bg-sky-100 text-sky-800"],
              ["MS", "bg-emerald-100 text-emerald-800"],
            ].map(([i, c]) => (
              <span
                key={i}
                className={`h-[26px] w-[26px] rounded-full ring-2 ring-white flex items-center justify-center text-[8.5px] font-semibold tracking-[-0.02em] ${c}`}
              >
                {i}
              </span>
            ))}
          </div>
          <span className="hidden md:inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 text-[11px] text-slate-700">
            <Share2 className="h-3 w-3" /> Share
          </span>
          <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 text-[10.5px] font-semibold">
            <span className="px-2 py-0.5 rounded bg-[#138a07] text-white shadow-2xs">Visual</span>
            <span className="px-2 py-0.5 text-slate-500">Code</span>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex h-[440px] sm:h-[520px]">
        {/* Sidebar */}
        <aside className="hidden lg:flex w-[208px] shrink-0 flex-col border-r border-slate-200 bg-[#fbfcfd]">
          <div className="flex items-center gap-4 px-4 h-9 border-b border-slate-200 text-[11px]">
            <span className="text-slate-900 font-semibold border-b-2 border-slate-900 h-full flex items-center">Outline</span>
            <span className="text-slate-400">Files</span>
          </div>
          <div className="px-2 py-2.5 space-y-px">
            {OUTLINE.map((o) => (
              <div
                key={o.label}
                className={`flex items-center gap-1.5 h-[25px] rounded-md text-[11.5px] ${
                  o.active ? "bg-white text-slate-900 font-medium shadow-[0_0_0_1px_rgba(15,23,42,0.08)]" : "text-slate-600"
                }`}
                style={{ paddingLeft: 8 + o.depth * 12 }}
              >
                {o.kind ? (
                  <span className="text-[8px] font-code uppercase text-slate-400 w-3">{o.kind === "fig" ? "fig" : "tab"}</span>
                ) : null}
                <span className="truncate min-w-0">{o.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-auto border-t border-slate-200 px-3 py-3 space-y-1.5 text-[11px] font-code text-slate-500">
            <div className="text-[9.5px] uppercase tracking-[0.12em] text-slate-400 font-ui mb-2">Project</div>
            <div className="flex items-center gap-1.5 text-slate-800"><FileCode2 className="h-3 w-3 text-[#138a07]" /> main.tex</div>
            <div className="flex items-center gap-1.5"><Folder className="h-3 w-3" /> sections/</div>
            <div className="flex items-center gap-1.5"><FileText className="h-3 w-3" /> refs.bib</div>
            <div className="flex items-center gap-1.5"><FileText className="h-3 w-3" /> IEEEtran.cls</div>
          </div>
        </aside>

        {/* Editor */}
        <section className="flex-1 min-w-0 flex flex-col bg-[#f8fafc]">
          <div className="h-9 px-3 flex items-center gap-0.5 border-b border-slate-200 bg-white text-slate-500">
            {[Undo2, Redo2].map((I, k) => (
              <span key={k} className="h-6 w-6 flex items-center justify-center rounded"><I className="h-3.5 w-3.5" /></span>
            ))}
            <span className="w-px h-4 bg-slate-200 mx-1.5" />
            <span className="h-6 px-1.5 flex items-center gap-1 rounded text-[11px] text-slate-700 border border-slate-200">
              Paragraph <ChevronDown className="h-3 w-3" />
            </span>
            <span className="w-px h-4 bg-slate-200 mx-1.5" />
            {[Heading2, Bold, Italic, List, Quote].map((I, k) => (
              <span key={k} className="h-6 w-6 flex items-center justify-center rounded"><I className="h-3.5 w-3.5" /></span>
            ))}
            <span className="w-px h-4 bg-slate-200 mx-1.5 hidden sm:block" />
            {[Sigma, Table2, ImageIcon].map((I, k) => (
              <span key={k} className="h-6 w-6 hidden sm:flex items-center justify-center rounded"><I className="h-3.5 w-3.5" /></span>
            ))}
          </div>

          <div className="flex-1 overflow-hidden p-4 sm:p-6">
            <div className="paper-sheet rounded-lg h-full px-6 sm:px-9 py-7 font-serif text-[#111827] overflow-hidden">
              <div className="font-ui text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-3">sections/method.tex</div>
              <h3 className="font-ui text-[19px] font-semibold tracking-[-0.015em] text-slate-900 border-b border-slate-200 pb-1.5 mb-3">
                2.1&ensp;Attention Scaling
              </h3>
              <p className="text-[13.5px] leading-[1.75]">
                Given queries <TeX math="Q" /> and keys <TeX math="K" /> of dimension <TeX math="d_k" />, we
                compute scaled dot-product attention as
              </p>
              <div className="my-3 py-2.5 rounded-md bg-slate-50/80 border border-slate-100 text-[13px] text-center overflow-hidden">
                <TeX display math={"\\operatorname{Attn}(Q,K,V)=\\operatorname{softmax}\\!\\left(\\frac{QK^{\\top}}{\\sqrt{d_k}}\\right)V"} />
              </div>
              <p className="text-[13.5px] leading-[1.75]">
                {typed.includes("dₖ") ? (
                  <>
                    {typed.split("dₖ")[0]}
                    <TeX math="d_k" />
                    {typed.split("dₖ")[1]}
                  </>
                ) : (
                  typed.replace(/d$/, "")
                )}
                {!typed.includes("dₖ") && typed.endsWith("d") ? <TeX math="d" /> : null}
                <span className="caret inline-block w-[1.5px] h-[1.05em] -mb-[0.18em] ml-[1px] bg-slate-900" />
              </p>
            </div>
          </div>
        </section>

        {/* PDF preview */}
        <section className="hidden md:flex w-[46%] lg:w-[420px] shrink-0 flex-col border-l border-slate-200 bg-[#f1f5f9]">
          <div className="h-9 px-3 flex items-center justify-between border-b border-slate-200 bg-white">
            <div className="flex items-center gap-2">
              <span className="relative overflow-hidden flex items-center gap-1.5 h-6 px-2.5 rounded-md bg-[#138a07] text-white text-[11px] font-semibold">
                <RefreshCw className={`h-3 w-3 ${compiling ? "animate-spin" : ""}`} />
                {compiling ? "Compiling…" : "Recompile"}
              </span>
              {compiling ? (
                <span className="text-[10.5px] font-code text-slate-500">tectonic · pass 2/2</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-code text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {phase === "compiled" ? "Compiled in 1.4s" : "Up to date"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-slate-500 text-[10.5px] font-code">
              <span className="hidden lg:inline">2 / 9</span>
              <Minus className="h-3 w-3" />
              <span>100%</span>
              <Plus className="h-3 w-3" />
              <Download className="h-3.5 w-3.5 ml-1" />
            </div>
          </div>
          {compiling ? (
            <div className="h-[2px] bg-emerald-100 overflow-hidden">
              <div className="compile-bar h-full w-1/3 bg-[#138a07]" />
            </div>
          ) : (
            <div className="h-[2px]" />
          )}

          <div className="flex-1 overflow-hidden px-5 pt-4">
            <PdfPage showTyped={compiledText} dim={compiling} />
          </div>
        </section>
      </div>
    </div>
  );
}

function PdfPage({ showTyped, dim }: { showTyped: boolean; dim: boolean }) {
  return (
    <div
      className={`bg-white shadow-[0_1px_3px_rgba(15,23,42,0.12),0_12px_28px_-8px_rgba(15,23,42,0.18)] px-6 pt-6 pb-10 font-serif text-[#111] transition-opacity duration-300 ${
        dim ? "opacity-60" : "opacity-100"
      }`}
    >
      <div className="text-center">
        <div className="text-[12.5px] leading-tight font-semibold tracking-[-0.005em]">
          Attention Scaling in Long-Context Transformers
        </div>
        <div className="text-[7.5px] mt-1 text-neutral-600 italic">
          A. Dey, R. Kulkarni, M. Shah — Dept. of Computer Engineering
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5 mt-3.5 text-[6.9px] leading-[1.42] text-justify hyphens-auto">
        <div>
          <p>
            <span className="font-semibold italic">Abstract</span>—We study how logit magnitude evolves with key dimension in
            transformers trained on sequences up to 128k tokens, and show that the classical scaling term remains the dominant
            stabiliser of early-layer gradients.
          </p>
          <div className="text-center text-[6.6px] tracking-[0.08em] mt-2 mb-1">II. METHOD</div>
          <div className="italic mb-0.5">A. Attention Scaling</div>
          <p className="indent-2">
            Given queries <TeX math="Q" /> and keys <TeX math="K" /> of dimension <TeX math="d_k" />, we compute scaled
            dot-product attention as
          </p>
          <div className="relative my-1 text-[7.4px]">
            <TeX display math={"\\operatorname{Attn}(Q,K,V)=\\operatorname{softmax}\\!\\left(\\tfrac{QK^{\\top}}{\\sqrt{d_k}}\\right)V"} />
            <span className="absolute right-0 top-1/2 -translate-y-1/2">(1)</span>
          </div>
          <p
            className={`indent-2 transition-all duration-500 ${
              showTyped ? "bg-amber-100/80 opacity-100" : "opacity-0 h-0 overflow-hidden"
            }`}
          >
            {TYPED.split("dₖ")[0]}
            <TeX math="d_k" />
            {TYPED.split("dₖ")[1]}
          </p>
        </div>
        <div>
          <p className="indent-2">
            Each head attends over the full context window with rotary position embeddings applied to <TeX math="Q" /> and{" "}
            <TeX math="K" /> prior to the dot product, following the setup of prior long-context work.
          </p>
          <div className="italic mt-1.5 mb-0.5">B. Rotary Positions</div>
          <p className="indent-2">
            We use a base frequency of <TeX math="\theta = 10^{6}" /> and interpolate positions linearly beyond the training
            length. Table I summarises perplexity at each evaluation length.
          </p>
          <div className="text-center text-[6.2px] tracking-[0.06em] mt-2 mb-1">TABLE I · PERPLEXITY</div>
          <table className="w-full text-[6.4px] border-t border-b border-black">
            <thead>
              <tr className="border-b border-black/60">
                <th className="text-left font-normal py-[2px]">Model</th>
                <th className="font-normal">8k</th>
                <th className="font-normal">32k</th>
                <th className="font-normal">128k</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="py-[1px]">Baseline</td><td className="text-center">7.91</td><td className="text-center">9.04</td><td className="text-center">12.6</td></tr>
              <tr><td className="py-[1px]">+ Scaling</td><td className="text-center font-semibold">7.42</td><td className="text-center font-semibold">7.88</td><td className="text-center font-semibold">8.31</td></tr>
            </tbody>
          </table>
          <p className="indent-2 mt-1.5">
            Removing the scaling term increases the variance of attention logits linearly in <TeX math="d_k" />, which we observe
            directly in Fig. 2.
          </p>
        </div>
      </div>
      <div className="text-center text-[6.5px] text-neutral-500 mt-4">2</div>
    </div>
  );
}
