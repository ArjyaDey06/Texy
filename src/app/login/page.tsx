"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileArchive,
  FileCode2,
  FileText,
  Folder,
  ImageIcon,
  Link2,
  Plus,
} from "lucide-react";
import HeroStudio from "@/components/landing/HeroStudio";
import PasteDemo from "@/components/landing/PasteDemo";
import { TeX, Wordmark } from "@/components/landing/TeX";

/* -------------------------------------------------------------------------- */
/*  Small building blocks                                                     */
/* -------------------------------------------------------------------------- */

function GoogleG({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}

function GithubMark({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/** Knuth-style LaTeX logo set in the display serif. */
function LaTeXLogo() {
  return (
    <span className="whitespace-nowrap">
      L
      <span className="inline-block" style={{ fontSize: "0.68em", transform: "translateY(-0.34em)", marginLeft: "-0.16em", marginRight: "-0.06em" }}>
        A
      </span>
      T
      <span className="inline-block" style={{ transform: "translateY(0.22em)", marginLeft: "-0.07em", marginRight: "-0.04em" }}>
        E
      </span>
      X
    </span>
  );
}

function SectionLabel({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 font-code text-[11.5px] uppercase tracking-[0.16em] text-neutral-500">
      <span className="text-neutral-900">{n}</span>
      <span className="h-px w-8 bg-neutral-300" />
      <span>{children}</span>
    </div>
  );
}

function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

const NAV = [
  ["Product", "#product"],
  ["Studio", "#studio"],
  ["How it works", "#how"],
  ["FAQ", "#faq"],
] as const;

const TEMPLATES = [
  { label: "IEEE", cls: "font-ui font-black tracking-[0.08em] text-[22px]" },
  { label: "ACM", cls: "font-serif font-bold tracking-[0.02em] text-[23px]" },
  { label: "nature", cls: "font-serif font-bold tracking-[-0.03em] text-[25px]" },
  { label: "Thesis", cls: "font-display italic text-[28px]" },
  { label: "Black Book", cls: "font-serif uppercase tracking-[0.18em] text-[14px] font-semibold" },
  { label: "preprint", cls: "font-code text-[17px] tracking-[-0.02em]" },
];

const FAQ = [
  {
    q: "Do I need to know LaTeX?",
    a: "No. You write in a rich-text editor with headings, lists, tables, figures and equations. Texy's serializer turns that document into clean, deterministic LaTeX behind the scenes. If you do know LaTeX, flip any file into Code mode and edit the source directly.",
  },
  {
    q: "Can I use my university's or journal's template?",
    a: "Yes. Upload the Overleaf .zip and Texy keeps the whole project intact — .cls, .sty, .bib, .bst, nested \\input / \\include files and figures. You edit chapters visually while the template shell stays untouched.",
  },
  {
    q: "What happens when I paste from ChatGPT, Claude or Gemini?",
    a: "The paste normalizer converts Markdown headings, bold and italics, lists, Markdown tables, fenced code and \\[…\\], \\(…\\) or $$…$$ math into real editor blocks. No stray asterisks, no broken braces.",
  },
  {
    q: "Am I locked in?",
    a: "Never. Every paper exports as a compiled .pdf, a standalone .tex, or a complete Overleaf-ready .zip bundle with all assets.",
  },
  {
    q: "How are documents compiled?",
    a: "With Tectonic (or pdflatex + bibtex) in an isolated, per-build directory with shell-escape disabled. Errors and warnings are parsed into readable logs, right next to the preview.",
  },
];

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function LandingPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);

  useReveal();

  useEffect(() => {
    if (!loading && user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const signIn = () => {
    signInWithGoogle().catch((err) => console.error("Sign-in failed:", err));
  };

  return (
    <div className="landing font-ui min-h-screen w-full bg-white text-neutral-950 overflow-x-hidden scroll-smooth">
      {/* ------------------------------------------------------------ NAV */}
      <header
        className={`sticky top-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-white/80 backdrop-blur-xl border-b border-neutral-200/70" : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <a href="#top" className="flex items-center">
            <Wordmark className="text-[27px] text-neutral-950" />
          </a>

          <nav className="hidden md:flex items-center gap-1 text-[14px] text-neutral-600">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} className="px-3 py-1.5 rounded-full hover:text-neutral-950 hover:bg-neutral-100 transition">
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={signIn}
              disabled={loading}
              className="hidden sm:inline-flex h-9 px-3.5 items-center text-[14px] text-neutral-700 hover:text-neutral-950 transition cursor-pointer"
            >
              Sign in
            </button>
            <button
              onClick={signIn}
              disabled={loading}
              className="group inline-flex h-9 items-center gap-1.5 pl-4 pr-3 rounded-full bg-neutral-950 text-white text-[14px] font-medium hover:bg-neutral-800 transition active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              Start writing
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ------------------------------------------------------------ HERO */}
      <section id="top" className="relative -mt-16 pt-16">
        <div className="landing-grid absolute inset-x-0 top-0 h-[720px] pointer-events-none" />
        <div className="absolute left-1/2 top-[-200px] -translate-x-1/2 h-[520px] w-[900px] rounded-full bg-[radial-gradient(closest-side,rgba(253,230,138,0.35),transparent)] pointer-events-none" />

        <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 pt-16 sm:pt-24 text-center">
          <a
            href="#studio"
            className="rise inline-flex items-center gap-2 h-8 pl-1 pr-3 rounded-full border border-neutral-200 bg-white/80 backdrop-blur text-[13px] text-neutral-600 hover:border-neutral-300 hover:text-neutral-900 transition shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            style={{ animationDelay: "0ms" }}
          >
            <span className="h-6 px-2 rounded-full bg-neutral-950 text-white text-[11px] font-medium flex items-center">New</span>
            Import any Overleaf .zip template
            <ArrowRight className="h-3 w-3" />
          </a>

          <h1
            className="rise mt-8 font-display text-[54px] leading-[0.95] sm:text-[88px] sm:leading-[0.92] lg:text-[112px] tracking-[-0.03em] text-neutral-950"
            style={{ animationDelay: "80ms" }}
          >
            Write normally.
            <br />
            <span className="italic text-neutral-400">Publish in</span>{" "}
            <span className="relative inline-block">
              <LaTeXLogo />.
              <svg
                className="absolute left-0 -bottom-1 sm:-bottom-2 w-full h-[0.18em] text-amber-300"
                viewBox="0 0 300 20"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path d="M3 14 C 60 4, 140 4, 297 10" stroke="currentColor" strokeWidth="7" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p
            className="rise mx-auto mt-7 max-w-[600px] text-[17px] sm:text-[19px] leading-[1.55] text-neutral-500 tracking-[-0.005em]"
            style={{ animationDelay: "160ms" }}
          >
            Texy is a research-paper studio for teams who&rsquo;d rather write than debug braces. Draft in rich text, paste
            from AI, and get a publication-ready PDF&nbsp;&mdash; with clean <span className="font-code text-[0.88em] text-neutral-700">.tex</span> you
            can take anywhere.
          </p>

          <div className="rise mt-9 flex flex-col sm:flex-row items-center justify-center gap-3" style={{ animationDelay: "240ms" }}>
            <button
              onClick={signIn}
              disabled={loading}
              className="group w-full sm:w-auto inline-flex items-center justify-center gap-3 h-12 pl-1.5 pr-5 rounded-full bg-neutral-950 text-white text-[15px] font-medium hover:bg-neutral-800 transition active:scale-[0.98] cursor-pointer disabled:opacity-60 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]"
            >
              <span className="h-9 w-9 rounded-full bg-white flex items-center justify-center">
                <GoogleG />
              </span>
              Continue with Google
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <a
              href="#product"
              className="w-full sm:w-auto inline-flex items-center justify-center h-12 px-6 rounded-full border border-neutral-200 bg-white text-[15px] font-medium text-neutral-800 hover:border-neutral-300 hover:bg-neutral-50 transition"
            >
              See how it works
            </a>
          </div>

          <div
            className="rise mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-neutral-500"
            style={{ animationDelay: "320ms" }}
          >
            {["No TeX install", "IEEE, ACM & thesis templates", "Export .pdf · .tex · .zip"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-neutral-900" strokeWidth={2.5} />
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Studio mockup */}
        <div className="relative max-w-[1240px] mx-auto px-3 sm:px-8 mt-16 sm:mt-20">
          <div className="rise" style={{ animationDelay: "420ms" }}>
            <HeroStudio />
          </div>
          <p className="mt-5 text-center font-serif italic text-[14px] text-neutral-500">
            <span className="not-italic font-semibold text-neutral-800">Fig. 1.</span>&ensp;The Texy studio &mdash; document outline,
            rich-text editor and a live Tectonic preview, side by side.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------ TEMPLATES */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 mt-24 sm:mt-28">
        <div className="reveal border-y border-neutral-200 py-9 flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
          <p className="text-[13.5px] text-neutral-500 lg:max-w-[210px] text-center lg:text-left leading-snug shrink-0">
            Ships with the formats your reviewers already expect.
          </p>
          <div className="flex-1 w-full grid grid-cols-3 sm:grid-cols-6 items-center gap-y-6">
            {TEMPLATES.map((t) => (
              <span
                key={t.label}
                className={`text-center text-neutral-400 hover:text-neutral-950 transition-colors duration-300 cursor-default ${t.cls}`}
              >
                {t.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ PASTE */}
      <section id="product" className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36 scroll-mt-16">
        <div className="reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
          <div className="lg:col-span-7">
            <SectionLabel n="01">Paste</SectionLabel>
            <h2 className="mt-5 font-display text-[44px] sm:text-[60px] leading-[0.98] tracking-[-0.025em]">
              Paste from anywhere.
              <br />
              <span className="italic text-neutral-400">Get structure, not syntax soup.</span>
            </h2>
          </div>
          <p className="lg:col-span-5 text-[16.5px] leading-[1.6] text-neutral-500">
            Drafted a section with an AI assistant? Paste it straight in. Headings, emphasis, lists, Markdown tables and math
            become real document blocks &mdash; and serialize to LaTeX you&rsquo;d be happy to hand-write.
          </p>
        </div>
        <div className="reveal">
          <PasteDemo />
        </div>
      </section>

      {/* ------------------------------------------------------------ BENTO */}
      <section id="studio" className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36 scroll-mt-16">
        <div className="reveal max-w-[760px] mb-12">
          <SectionLabel n="02">The studio</SectionLabel>
          <h2 className="mt-5 font-display text-[44px] sm:text-[60px] leading-[0.98] tracking-[-0.025em]">
            Everything a paper needs.
            <br />
            <span className="italic text-neutral-400">Nothing it doesn&rsquo;t.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          {/* Template import */}
          <article className="reveal md:col-span-4 rounded-3xl border border-neutral-200 bg-[#fafaf9] p-7 sm:p-9 flex flex-col lg:flex-row gap-8 overflow-hidden">
            <div className="lg:max-w-[260px] flex flex-col">
              <h3 className="text-[21px] font-semibold tracking-[-0.02em]">Bring your own template</h3>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-neutral-500">
                Upload your department&rsquo;s Overleaf .zip. Classes, styles, bibliographies and nested includes come along
                &mdash; the template shell stays exactly as your guidelines demand.
              </p>
              <div className="mt-auto pt-6 flex flex-wrap gap-1.5 font-code text-[11px] text-neutral-600">
                {[".cls", ".sty", ".bib", ".bst", "\\input", "figures/"].map((x) => (
                  <span key={x} className="px-2 py-0.5 rounded-md bg-white border border-neutral-200">{x}</span>
                ))}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="paper-sheet rounded-xl overflow-hidden">
                <div className="h-10 px-4 flex items-center justify-between gap-3 border-b border-neutral-100 whitespace-nowrap">
                  <span className="flex items-center gap-2 text-[12.5px] font-medium min-w-0">
                    <FileArchive className="h-3.5 w-3.5 text-neutral-500 shrink-0" /> <span className="truncate">be-project-report.zip</span>
                  </span>
                  <span className="text-[11px] font-code text-emerald-700 inline-flex items-center gap-1 shrink-0">
                    <Check className="h-3 w-3" /> 23 files<span className="hidden sm:inline"> imported</span>
                  </span>
                </div>
                <div className="p-3 font-code text-[12px] text-neutral-600 space-y-0.5">
                  {[
                    { i: FileCode2, n: "report.tex", d: 0, tag: "main", c: "text-[#138a07]" },
                    { i: FileText, n: "apsit.cls", d: 0, tag: "class" },
                    { i: Folder, n: "chapters/", d: 0 },
                    { i: FileCode2, n: "ch1_introduction.tex", d: 1, tag: "visual" },
                    { i: FileCode2, n: "ch2_literature.tex", d: 1, tag: "visual" },
                    { i: FileCode2, n: "ch3_methodology.tex", d: 1, tag: "visual" },
                    { i: FileText, n: "references.bib", d: 0, tag: "42 entries" },
                    { i: ImageIcon, n: "figures/", d: 0, tag: "12 images" },
                  ].map((f) => (
                    <div key={f.n} className="flex items-center gap-2 h-7 px-2 rounded-md hover:bg-neutral-50" style={{ paddingLeft: 8 + f.d * 18 }}>
                      <f.i className={`h-3.5 w-3.5 shrink-0 ${f.c ?? "text-neutral-400"}`} />
                      <span className="truncate text-neutral-800">{f.n}</span>
                      {f.tag ? (
                        <span className="ml-auto text-[10px] text-neutral-400 shrink-0">{f.tag}</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>

          {/* Math */}
          <article className="reveal md:col-span-2 rounded-3xl border border-neutral-200 bg-white p-7 sm:p-8 flex flex-col overflow-hidden">
            <h3 className="text-[21px] font-semibold tracking-[-0.02em]">Math that typesets</h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-neutral-500">
              Inline and display equations with live KaTeX rendering, numbered for you.
            </p>
            <div className="mt-auto pt-8 space-y-5 text-neutral-900">
              <div className="text-[17px]">
                <TeX display math={"\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}"} />
              </div>
              <div className="h-px bg-neutral-100" />
              <div className="text-[15px]">
                <TeX display math={"P(\\theta\\mid x) = \\frac{P(x\\mid\\theta)\\,P(\\theta)}{P(x)}"} />
              </div>
            </div>
          </article>

          {/* Logs */}
          <article className="reveal md:col-span-2 rounded-3xl border border-neutral-200 bg-white p-7 sm:p-8 flex flex-col overflow-hidden">
            <h3 className="text-[21px] font-semibold tracking-[-0.02em]">Logs a human can read</h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-neutral-500">
              Isolated Tectonic builds. Errors and warnings parsed and pinned to the line.
            </p>
            <div className="mt-7 rounded-xl bg-[#fafaf9] border border-neutral-200 p-4 font-code text-[11px] leading-[1.85] text-neutral-500 overflow-hidden">
              <div><span className="text-neutral-400">$</span> <span className="text-neutral-800">tectonic report.tex</span></div>
              <div>note: Running BibTeX on report.aux</div>
              <div className="text-amber-700">
                <span className="px-1 rounded bg-amber-100 text-[9.5px] mr-1">WARN</span>Overfull \hbox · ch2:41
              </div>
              <div>note: Rerunning for references</div>
              <div className="text-emerald-700">
                <span className="px-1 rounded bg-emerald-100 text-[9.5px] mr-1">OK</span>report.pdf · 71 pages
              </div>
            </div>
          </article>

          {/* Roles */}
          <article className="reveal md:col-span-2 rounded-3xl border border-neutral-200 bg-white p-7 sm:p-8 flex flex-col overflow-hidden">
            <h3 className="text-[21px] font-semibold tracking-[-0.02em]">Roles for the whole lab</h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-neutral-500">
              Shared workspaces with owners, admins, editors and read-only reviewers.
            </p>
            <div className="mt-7 space-y-2.5">
              {[
                ["AD", "Arjya Dey", "Owner", "bg-amber-100 text-amber-800"],
                ["RK", "Riya Kulkarni", "Editor", "bg-sky-100 text-sky-800"],
                ["MS", "Prof. M. Shah", "Viewer", "bg-emerald-100 text-emerald-800"],
              ].map(([i, n, r, c]) => (
                <div key={n} className="flex items-center gap-3">
                  <span className={`h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-semibold ${c}`}>{i}</span>
                  <span className="text-[14px] text-neutral-800">{n}</span>
                  <span className="ml-auto font-code text-[10.5px] uppercase tracking-[0.08em] text-neutral-500 px-2 py-0.5 rounded-md border border-neutral-200">
                    {r}
                  </span>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-2 text-[12.5px] text-neutral-500">
                <Link2 className="h-3.5 w-3.5" />
                <span className="font-code truncate">texy.app/invite/7f3a…</span>
              </div>
            </div>
          </article>

          {/* Export */}
          <article className="reveal md:col-span-2 rounded-3xl border border-neutral-200 bg-white p-7 sm:p-8 flex flex-col overflow-hidden">
            <h3 className="text-[21px] font-semibold tracking-[-0.02em]">Leave whenever you like</h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-neutral-500">
              One click for a compiled PDF, standalone source, or a full Overleaf bundle.
            </p>
            <div className="mt-auto pt-7 grid grid-cols-3 gap-2.5">
              {[
                [".pdf", "214 KB", "bg-red-50 text-red-700"],
                [".tex", "38 KB", "bg-sky-50 text-sky-700"],
                [".zip", "2.1 MB", "bg-amber-50 text-amber-700"],
              ].map(([ext, size, c]) => (
                <div key={ext} className="paper-sheet rounded-lg aspect-[3/4] p-2.5 flex flex-col">
                  <div className="space-y-1">
                    <div className="h-[3px] w-4/5 bg-neutral-200 rounded" />
                    <div className="h-[3px] w-3/5 bg-neutral-100 rounded" />
                    <div className="h-[3px] w-full bg-neutral-100 rounded" />
                  </div>
                  <span className={`mt-auto self-start font-code text-[11px] font-semibold px-1.5 py-0.5 rounded ${c}`}>{ext}</span>
                  <span className="font-code text-[9.5px] text-neutral-400 mt-1">{size}</span>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* ------------------------------------------------------------ HOW */}
      <section id="how" className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36 scroll-mt-16">
        <div className="reveal max-w-[760px] mb-14">
          <SectionLabel n="03">How it works</SectionLabel>
          <h2 className="mt-5 font-display text-[44px] sm:text-[60px] leading-[0.98] tracking-[-0.025em]">
            From blank page to
            <br />
            <span className="italic text-neutral-400">camera-ready.</span>
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 border-t border-neutral-200">
          {[
            ["i.", "Open a workspace", "Create one per lab, grant or course and invite co-authors by link, each with the right role."],
            ["ii.", "Choose the shape", "Start from IEEE, ACM, Nature, a preprint or thesis preset — or import your institution's .zip template."],
            ["iii.", "Write, compile, submit", "Write chapter by chapter, recompile in a click, and export the exact PDF your committee asked for."],
          ].map(([n, t, d], i) => (
            <div
              key={n}
              className={`reveal pt-8 pb-4 md:pr-10 ${i > 0 ? "md:pl-10 md:border-l border-neutral-200" : ""} ${i > 0 ? "border-t md:border-t-0 border-neutral-200 mt-6 md:mt-0" : ""}`}
              style={{ transitionDelay: `${i * 90}ms` }}
            >
              <span className="font-display italic text-[44px] leading-none text-neutral-300">{n}</span>
              <h3 className="mt-6 text-[20px] font-semibold tracking-[-0.02em]">{t}</h3>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-neutral-500">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ STATEMENT */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36">
        <div className="reveal text-center">
          <p className="font-display text-[38px] sm:text-[58px] lg:text-[68px] leading-[1.02] tracking-[-0.025em] max-w-[980px] mx-auto">
            <LaTeXLogo />-quality output,{" "}
            <span className="italic text-neutral-400">without the</span> <LaTeXLogo />{" "}
            <span className="italic text-neutral-400">homework.</span>
          </p>
        </div>
        <div className="reveal mt-16 grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 rounded-3xl overflow-hidden">
          {[
            ["6", "built-in academic templates"],
            ["3", "export formats, zero lock-in"],
            ["4", "access roles per workspace"],
            ["0", "lines of LaTeX required"],
          ].map(([n, l], i) => (
            <div
              key={l}
              className={`p-7 sm:p-9 ${i % 2 === 1 ? "border-l" : ""} ${i >= 2 ? "border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""} border-neutral-200`}
            >
              <div className="font-display text-[64px] sm:text-[76px] leading-none tracking-[-0.03em] tabular-nums">{n}</div>
              <div className="mt-3 text-[14px] text-neutral-500">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ FAQ */}
      <section id="faq" className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36 scroll-mt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="reveal lg:col-span-4">
            <SectionLabel n="04">FAQ</SectionLabel>
            <h2 className="mt-5 font-display text-[44px] sm:text-[56px] leading-[0.98] tracking-[-0.025em]">
              Questions,
              <br />
              <span className="italic text-neutral-400">answered.</span>
            </h2>
          </div>
          <div className="reveal lg:col-span-8 border-t border-neutral-200">
            {FAQ.map((f, i) => (
              <details key={f.q} className="group border-b border-neutral-200" open={i === 0}>
                <summary className="flex items-center justify-between gap-6 py-6 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span className="text-[17.5px] font-medium tracking-[-0.015em] text-neutral-900">{f.q}</span>
                  <span className="h-8 w-8 shrink-0 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-500 group-open:rotate-45 group-open:bg-neutral-950 group-open:text-white group-open:border-neutral-950 transition-all duration-300">
                    <Plus className="h-4 w-4" />
                  </span>
                </summary>
                <p className="pb-7 -mt-1 pr-14 text-[15.5px] leading-[1.65] text-neutral-500">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ CTA */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-28 sm:pt-36">
        <div className="reveal relative rounded-[28px] border border-neutral-200 bg-[#fafaf9] overflow-hidden">
          <div className="landing-dots absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_75%)]" />
          <div className="relative px-6 py-20 sm:py-28 flex flex-col items-center text-center">
            <div className="paper-sheet rounded-sm w-full max-w-[520px] px-8 sm:px-14 pt-12 pb-10 rotate-[-0.6deg]">
              <div className="font-serif text-[10.5px] uppercase tracking-[0.22em] text-neutral-400">Manuscript · Draft 1</div>
              <h2 className="mt-5 font-display text-[40px] sm:text-[52px] leading-[1] tracking-[-0.025em]">
                Your next paper
                <br />
                <span className="italic">starts here.</span>
              </h2>
              <div className="mt-5 font-serif italic text-[14px] text-neutral-500">You &amp; your co-authors</div>
              <div className="mx-auto mt-6 h-px w-16 bg-neutral-200" />
              <p className="mt-6 font-serif text-[14px] leading-[1.7] text-neutral-600 text-justify [text-align-last:center]">
                <span className="font-semibold not-italic">Abstract&mdash;</span>Sign in with Google, open a workspace and pick
                a template. Your first compiled PDF is about a minute away.
              </p>
            </div>
            <button
              onClick={signIn}
              disabled={loading}
              className="group mt-12 inline-flex items-center gap-3 h-12 pl-1.5 pr-5 rounded-full bg-neutral-950 text-white text-[15px] font-medium hover:bg-neutral-800 transition active:scale-[0.98] cursor-pointer disabled:opacity-60 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]"
            >
              <span className="h-9 w-9 rounded-full bg-white flex items-center justify-center">
                <GoogleG />
              </span>
              Continue with Google
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ FOOTER */}
      <footer className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-24 pb-10">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-10 pb-14 border-b border-neutral-200">
          <div className="col-span-2 md:col-span-6">
            <div className="flex items-center">
              <Wordmark className="text-[27px]" />
            </div>
            <p className="mt-4 max-w-[340px] text-[14.5px] leading-[1.6] text-neutral-500">
              A collaborative studio for research papers, theses and black books. Write like a human, publish like Knuth.
            </p>
          </div>
          <div className="md:col-span-3">
            <div className="text-[13px] font-medium text-neutral-900">Product</div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-neutral-500">
              {NAV.map(([label, href]) => (
                <li key={href}>
                  <a href={href} className="hover:text-neutral-950 transition">{label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div className="md:col-span-3">
            <div className="text-[13px] font-medium text-neutral-900">Project</div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-neutral-500">
              <li>
                <a href="https://github.com/ArjyaDey06" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-neutral-950 transition">
                  <GithubMark /> GitHub <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
              <li>
                <button onClick={signIn} className="hover:text-neutral-950 transition cursor-pointer">Sign in</button>
              </li>
            </ul>
          </div>
        </div>
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12.5px] text-neutral-400">
          <span>
            Designed &amp; built by{" "}
            <a href="https://github.com/ArjyaDey06" target="_blank" rel="noreferrer" className="text-neutral-700 hover:text-neutral-950 underline decoration-neutral-300 underline-offset-4">
              Arjya Dey
            </a>
          </span>
          <span className="font-serif italic">Set in Instrument Serif &amp; Geist. Typeset with Tectonic.</span>
        </div>
      </footer>
    </div>
  );
}
