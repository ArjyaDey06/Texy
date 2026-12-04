"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { getPaper, updatePaperContent, updatePaperPdf, PAPER_TEMPLATES } from "@/lib/papers";
import { getWorkspaceMembers } from "@/lib/workspace";
import { saveExtractedAssetsToDb } from "@/lib/assets";
import {
  getPaperFiles,
  replaceAllPaperFiles,
  savePaperFile,
} from "@/lib/projectFiles";
import { PaperEditor } from "@/components/editor/PaperEditor";
import { PdfPreviewPane } from "@/components/editor/PdfPreviewPane";
import { AssetPickerModal } from "@/components/editor/AssetPickerModal";
import { Paper, WorkspaceMember, ProjectFile, WorkspaceRole } from "@/types";
import {
  serializeDocumentToLatex,
  serializeBodyOnlyToLatex,
} from "@/lib/latex/serializer";
import { authFetch } from "@/lib/authFetch";
import {
  ArrowLeft,
  RefreshCw,
  ChevronRight,
  Loader2,
  Upload,
  ListChecks,
  BookOpen,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";

export default function PaperStudioPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params?.workspaceId as string;
  const paperId = params?.paperId as string;

  const { user } = useAuth();
  const [paper, setPaper] = useState<Paper | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [title, setTitle] = useState("");
  const [templateId, setTemplateId] = useState("thesis-report");
  const [autoIndex, setAutoIndex] = useState(true);
  const [useChapters, setUseChapters] = useState(true);
  const [customPreamble, setCustomPreamble] = useState<string | undefined>(undefined);
  const [contentJson, setContentJson] = useState<any>(null);
  const [externalUpdateVersion, setExternalUpdateVersion] = useState(0);
  const [latexCode, setLatexCode] = useState("");
  const [isCustomLatex, setIsCustomLatex] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [isCompiling, setIsCompiling] = useState(false);
  const [isImportingTemplate, setIsImportingTemplate] = useState(false);
  const [compileLogs, setCompileLogs] = useState<string | undefined>(undefined);
  const [compileErrors, setCompileErrors] = useState<string[]>([]);
  const [compileStats, setCompileStats] = useState<{ errors: number; warnings: number } | undefined>(undefined);
  const [isPdfOutdated, setIsPdfOutdated] = useState(false);
  const [mainCandidates, setMainCandidates] = useState<string[]>([]);
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>([]);
  const [mainFile, setMainFile] = useState<string>("main.tex");
  const [activeFilePath, setActiveFilePath] = useState<string>("main.tex");
  const [openFilePaths, setOpenFilePaths] = useState<string[]>([]);
  const [myRole, setMyRole] = useState<WorkspaceRole>("EDITOR");
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isResizingSplit) return;
    const handlePointerMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(72, Math.max(28, pct)));
    };
    const handlePointerUp = () => setIsResizingSplit(false);

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isResizingSplit]);

  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestJsonRef = useRef<any>(null);
  const isCustomLatexRef = useRef(false);
  const templateFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (paperId && workspaceId) {
      loadData();
    }
  }, [paperId, workspaceId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const p = await getPaper(paperId);
      if (!p) {
        alert("Paper not found");
        router.push(`/workspace/${workspaceId}/papers`);
        return;
      }
      setPaper(p);
      setTitle(p.title);
      const tpl = p.templateId || "thesis-report";
      setTemplateId(tpl);

      const defaultChapters =
        p.useChapters !== undefined
          ? p.useChapters
          : tpl === "thesis-report" || tpl === "university-blackbook";
      const defaultAutoIndex = p.autoIndex !== undefined ? p.autoIndex : true;

      setUseChapters(defaultChapters);
      setAutoIndex(defaultAutoIndex);
      setCustomPreamble(p.customPreamble);
      setContentJson(p.contentJson);
      const subFiles = await getPaperFiles(paperId);
      const loadedFiles =
        subFiles.length > 0
          ? subFiles
          : Array.isArray(p.projectFiles)
          ? p.projectFiles
          : [];
      setProjectFiles(loadedFiles);
      const resolvedMain = p.mainFile || "main.tex";
      setMainFile(resolvedMain);
      setActiveFilePath(resolvedMain);
      setOpenFilePaths(
        loadedFiles.length > 0
          ? loadedFiles
              .filter((f) => f.kind === "tex")
              .slice(0, 4)
              .map((f) => f.path)
          : []
      );
      latestJsonRef.current = p.contentJson;

      const hasMultiTexProject = loadedFiles.some((f) => f.kind === "tex");
      const hasStoredLatex =
        hasMultiTexProject && Boolean(p.latexCode && p.latexCode.trim().length > 0);
      setIsCustomLatex(hasStoredLatex);
      isCustomLatexRef.current = hasStoredLatex;

      const memList = await getWorkspaceMembers(workspaceId);
      setMembers(memList);
      if (user) {
        const me = memList.find((m) => m.uid === user.uid);
        if (me?.role) setMyRole(me.role);
      }
      const authorNames = memList.map((m) => m.displayName || m.email || "Author");

      const effectiveTex: string = hasStoredLatex
        ? (p.latexCode || "")
        : serializeDocumentToLatex(p.contentJson, {
            templateId: tpl,
            title: p.title,
            authors: authorNames.length > 0 ? authorNames : ["Research Team"],
            autoIndex: defaultAutoIndex,
            useChapters: defaultChapters,
            customPreamble: p.customPreamble,
          });
      setLatexCode(effectiveTex);
      setPdfUrl(p.pdfUrl || null);

      const myResolvedRole = user ? memList.find((m) => m.uid === user.uid)?.role : undefined;

      // Automatically compile on initial studio load for editors/admins so the preview is fresh
      if (myResolvedRole !== "VIEWER") {
        setTimeout(() => {
          handleCompile({
            activeTpl: tpl,
            activeLatex: effectiveTex,
            activeJson: p.contentJson,
            activeTitle: p.title,
            activeAutoIndex: defaultAutoIndex,
            activeUseChapters: defaultChapters,
            forceUseLatex: hasStoredLatex,
            activeProjectFiles: loadedFiles,
            activeMainFile: resolvedMain,
          });
        }, 80);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Continuous Behind-The-Scenes (BTS) LaTeX generation + debounced cloud persistence
  const triggerAutoSave = useCallback(
    (
      newJson: any,
      liveTex: string,
      overrides?: {
        templateId?: string;
        autoIndex?: boolean;
        useChapters?: boolean;
        customPreamble?: string;
      }
    ) => {
      setSaveStatus("unsaved");
      latestJsonRef.current = newJson;

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(async () => {
        setSaveStatus("saving");
        try {
          await updatePaperContent(paperId, newJson, liveTex, overrides);
          setSaveStatus("saved");
        } catch (err) {
          console.error("Auto-save failed:", err);
          setSaveStatus("unsaved");
        }
      }, 1200);
    },
    [paperId]
  );

  const isReadOnly = myRole === "VIEWER";

  const handleEditorChange = (newJson: any) => {
    if (isReadOnly) return;
    setContentJson(newJson);
    latestJsonRef.current = newJson;

    // Always keep .tex in sync behind the scenes when writing in Visual mode
    // (even after importing a .zip/.tex, preserving customPreamble).
    const authorNames = members.map((m) => m.displayName || m.email || "Author");
    const currentTex = serializeDocumentToLatex(newJson, {
      templateId,
      title,
      authors: authorNames.length > 0 ? authorNames : ["Research Team"],
      autoIndex,
      useChapters,
      customPreamble,
    });
    setLatexCode(currentTex);
    if (isCustomLatexRef.current || isCustomLatex) {
      setIsCustomLatex(false);
      isCustomLatexRef.current = false;
    }

    if (projectFiles.length > 0) {
      const mainPf = projectFiles.find((f) => f.path === mainFile);
      if (mainPf && mainPf.kind === "tex") {
        const updatedMain: ProjectFile = {
          ...mainPf,
          content: currentTex,
          contentJson: newJson,
        };
        setProjectFiles((prev) =>
          prev.map((f) => (f.path === mainFile ? updatedMain : f))
        );
        savePaperFile(paperId, workspaceId, updatedMain).catch(console.error);
      }
    }

    triggerAutoSave(newJson, currentTex);
  };

  const handleLatexChange = (newTex: string) => {
    setLatexCode(newTex);
    setIsCustomLatex(true);
    isCustomLatexRef.current = true;
    setSaveStatus("unsaved");

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(async () => {
      setSaveStatus("saving");
      try {
        await updatePaperContent(paperId, latestJsonRef.current || contentJson, newTex);
        setSaveStatus("saved");
      } catch (err) {
        console.error("Auto-save LaTeX failed:", err);
        setSaveStatus("unsaved");
      }
    }, 1200);
  };

  const handleResetLatex = async () => {
    const currentJson = latestJsonRef.current || contentJson;
    const authorNames = members.map((m) => m.displayName || m.email || "Author");
    const freshlySerialized = serializeDocumentToLatex(currentJson, {
      templateId,
      title,
      authors: authorNames.length > 0 ? authorNames : ["Research Team"],
      autoIndex,
      useChapters,
      customPreamble,
    });
    setLatexCode(freshlySerialized);
    setIsCustomLatex(false);
    isCustomLatexRef.current = false;
    setSaveStatus("saving");
    try {
      await updatePaperContent(paperId, currentJson, freshlySerialized);
      setSaveStatus("saved");
    } catch (err) {
      console.error("Reset LaTeX failed:", err);
      setSaveStatus("unsaved");
    }
  };

  const handleTitleChange = async (newTitle: string) => {
    setTitle(newTitle);
    setSaveStatus("saving");
    try {
      const authorNames = members.map((m) => m.displayName || m.email || "Author");
      const tex = isCustomLatex
        ? latexCode
        : serializeDocumentToLatex(latestJsonRef.current || contentJson, {
            templateId,
            title: newTitle,
            authors: authorNames.length > 0 ? authorNames : ["Research Team"],
            autoIndex,
            useChapters,
            customPreamble,
          });
      if (!isCustomLatex) setLatexCode(tex);
      await updatePaperContent(paperId, latestJsonRef.current || contentJson, tex, {
        title: newTitle,
      });
      setSaveStatus("saved");
    } catch (err) {
      console.error(err);
    }
  };

  const handleTemplateChange = async (newTemplateId: string) => {
    setTemplateId(newTemplateId);
    const shouldUseChapters =
      newTemplateId === "thesis-report" || newTemplateId === "university-blackbook"
        ? true
        : useChapters;
    setUseChapters(shouldUseChapters);
    setCustomPreamble(undefined);
    setSaveStatus("saving");
    try {
      const authorNames = members.map((m) => m.displayName || m.email || "Author");
      const tex = serializeDocumentToLatex(latestJsonRef.current || contentJson, {
        templateId: newTemplateId,
        title,
        authors: authorNames.length > 0 ? authorNames : ["Research Team"],
        autoIndex,
        useChapters: shouldUseChapters,
      });
      setLatexCode(tex);
      setIsCustomLatex(false);
      await updatePaperContent(paperId, latestJsonRef.current || contentJson, tex, {
        templateId: newTemplateId,
        useChapters: shouldUseChapters,
      });
      setSaveStatus("saved");
      handleCompile({
        activeTpl: newTemplateId,
        activeLatex: tex,
        activeAutoIndex: autoIndex,
        activeUseChapters: shouldUseChapters,
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAutoIndex = async () => {
    const nextVal = !autoIndex;
    setAutoIndex(nextVal);
    const authorNames = members.map((m) => m.displayName || m.email || "Author");
    const tex = serializeDocumentToLatex(latestJsonRef.current || contentJson, {
      templateId,
      title,
      authors: authorNames.length > 0 ? authorNames : ["Research Team"],
      autoIndex: nextVal,
      useChapters,
      customPreamble,
    });
    setLatexCode(tex);
    setIsCustomLatex(false);
    await updatePaperContent(paperId, latestJsonRef.current || contentJson, tex, {
      autoIndex: nextVal,
    });
    handleCompile({
      activeTpl: templateId,
      activeLatex: tex,
      activeAutoIndex: nextVal,
      activeUseChapters: useChapters,
    });
  };

  const handleToggleUseChapters = async () => {
    const nextVal = !useChapters;
    setUseChapters(nextVal);
    const authorNames = members.map((m) => m.displayName || m.email || "Author");
    const tex = serializeDocumentToLatex(latestJsonRef.current || contentJson, {
      templateId,
      title,
      authors: authorNames.length > 0 ? authorNames : ["Research Team"],
      autoIndex,
      useChapters: nextVal,
      customPreamble,
    });
    setLatexCode(tex);
    setIsCustomLatex(false);
    await updatePaperContent(paperId, latestJsonRef.current || contentJson, tex, {
      useChapters: nextVal,
    });
    handleCompile({
      activeTpl: templateId,
      activeLatex: tex,
      activeAutoIndex: autoIndex,
      activeUseChapters: nextVal,
    });
  };

  const handleImportTemplateFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImportingTemplate(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("workspaceId", workspaceId);

      const res = await authFetch("/api/templates/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to import template");

      const importedTitle = data.title || title;
      const importedTpl = data.templateId || "university-blackbook";
      const importedChapters = Boolean(data.useChapters);
      const importedPreamble = data.customPreamble || undefined;
      const importedJson = data.contentJson;
      const importedProjectFiles: ProjectFile[] = Array.isArray(data.projectFiles)
        ? data.projectFiles
        : [];
      const importedMainFile: string = data.mainFile || "main.tex";
      const importedBundleId: string | undefined = data.projectBundleId;

      setTitle(importedTitle);
      setTemplateId(importedTpl);
      setUseChapters(importedChapters);
      setAutoIndex(true);
      setCustomPreamble(importedPreamble);
      setContentJson(importedJson);
      const savedFiles =
        importedProjectFiles.length > 0
          ? await replaceAllPaperFiles(paperId, workspaceId, importedProjectFiles)
          : [];
      setProjectFiles(savedFiles);
      setMainFile(importedMainFile);
      setActiveFilePath(importedMainFile);
      setOpenFilePaths(
        savedFiles
          .filter((f) => f.kind === "tex")
          .slice(0, 4)
          .map((f) => f.path)
      );
      latestJsonRef.current = importedJson;
      setExternalUpdateVersion((v) => v + 1);

      const authorNames = members.map((m) => m.displayName || m.email || "Author");
      const generatedTex =
        data.rawLatex ||
        serializeDocumentToLatex(importedJson, {
          templateId: importedTpl,
          title: importedTitle,
          authors: authorNames.length > 0 ? authorNames : ["Research Team"],
          autoIndex: true,
          useChapters: importedChapters,
          customPreamble: importedPreamble,
        });

      setLatexCode(generatedTex);
      const isCustom = Boolean(data.rawLatex);
      setIsCustomLatex(isCustom);
      isCustomLatexRef.current = isCustom;

      await updatePaperContent(paperId, importedJson, generatedTex, {
        title: importedTitle,
        templateId: importedTpl,
        autoIndex: true,
        useChapters: importedChapters,
        customPreamble: importedPreamble,
        mainFile: importedMainFile,
        projectBundleId: importedBundleId,
      });

      if (user && Array.isArray(data.extractedAssets) && data.extractedAssets.length > 0) {
        await saveExtractedAssetsToDb(workspaceId, data.extractedAssets, user.uid);
      }

      await handleCompile({
        activeTpl: importedTpl,
        activeLatex: generatedTex,
        activeJson: importedJson,
        activeTitle: importedTitle,
        activeAutoIndex: true,
        activeUseChapters: importedChapters,
        forceUseLatex: isCustom,
        activeProjectFiles: savedFiles,
        activeMainFile: importedMainFile,
      });
    } catch (err: any) {
      alert("Template import error: " + err.message);
    } finally {
      setIsImportingTemplate(false);
      if (templateFileInputRef.current) {
        templateFileInputRef.current.value = "";
      }
    }
  };

  const handleCompile = async (opts?: {
    activeTpl?: string;
    activeLatex?: string;
    activeJson?: any;
    activeTitle?: string;
    activeAutoIndex?: boolean;
    activeUseChapters?: boolean;
    forceUseLatex?: boolean;
    activeProjectFiles?: ProjectFile[];
    activeMainFile?: string;
  }) => {
    const activeTpl = opts?.activeTpl ?? templateId;
    const currentJson = opts?.activeJson ?? (latestJsonRef.current || contentJson);
    const activeTitle = opts?.activeTitle ?? title;
    const activeAutoIndex = opts?.activeAutoIndex ?? autoIndex;
    const activeUseChapters = opts?.activeUseChapters ?? useChapters;
    const effectiveProjectFiles = opts?.activeProjectFiles ?? projectFiles;
    const effectiveMainFile = opts?.activeMainFile ?? mainFile;
    const shouldUseCustom =
      opts?.forceUseLatex !== undefined
        ? opts.forceUseLatex
        : opts?.activeLatex !== undefined
        ? true
        : isCustomLatexRef.current || isCustomLatex;

    setIsCompiling(true);
    setCompileLogs(undefined);
    setCompileErrors([]);
    try {
      const authorNames = members.map((m) => m.displayName || m.email || "Author");

      let targetTex: string;
      let filesToCompile = effectiveProjectFiles;
      if (shouldUseCustom || opts?.activeLatex) {
        targetTex = opts?.activeLatex || latexCode;
      } else {
        targetTex = serializeDocumentToLatex(currentJson, {
          templateId: activeTpl,
          title: activeTitle,
          authors: authorNames.length > 0 ? authorNames : ["Research Team"],
          autoIndex: activeAutoIndex,
          useChapters: activeUseChapters,
          customPreamble,
        });
        setLatexCode(targetTex);

        if (filesToCompile.length > 0) {
          filesToCompile = filesToCompile.map((f) =>
            f.path === effectiveMainFile && f.kind === "tex"
              ? { ...f, content: targetTex }
              : f
          );
        }
      }

      const res = await authFetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperId,
          workspaceId,
          title: activeTitle,
          contentJson: currentJson,
          latexCode: targetTex,
          templateId: activeTpl,
          autoIndex: activeAutoIndex,
          useChapters: activeUseChapters,
          authors: authorNames.length > 0 ? authorNames : ["Research Team"],
          projectFiles:
            filesToCompile.length > 0 ? filesToCompile : undefined,
          mainFile: effectiveMainFile,
        }),
      });

      const data = await res.json();
      if (data.stats) setCompileStats(data.stats);
      if (Array.isArray(data.candidates) && data.candidates.length > 0) {
        setMainCandidates(data.candidates);
      }
      if (!res.ok) {
        if (data.logs) setCompileLogs(data.logs);
        if (Array.isArray(data.errors)) setCompileErrors(data.errors);
        else if (data.error) setCompileErrors([data.error]);
        setIsPdfOutdated(true);
        throw new Error(data.error || "Compilation failed");
      }

      setIsPdfOutdated(false);
      setCompileErrors([]);
      const rawUrl: string | undefined = data.pdfUrl || data.previewUrl;
      const refreshedUrl = rawUrl
        ? `${rawUrl}${rawUrl.includes("?") ? "&" : "?"}t=${Date.now()}`
        : null;
      setPdfUrl(refreshedUrl);
      if (data.latexCode && !shouldUseCustom) setLatexCode(data.latexCode);
      if (data.logs) setCompileLogs(data.logs);

      if (rawUrl) {
        await updatePaperPdf(paperId, rawUrl);
      }
    } catch (err: any) {
      console.warn("Compilation notice:", err.message);
      setCompileLogs((prev) => prev || err.message);
    } finally {
      setIsCompiling(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#f8fafc] text-slate-900">
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-[#f8fafc] font-sans selection:bg-indigo-600/30">
      {/* TOP STUDIO BAR */}
      <header className="h-12 border-b border-slate-200 bg-white px-4 flex items-center justify-between shrink-0 select-none z-30 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/workspace/${workspaceId}/papers`}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0"
            title="Back to Papers"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="h-4 w-[1px] bg-slate-200 shrink-0" />

          {/* Paper Title */}
          <input
            type="text"
            value={title}
            disabled={isReadOnly}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Untitled Research Paper"
            className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 disabled:hover:border-transparent text-sm font-semibold text-slate-900 px-1 py-0.5 outline-none transition w-44 sm:w-72 truncate"
          />

          {/* Compact Save Status / View-Only Badge */}
          <div className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-medium shrink-0">
            {isReadOnly ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                <span>View Only</span>
              </span>
            ) : (
              <>
                {saveStatus === "saving" && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80">
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    <span>Saving...</span>
                  </span>
                )}
                {saveStatus === "saved" && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#138a07]" />
                    <span>Saved</span>
                  </span>
                )}
                {saveStatus === "unsaved" && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                    <span>Unsaved</span>
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Section: Import + Format Popover */}
        {!isReadOnly && (
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={templateFileInputRef}
            type="file"
            accept=".zip,.tex"
            onChange={handleImportTemplateFile}
            className="hidden"
          />
          <button
            onClick={() => templateFileInputRef.current?.click()}
            disabled={isImportingTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
            title="Upload a .zip or .tex template"
          >
            {isImportingTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
            ) : (
              <Upload className="h-3.5 w-3.5 text-indigo-600" />
            )}
            <span>Import .zip / .tex</span>
          </button>

          {/* Clean Format & Template Popover */}
          <div className="relative">
            <button
              onClick={() => setIsFormatMenuOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 shadow-xs transition cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
              <span className="max-w-[140px] truncate">
                {PAPER_TEMPLATES.find((t) => t.id === templateId)?.name.split("(")[0].trim() || "Format"}
              </span>
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </button>

            {isFormatMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsFormatMenuOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white border border-slate-200 shadow-xl p-3.5 z-50 space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                      Publication Format
                    </label>
                    <select
                      value={templateId}
                      onChange={(e) => {
                        handleTemplateChange(e.target.value);
                        setIsFormatMenuOpen(false);
                      }}
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-800 text-xs rounded-lg px-2.5 py-2 outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      {PAPER_TEMPLATES.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <button
                      onClick={handleToggleUseChapters}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-700">
                        <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                        Numbering Style
                      </span>
                      <span className="text-[11px] font-mono text-indigo-600 font-semibold">
                        {useChapters ? "Chapters (1.1)" : "Sections (1.1)"}
                      </span>
                    </button>

                    <button
                      onClick={handleToggleAutoIndex}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-700">
                        <ListChecks className="h-3.5 w-3.5 text-emerald-600" />
                        Auto-Index (TOC / LOF)
                      </span>
                      <span
                        className={`text-[11px] font-mono font-semibold ${
                          autoIndex ? "text-emerald-600" : "text-slate-400"
                        }`}
                      >
                        {autoIndex ? "ON" : "OFF"}
                      </span>
                    </button>

                    {(mainCandidates.length > 1 ||
                      projectFiles.filter((f) => f.kind === "tex").length > 1) && (
                      <div className="pt-2 border-t border-slate-100">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                          Main document
                        </label>
                        <select
                          value={mainFile}
                          onChange={async (e) => {
                            const nextMain = e.target.value;
                            setMainFile(nextMain);
                            setMainCandidates([]);
                            setIsFormatMenuOpen(false);
                            try {
                              await updatePaperContent(
                                paperId,
                                latestJsonRef.current || contentJson,
                                latexCode,
                                { mainFile: nextMain }
                              );
                            } catch (err) {
                              console.error("Failed to save mainFile:", err);
                            }
                            handleCompile({ activeMainFile: nextMain });
                          }}
                          className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-800 text-xs font-mono rounded-lg px-2.5 py-2 outline-none focus:border-indigo-500 cursor-pointer"
                        >
                          {Array.from(
                            new Set([
                              ...mainCandidates,
                              ...projectFiles
                                .filter((f) => f.kind === "tex")
                                .map((f) => f.path),
                            ])
                          ).map((candidate) => (
                            <option key={candidate} value={candidate}>
                              {candidate}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        )}
      </header>

      {/* SPLIT-PANE VIEWPORT */}
      <div
        ref={splitContainerRef}
        className={`flex-1 flex flex-col lg:flex-row overflow-hidden ${isResizingSplit ? "select-none" : ""}`}
      >
        {isResizingSplit && (
          <div className="fixed inset-0 z-50 cursor-col-resize" />
        )}

        {/* LEFT: RICH TEXT DOCUMENT CANVAS + CHAPTER OUTLINE */}
        <div
          style={{ ["--split-w" as string]: `${splitPercent}%` }}
          className="h-1/2 lg:h-full w-full lg:w-[var(--split-w)] lg:shrink-0 min-w-0 overflow-hidden"
        >
          <PaperEditor
            initialContent={
              projectFiles.length > 0 &&
              activeFilePath !== mainFile &&
              projectFiles.find((f) => f.path === activeFilePath)?.contentJson
                ? projectFiles.find((f) => f.path === activeFilePath)?.contentJson
                : contentJson
            }
            onChange={(newJson) => {
              const activeSub =
                projectFiles.length > 0 && activeFilePath !== mainFile
                  ? projectFiles.find((f) => f.path === activeFilePath)
                  : null;
              if (activeSub && activeSub.kind === "tex") {
                const subLatex = serializeBodyOnlyToLatex(newJson, { useChapters });
                const updatedFile: ProjectFile = {
                  ...activeSub,
                  content: subLatex,
                  contentJson: newJson,
                };
                setProjectFiles((prev) =>
                  prev.map((f) => (f.path === activeFilePath ? updatedFile : f))
                );
                savePaperFile(paperId, workspaceId, updatedFile).catch(console.error);
              } else {
                handleEditorChange(newJson);
              }
            }}
            readOnly={myRole === "VIEWER"}
            onInsertAsset={() => setIsAssetModalOpen(true)}
            useChapters={useChapters}
            paperTitle={title}
            externalUpdateVersion={externalUpdateVersion}
            latexCode={
              projectFiles.find((f) => f.path === activeFilePath)?.content ??
              latexCode
            }
            onLatexChange={(newCode) => {
              if (projectFiles.length > 0 && activeFilePath) {
                const targetFile = projectFiles.find((f) => f.path === activeFilePath);
                if (targetFile) {
                  const updatedFile: ProjectFile = { ...targetFile, content: newCode };
                  setProjectFiles((prev) =>
                    prev.map((f) => (f.path === activeFilePath ? updatedFile : f))
                  );
                  savePaperFile(paperId, workspaceId, updatedFile).catch(console.error);
                }
                if (activeFilePath === mainFile) {
                  handleLatexChange(newCode);
                }
              } else {
                handleLatexChange(newCode);
              }
            }}
            projectFiles={projectFiles}
            activeFilePath={activeFilePath}
            openFilePaths={openFilePaths}
            onSelectProjectFile={(pf) => {
              setActiveFilePath(pf.path);
              setOpenFilePaths((prev) =>
                prev.includes(pf.path) ? prev : [...prev, pf.path]
              );
              setExternalUpdateVersion((v) => v + 1);
            }}
            onCloseTab={(fp) => {
              setOpenFilePaths((prev) => {
                const next = prev.filter((p) => p !== fp);
                if (activeFilePath === fp && next.length > 0) {
                  setActiveFilePath(next[0]);
                  setExternalUpdateVersion((v) => v + 1);
                }
                return next;
              });
            }}
            onAddBibEntry={async (rawBibEntry) => {
              const existingBib = projectFiles.find(
                (f) => f.kind === "bib" && f.path.toLowerCase().endsWith(".bib")
              );
              const targetPath = existingBib?.path || "references.bib";
              const nextContent = existingBib?.content
                ? `${existingBib.content.trim()}\n\n${rawBibEntry.trim()}\n`
                : `${rawBibEntry.trim()}\n`;
              const updatedBib: ProjectFile = {
                ...(existingBib || {
                  path: targetPath,
                  kind: "bib",
                  editable: true,
                }),
                content: nextContent,
              };
              const saved = await savePaperFile(paperId, workspaceId, updatedBib);
              setProjectFiles((prev) => {
                const exists = prev.some((f) => f.path === targetPath);
                return exists
                  ? prev.map((f) => (f.path === targetPath ? saved : f))
                  : [...prev, saved];
              });
            }}
          />
        </div>

        {/* OVERLEAF-STYLE FLUSH RESIZABLE PARTITION */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize editor and PDF preview"
          onPointerDown={(e) => {
            e.preventDefault();
            setIsResizingSplit(true);
          }}
          onDoubleClick={() => setSplitPercent(50)}
          title="Drag to resize panes (double-click to reset 50/50)"
          className="hidden lg:flex w-1.5 -mx-[2px] z-30 cursor-col-resize items-center justify-center group shrink-0 select-none"
        >
          <div
            className={`h-full transition-all ${
              isResizingSplit
                ? "w-[3px] bg-[#138a07]"
                : "w-[1px] bg-slate-200 group-hover:w-[3px] group-hover:bg-[#138a07]"
            }`}
          />
        </div>

        {/* RIGHT: LIVE PDF PREVIEW & REAL-TIME BTS LATEX EXPLORER */}
        <div className="h-1/2 lg:h-full flex-1 min-w-0 overflow-hidden border-t lg:border-t-0 border-slate-200">
          <PdfPreviewPane
            pdfUrl={pdfUrl}
            latexCode={latexCode}
            isCompiling={isCompiling}
            onCompile={() => handleCompile()}
            paperTitle={title}
            paperId={paperId}
            compileLogs={compileLogs}
            compileErrors={compileErrors}
            compileStats={compileStats}
            isPdfOutdated={isPdfOutdated}
            readOnly={isReadOnly}
            onLatexChange={handleLatexChange}
            onResetLatex={handleResetLatex}
            isCustomLatex={isCustomLatex}
          />
        </div>
      </div>

      {/* ASSET INSERTION MODAL */}
      <AssetPickerModal
        workspaceId={workspaceId}
        isOpen={isAssetModalOpen}
        onClose={() => setIsAssetModalOpen(false)}
        onSelectAsset={(url, name) => {
          const cleanDefaultCaption = name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
          const userCaption =
            window.prompt("Enter Figure Caption (indexed in List of Figures):", cleanDefaultCaption) ||
            cleanDefaultCaption;

          const current = latestJsonRef.current || contentJson;
          const updatedContent = [
            ...(current?.content || []),
            {
              type: "image",
              attrs: { src: url, alt: userCaption, title: userCaption },
            },
          ];
          const updatedDoc = { ...current, content: updatedContent };
          setContentJson(updatedDoc);
          latestJsonRef.current = updatedDoc;
          setExternalUpdateVersion((v) => v + 1);
          handleEditorChange(updatedDoc);
        }}
      />
    </div>
  );
}
