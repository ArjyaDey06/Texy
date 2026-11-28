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
  const [compileStats, setCompileStats] = useState<{ errors: number; warnings: number } | undefined>(undefined);
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>([]);
  const [mainFile, setMainFile] = useState<string>("main.tex");
  const [activeFilePath, setActiveFilePath] = useState<string>("main.tex");
  const [openFilePaths, setOpenFilePaths] = useState<string[]>([]);
  const [myRole, setMyRole] = useState<WorkspaceRole>("EDITOR");
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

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

      const hasStoredLatex = Boolean(p.latexCode && p.latexCode.trim().length > 0);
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

      // Automatically compile on initial studio load so the preview is always fresh & visible immediately
      setTimeout(() => {
        handleCompile({
          activeTpl: tpl,
          activeLatex: effectiveTex,
          activeJson: p.contentJson,
          activeTitle: p.title,
          activeAutoIndex: defaultAutoIndex,
          activeUseChapters: defaultChapters,
          forceUseLatex: hasStoredLatex,
        });
      }, 80);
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

  const handleEditorChange = (newJson: any) => {
    setContentJson(newJson);
    latestJsonRef.current = newJson;

    // Immediately generate .tex behind the scenes (BTS) on every single keystroke if NOT using custom/imported LaTeX!
    const authorNames = members.map((m) => m.displayName || m.email || "Author");
    let currentTex = latexCode;
    if (!isCustomLatexRef.current && !isCustomLatex) {
      currentTex = serializeDocumentToLatex(newJson, {
        templateId,
        title,
        authors: authorNames.length > 0 ? authorNames : ["Research Team"],
        autoIndex,
        useChapters,
        customPreamble,
      });
      setLatexCode(currentTex);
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
  }) => {
    const activeTpl = opts?.activeTpl ?? templateId;
    const currentJson = opts?.activeJson ?? (latestJsonRef.current || contentJson);
    const activeTitle = opts?.activeTitle ?? title;
    const activeAutoIndex = opts?.activeAutoIndex ?? autoIndex;
    const activeUseChapters = opts?.activeUseChapters ?? useChapters;
    const shouldUseCustom =
      opts?.forceUseLatex !== undefined
        ? opts.forceUseLatex
        : opts?.activeLatex !== undefined
        ? true
        : isCustomLatexRef.current || isCustomLatex;

    setIsCompiling(true);
    setCompileLogs(undefined);
    try {
      const authorNames = members.map((m) => m.displayName || m.email || "Author");

      let targetTex: string;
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
          projectFiles: projectFiles.length > 0 ? projectFiles : undefined,
          mainFile,
        }),
      });

      const data = await res.json();
      if (data.stats) setCompileStats(data.stats);
      if (!res.ok) {
        if (data.logs) setCompileLogs(data.logs);
        throw new Error(data.error || "Compilation failed");
      }

      const rawUrl = data.pdfUrl || data.previewUrl;
      const refreshedUrl = rawUrl ? `${rawUrl.split("?")[0]}?t=${Date.now()}` : null;
      setPdfUrl(refreshedUrl);
      if (data.latexCode && !shouldUseCustom) setLatexCode(data.latexCode);
      if (data.logs) setCompileLogs(data.logs);

      if (rawUrl) {
        await updatePaperPdf(paperId, rawUrl.split("?")[0]);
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
      <div className="h-screen w-full flex items-center justify-center bg-[#09090b] text-white">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-[#09090b] font-sans selection:bg-indigo-600/30">
      {/* TOP STUDIO BAR */}
      <header className="h-12 border-b border-[#1f1f23] bg-[#0c0c0e] px-3 sm:px-4 flex items-center justify-between shrink-0 select-none z-30 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/workspace/${workspaceId}/papers`}
            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-[#18181b] transition cursor-pointer shrink-0"
            title="Back to Papers"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="h-3.5 w-[1px] bg-[#242428] shrink-0" />

          {/* Breadcrumb & Paper Title */}
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs text-zinc-500 hidden xl:inline-flex items-center gap-1 font-mono shrink-0">
              Papers <ChevronRight className="h-3 w-3" />
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Untitled Research Paper"
              className="bg-transparent border-b border-transparent hover:border-[#27272a] focus:border-zinc-500 text-xs font-semibold text-white px-1 py-0.5 outline-none transition w-40 sm:w-64 truncate"
            />
          </div>

          {/* Live BTS Sync & Auto-save Status Badge */}
          <div className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#141416] border border-[#242428] text-[10px] font-mono shrink-0">
            {saveStatus === "saving" && (
              <>
                <RefreshCw className="h-2.5 w-2.5 animate-spin text-amber-400" />
                <span className="text-amber-400">Syncing BTS TeX...</span>
              </>
            )}
            {saveStatus === "saved" && (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-zinc-400">Live BTS TeX Synced</span>
              </>
            )}
            {saveStatus === "unsaved" && (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
                <span className="text-indigo-300">BTS TeX Updated</span>
              </>
            )}
          </div>
        </div>

        {/* Right Section: Format Controls + Upload .zip/.tex + Template Selector */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Chapter Mode Toggle */}
          <button
            onClick={handleToggleUseChapters}
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono border transition cursor-pointer ${
              useChapters
                ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
                : "bg-[#141416] text-zinc-400 border-[#242428] hover:text-white"
            }`}
            title="Toggle between Chapter numbering (Chapter 1, 1.1) and Article Section numbering (1, 1.1)"
          >
            <BookOpen className="h-3 w-3" />
            <span>{useChapters ? "Chapters (Ch 1, 1.1)" : "Sections (1, 1.1)"}</span>
          </button>

          {/* Auto-Index (TOC, LOF, LOT) Toggle */}
          <button
            onClick={handleToggleAutoIndex}
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono border transition cursor-pointer ${
              autoIndex
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-[#141416] text-zinc-400 border-[#242428] hover:text-white"
            }`}
            title="Automatically generate Table of Contents, List of Figures, List of Tables, and Page Numbers"
          >
            <ListChecks className="h-3 w-3" />
            <span>Auto-Index {autoIndex ? "ON" : "OFF"}</span>
          </button>

          {/* Upload Custom .zip / .tex Template */}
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-indigo-300 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 transition cursor-pointer"
            title="Upload any Overleaf / College .zip or .tex template to edit in normal typing mode"
          >
            {isImportingTemplate ? (
              <Loader2 className="h-3 w-3 animate-spin text-indigo-400" />
            ) : (
              <Upload className="h-3 w-3 text-indigo-400" />
            )}
            <span>Import .zip / .tex</span>
          </button>

          {/* Template Selector */}
          <div className="relative">
            <select
              value={templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="bg-[#141416] border border-[#242428] hover:border-[#2f2f35] text-zinc-200 text-xs font-mono rounded-md px-2.5 py-1 outline-none focus:border-zinc-500 cursor-pointer transition max-w-[190px] sm:max-w-[230px] truncate"
            >
              {PAPER_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id} className="bg-[#141416] text-white">
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* SPLIT-PANE VIEWPORT */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
        {/* LEFT: RICH TEXT DOCUMENT CANVAS + CHAPTER OUTLINE */}
        <div className="h-full overflow-hidden">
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
          />
        </div>

        {/* RIGHT: LIVE PDF PREVIEW & REAL-TIME BTS LATEX EXPLORER */}
        <div className="h-full overflow-hidden border-t lg:border-t-0 border-[#1f1f23]">
          <PdfPreviewPane
            pdfUrl={pdfUrl}
            latexCode={latexCode}
            isCompiling={isCompiling}
            onCompile={() => handleCompile()}
            paperTitle={title}
            paperId={paperId}
            compileLogs={compileLogs}
            compileStats={compileStats}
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
