"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowRight, Check, FileText, Terminal, Sparkles } from "lucide-react";

export default function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [previewMode, setPreviewMode] = useState<"visual" | "code">("visual");

  useEffect(() => {
    if (!loading && user) {
      router.push("/");
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#050505] text-white font-sans selection:bg-emerald-500 selection:text-black overflow-x-hidden">
      {/* TOP BAR */}
      <header className="w-full max-w-7xl mx-auto px-6 sm:px-10 h-16 flex items-center justify-between border-b border-zinc-900">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-white text-black flex items-center justify-center font-black text-sm tracking-tighter">
            T
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-sm tracking-tight text-white">Texy</span>
            <span className="font-mono text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-400 border border-zinc-800">
              Studio
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          <span className="hidden sm:inline">Tectonic LaTeX Engine</span>
          <span className="sm:hidden">Engine Ready</span>
        </div>
      </header>

      {/* HERO SECTION */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 py-12 sm:py-16 lg:py-20 flex flex-col justify-center gap-16 lg:gap-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* LEFT: EDITORIAL COPY & GOOGLE SIGN IN */}
          <div className="lg:col-span-6 flex flex-col items-start text-left">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-400 mb-5">
              00 / Collaborative Typesetting
            </span>

            <h1 className="text-4xl sm:text-6xl xl:text-[68px] font-black tracking-tighter leading-[0.95] text-white">
              Write normally.
              <br />
              Publish in{" "}
              <span className="font-serif italic font-normal text-emerald-400">
                LaTeX.
              </span>
            </h1>

            <p className="mt-6 text-sm sm:text-base text-zinc-400 max-w-lg leading-relaxed">
              A focused studio for research papers and university black books.
              Draft in rich text or paste from AI, import Overleaf{" "}
              <code className="font-mono text-xs text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                .zip
              </code>{" "}
              templates, and compile publication-ready PDFs in real time.
            </p>

            {/* PRIMARY AUTH CTA */}
            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4 w-full sm:w-auto">
              <button
                onClick={() => signInWithGoogle()}
                disabled={loading}
                className="group inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-full bg-white hover:bg-zinc-200 text-black text-sm font-semibold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer shadow-[0_0_30px_rgba(255,255,255,0.12)]"
              >
                <svg className="h-4 w-4 shrink-0" width="16" height="16" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>

              <span className="font-mono text-[11px] text-zinc-500">
                Instant workspace · No .tex setup
              </span>
            </div>

            {/* COMPACT SPEC STRIP */}
            <div className="mt-10 pt-6 border-t border-zinc-900 w-full max-w-lg grid grid-cols-3 gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                  Formats
                </p>
                <p className="text-xs sm:text-sm font-semibold text-zinc-200 mt-1">
                  IEEE · ACM · Thesis
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                  Math &amp; Tables
                </p>
                <p className="text-xs sm:text-sm font-semibold text-zinc-200 mt-1">
                  KaTeX + Auto-Index
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                  Export
                </p>
                <p className="text-xs sm:text-sm font-semibold text-zinc-200 mt-1">
                  .pdf · .tex · .zip
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT: INTERACTIVE STUDIO PREVIEW */}
          <div className="lg:col-span-6 w-full">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden">
              {/* Mockup Top Bar */}
              <div className="px-4 py-2.5 border-b border-zinc-800/90 bg-zinc-900/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  </div>
                  <div className="ml-2 flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-300 truncate">
                    <FileText className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span>chapter2.tex</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center bg-zinc-900 p-0.5 rounded-md border border-zinc-800 text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("visual")}
                      className={`px-2 py-0.5 rounded transition cursor-pointer ${
                        previewMode === "visual"
                          ? "bg-[#138a07] text-white"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Visual
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("code")}
                      className={`px-2 py-0.5 rounded transition cursor-pointer ${
                        previewMode === "code"
                          ? "bg-[#138a07] text-white"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Code
                    </button>
                  </div>

                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/70 text-emerald-400 border border-emerald-800/60 text-[10px] font-mono">
                    <Check className="w-3 h-3" />
                    Compiled
                  </span>
                </div>
              </div>

              {/* Split Preview Body */}
              <div className="grid grid-cols-1 sm:grid-cols-2 min-h-[330px]">
                {/* Left: Editor Side */}
                <div className="p-5 border-b sm:border-b-0 sm:border-r border-zinc-800 bg-zinc-950 flex flex-col justify-between">
                  {previewMode === "visual" ? (
                    <div className="space-y-3">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-amber-400">
                        <Sparkles className="w-3 h-3" />
                        Rich-Text Mode
                      </span>
                      <h3 className="font-serif text-lg font-bold text-white leading-snug">
                        2.1 Attention Scaling
                      </h3>
                      <p className="font-serif text-xs text-zinc-300 leading-relaxed">
                        Given query <span className="font-mono text-emerald-400">Q</span> and key{" "}
                        <span className="font-mono text-emerald-400">K</span>, scaled dot-product
                        attention stabilizes gradients during deep training:
                      </p>
                      <div className="px-3 py-2 rounded-lg bg-zinc-900/90 border border-zinc-800 font-serif italic text-xs text-zinc-200 text-center">
                        Attention(Q, K, V) = softmax(QKᵀ / √dₖ) V
                      </div>
                    </div>
                  ) : (
                    <pre className="font-mono text-[11px] leading-relaxed text-zinc-300 overflow-x-auto">
{`\\section{Attention Scaling}
Given query $Q$ and key $K$,
scaled dot-product attention
stabilizes gradients:

\\begin{equation}
  \\mathrm{Attn}(Q,K,V) =
  \\mathrm{softmax}\\!\\left(
    \\frac{QK^\\top}{\\sqrt{d_k}}
  \\right)V
\\end{equation}`}
                    </pre>
                  )}

                  <div className="mt-5 pt-3 border-t border-zinc-900 flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <Terminal className="w-3 h-3" />
                      AST → LaTeX
                    </span>
                    <span>0 errors</span>
                  </div>
                </div>

                {/* Right: Crisp White Compiled PDF Sheet */}
                <div className="p-5 bg-zinc-900/50 flex items-center justify-center">
                  <div className="w-full rounded-md bg-white text-black p-5 shadow-xl border border-zinc-200 font-serif">
                    <p className="text-[9px] uppercase tracking-widest text-zinc-500 text-center mb-2">
                      IEEE Conference · Page 2
                    </p>
                    <h4 className="text-xs font-bold tracking-tight text-zinc-900 border-b border-zinc-200 pb-1.5 mb-2.5">
                      II. ATTENTION SCALING
                    </h4>
                    <p className="text-[10.5px] leading-relaxed text-zinc-800">
                      Given query <em>Q</em> and key <em>K</em>, scaled dot-product attention
                      stabilizes gradients during deep training:
                    </p>
                    <div className="my-2.5 py-1.5 text-center text-[10.5px] italic text-zinc-900 bg-zinc-50 rounded border border-zinc-100">
                      Attn(Q, K, V) = softmax(QKᵀ / √dₖ) V
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="h-1.5 bg-zinc-200 rounded w-full" />
                      <div className="h-1.5 bg-zinc-200 rounded w-5/6" />
                      <div className="h-1.5 bg-zinc-100 rounded w-4/5" />
                      <div className="h-1.5 bg-zinc-100 rounded w-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* NUMBERED EDITORIAL FEATURE STRIP */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-zinc-900">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] text-amber-400 tracking-widest">01</span>
            <h3 className="text-base font-bold text-white tracking-tight">
              Write Without Friction
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Format chapters, KaTeX equations, captioned tables, and figures with Google Docs fluidity—or paste straight from AI.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] text-emerald-400 tracking-widest">02</span>
            <h3 className="text-base font-bold text-white tracking-tight">
              Overleaf .zip Ready
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Import multi-file college Black Books and journal templates. Edit chapter-by-chapter in Visual or raw Code mode.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] text-zinc-400 tracking-widest">03</span>
            <h3 className="text-base font-bold text-white tracking-tight">
              Deterministic PDFs
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Resizable split-pane preview powered by Tectonic with live compiler logs and one-click PDF, .tex, and .zip export.
            </p>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="w-full max-w-7xl mx-auto px-6 sm:px-10 h-14 flex items-center justify-between border-t border-zinc-900 font-mono text-[11px] text-zinc-500">
        <span>Texy &mdash; Research Paper Studio</span>
        <span>Crafted by Arjya Dey</span>
      </footer>
    </div>
  );
}
