"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getUserWorkspaces } from "@/lib/workspace";
import {
  FileText,
  Shield,
  Layers,
  ArrowRight,
  Code2,
  Users,
  Eye,
  CheckCircle2,
  Terminal,
} from "lucide-react";

export default function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      checkWorkspaces();
    }
  }, [user, loading]);

  const checkWorkspaces = async () => {
    if (!user) return;
    router.push("/");
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-[#f8fafc] text-slate-900 font-sans selection:bg-indigo-100">
      {/* TOP HEADER */}
      <header className="h-16 px-6 md:px-12 flex items-center justify-between border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-slate-900 flex items-center justify-center font-bold text-white text-sm shadow-sm">
            T
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm tracking-tight text-slate-900">Texy</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
              Research Platform
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          <span>Deterministic LaTeX Engine</span>
        </div>
      </header>

      {/* HERO & AUTH */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 max-w-4xl mx-auto w-full text-center">
        {/* Release Tag */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs text-slate-700 shadow-xs mb-8">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
          <span>The Collaborative Paper Workspace</span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500 font-mono">No raw .tex required</span>
        </div>

        {/* Title */}
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 max-w-2xl leading-[1.15]">
          Write research papers simply. <br />
          <span className="text-slate-500">Compile publication LaTeX instantly.</span>
        </h1>

        <p className="mt-4 text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
          A clean workspace for academic research teams. Write naturally in rich-text or paste from AI, import Overleaf .zip templates, and compile publication-ready PDFs.
        </p>

        {/* AUTH BOX */}
        <div className="mt-10 w-full max-w-sm p-6 rounded-xl bg-white border border-slate-200 shadow-lg text-left">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-slate-900">Sign In to Texy</h2>
            <p className="text-xs text-slate-500 mt-0.5">Access your research workspaces and drafts.</p>
          </div>

          <button
            onClick={() => signInWithGoogle()}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition active:scale-[0.99] disabled:opacity-50 cursor-pointer"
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
          </button>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>Secure Firebase Auth</span>
            <span>Google Workspace</span>
          </div>
        </div>

        {/* 3 VALUE CARDS */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl text-left">
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
            <div className="h-7 w-7 rounded-md bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-3">
              <FileText className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-xs font-semibold text-slate-900">Rich-Text Paper Studio</h3>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Format sections, academic math (KaTeX), tables, and asset figures with Google Docs fluidity.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
            <div className="h-7 w-7 rounded-md bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3">
              <Code2 className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-xs font-semibold text-slate-900">Deterministic Serializer</h3>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Converts structured document AST directly into valid LaTeX templates without formatting bugs.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
            <div className="h-7 w-7 rounded-md bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 mb-3">
              <Eye className="h-3.5 w-3.5" />
            </div>
            <h3 className="text-xs font-semibold text-slate-900">Live PDF Studio</h3>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Split-pane live compiled PDF preview with single-click PDF download and .zip export.
            </p>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="h-14 px-6 md:px-12 flex items-center justify-between border-t border-slate-200 bg-white text-xs text-slate-500 font-mono">
        <span>Texy &mdash; Collaborative Research Paper Platform</span>
        <span>Author: Arjya Dey</span>
      </footer>
    </div>
  );
}
