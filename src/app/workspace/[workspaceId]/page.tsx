"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkspace, getWorkspaceMembers, deleteWorkspace } from "@/lib/workspace";
import { getWorkspacePapers, createPaper, updatePaperContent, PAPER_TEMPLATES } from "@/lib/papers";
import { getAllWorkspaceFiles, saveExtractedAssetsToDb } from "@/lib/assets";
import { replaceAllPaperFiles } from "@/lib/projectFiles";
import { authFetch } from "@/lib/authFetch";
import { Workspace, Paper, AssetFile, WorkspaceMember } from "@/types";
import { formatDate, formatBytes } from "@/lib/utils";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";
import {
  FileText,
  FolderOpen,
  Users,
  Plus,
  ArrowRight,
  Clock,
  ChevronRight,
  Loader2,
  ArrowLeft,
  Image as ImageIcon,
  UploadCloud,
  Upload,
  UserPlus,
  Trash2,
  AlertTriangle,
} from "lucide-react";

export default function WorkspaceOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params?.workspaceId as string;
  const { user } = useAuth();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [assets, setAssets] = useState<AssetFile[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);

  // New paper modal state
  const [isNewPaperModalOpen, setIsNewPaperModalOpen] = useState(false);
  const [newPaperTitle, setNewPaperTitle] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("thesis-report");
  const [isCreatingPaper, setIsCreatingPaper] = useState(false);
  const [isImportingZip, setIsImportingZip] = useState(false);
  const zipInputRef = React.useRef<HTMLInputElement | null>(null);

  // Delete workspace modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingWorkspace, setIsDeletingWorkspace] = useState(false);

  const handleDeleteWorkspace = async () => {
    if (!workspace) return;
    setIsDeletingWorkspace(true);
    try {
      await deleteWorkspace(workspace.id);
      router.push("/");
    } catch (err: any) {
      alert("Failed to delete workspace: " + err.message);
      setIsDeletingWorkspace(false);
    }
  };

  useEffect(() => {
    if (workspaceId) {
      loadOverviewData();
    }
  }, [workspaceId]);

  const loadOverviewData = async () => {
    setLoading(true);
    try {
      const [ws, paperList, assetList, memberList] = await Promise.all([
        getWorkspace(workspaceId),
        getWorkspacePapers(workspaceId),
        getAllWorkspaceFiles(workspaceId),
        getWorkspaceMembers(workspaceId),
      ]);
      setWorkspace(ws);
      setPapers(paperList);
      setAssets(assetList);
      setMembers(memberList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newPaperTitle.trim()) return;

    setIsCreatingPaper(true);
    try {
      const newP = await createPaper(
        workspaceId,
        newPaperTitle,
        selectedTemplate,
        user.uid
      );
      setIsNewPaperModalOpen(false);
      setNewPaperTitle("");
      router.push(`/workspace/${workspaceId}/paper/${newP.id}`);
    } catch (err: any) {
      alert("Failed to create paper: " + err.message);
    } finally {
      setIsCreatingPaper(false);
    }
  };

  const handleUploadZipOrTex = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsImportingZip(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("workspaceId", workspaceId);

      const res = await authFetch("/api/templates/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to import .zip/.tex");

      const importedTitle =
        data.title || file.name.replace(/\.(zip|tex)$/i, "") || "Imported Paper";
      const importedTpl = data.templateId || "university-blackbook";
      const importedChapters = Boolean(data.useChapters);
      const importedJson = data.contentJson;
      const importedPreamble = data.customPreamble;

      const created = await createPaper(
        workspaceId,
        importedTitle,
        importedTpl,
        user.uid
      );
      const generatedTex =
        data.rawLatex ||
        serializeDocumentToLatex(importedJson, {
          templateId: importedTpl,
          title: importedTitle,
          autoIndex: true,
          useChapters: importedChapters,
          customPreamble: importedPreamble,
        });

      await updatePaperContent(created.id, importedJson, generatedTex, {
        title: importedTitle,
        templateId: importedTpl,
        autoIndex: true,
        useChapters: importedChapters,
        customPreamble: importedPreamble,
        mainFile: data.mainFile || "main.tex",
        projectBundleId: data.projectBundleId,
      });

      if (Array.isArray(data.projectFiles) && data.projectFiles.length > 0) {
        await replaceAllPaperFiles(created.id, workspaceId, data.projectFiles);
      }

      if (Array.isArray(data.extractedAssets) && data.extractedAssets.length > 0) {
        await saveExtractedAssetsToDb(workspaceId, data.extractedAssets, user.uid);
      }

      setIsNewPaperModalOpen(false);
      router.push(`/workspace/${workspaceId}/paper/${created.id}`);
    } catch (err: any) {
      alert("Import error: " + err.message);
    } finally {
      setIsImportingZip(false);
      if (zipInputRef.current) zipInputRef.current.value = "";
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="p-8 max-w-6xl mx-auto w-full space-y-8">
        {/* WORKSPACE HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition font-mono mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Workspaces</span>
            </Link>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                Workspace Overview
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {workspace?.name}
            </h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              {workspace?.description || "Collaborative research workspace and publication studio."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,.tex"
              onChange={handleUploadZipOrTex}
              className="hidden"
            />
            <button
              onClick={() => zipInputRef.current?.click()}
              disabled={isImportingZip}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-700 text-xs font-semibold transition cursor-pointer"
              title="Upload a .zip folder (like your college Black Book format) or .tex file to create a paper"
            >
              {isImportingZip ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
              )}
              <span>{isImportingZip ? "Importing..." : "Upload .zip / .tex"}</span>
            </button>

            <Link
              href={`/workspace/${workspaceId}/assets`}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium transition cursor-pointer"
            >
              <UploadCloud className="h-3.5 w-3.5 text-amber-600" />
              <span>Upload Asset</span>
            </Link>

            <button
              onClick={() => setIsNewPaperModalOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Paper</span>
            </button>

            {workspace?.ownerId === user?.uid && (
              <button
                onClick={() => setIsDeleteModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-red-950/40 border border-slate-200 hover:border-red-900/50 text-slate-500 hover:text-red-600 text-xs font-medium transition cursor-pointer"
                title="Delete Workspace"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            )}
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href={`/workspace/${workspaceId}/papers`}
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-slate-500">Research Papers</span>
              <div className="h-7 w-7 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                <FileText className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 tracking-tight">{papers.length}</div>
              <p className="text-[10px] text-slate-400 mt-1 font-mono">Active drafts & publications</p>
            </div>
          </Link>

          <Link
            href={`/workspace/${workspaceId}/assets`}
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-slate-500">Shared Assets</span>
              <div className="h-7 w-7 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                <FolderOpen className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 tracking-tight">{assets.length}</div>
              <p className="text-[10px] text-slate-400 mt-1 font-mono">Figures, datasets & diagrams</p>
            </div>
          </Link>

          <Link
            href={`/workspace/${workspaceId}/members`}
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-medium text-slate-500">Research Team</span>
              <div className="h-7 w-7 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                <Users className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 tracking-tight">{members.length}</div>
              <p className="text-[10px] text-slate-400 mt-1 font-mono">Authors, editors & reviewers</p>
            </div>
          </Link>
        </div>

        {/* RECENT PAPERS */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
              Recent Papers
            </h2>
            <Link
              href={`/workspace/${workspaceId}/papers`}
              className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 font-medium transition"
            >
              <span>View all papers</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {papers.length === 0 ? (
            <div className="p-10 rounded-xl bg-white border border-slate-200 text-center border-dashed">
              <FileText className="h-8 w-8 text-zinc-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">No papers written yet</p>
              <p className="text-[11px] text-slate-400 mt-1 mb-4">
                Start by creating your team's first research paper.
              </p>
              <button
                onClick={() => setIsNewPaperModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                Create Paper
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {papers.slice(0, 4).map((p) => (
                <Link
                  key={p.id}
                  href={`/workspace/${workspaceId}/paper/${p.id}`}
                  className="p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-slate-100 text-slate-500 border border-slate-200 uppercase tracking-wider">
                        {p.templateId || "preprint"}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(p.updatedAt)}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-900 line-clamp-1">
                      {p.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-2.5 border-t border-slate-200 text-xs">
                    <span className="text-[10px] font-mono text-slate-400">
                      {p.pdfUrl ? "✓ PDF compiled" : "Draft in progress"}
                    </span>
                    <span className="text-slate-700 hover:text-slate-900 flex items-center gap-1 text-[11px] font-medium">
                      <span>Open Studio</span>
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* SHARED ASSETS (PNGS, FIGURES & SVGS) */}
        <div className="space-y-3 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
                Shared Assets & Figures
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                {assets.length} {assets.length === 1 ? "file" : "files"}
              </span>
            </div>
            <Link
              href={`/workspace/${workspaceId}/assets`}
              className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 font-medium transition"
            >
              <span>Asset Library</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {assets.length === 0 ? (
            <div className="p-8 rounded-xl bg-white border border-slate-200 border-dashed text-center">
              <ImageIcon className="h-7 w-7 text-zinc-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">No figures or PNG assets uploaded</p>
              <p className="text-[11px] text-slate-400 mt-0.5 mb-3">
                Upload architecture diagrams, plots, or institutional logos to insert into your papers.
              </p>
              <Link
                href={`/workspace/${workspaceId}/assets`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#202026] text-slate-800 border border-slate-200 text-xs font-medium transition"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload to Library</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {assets.slice(0, 4).map((asset) => {
                const isImage =
                  asset.mimeType?.startsWith("image/") ||
                  asset.name.match(/\.(png|jpe?g|svg|webp|gif)$/i);
                return (
                  <Link
                    key={asset.id}
                    href={`/workspace/${workspaceId}/assets`}
                    className="group p-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition flex flex-col justify-between"
                  >
                    <div className="aspect-video w-full rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden mb-2.5 relative">
                      {isImage ? (
                        <img
                          src={asset.url}
                          alt={asset.name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <FolderOpen className="h-6 w-6 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-900 truncate group-hover:text-amber-700 transition" title={asset.name}>
                        {asset.name}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono mt-1">
                        <span>{formatBytes(asset.size)}</span>
                        <span>{formatDate(asset.createdAt).split(",")[0]}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}

              <Link
                href={`/workspace/${workspaceId}/assets`}
                className="p-3 rounded-xl border border-dashed border-slate-200 hover:border-zinc-500 bg-slate-50 hover:bg-[#121215] transition flex flex-col items-center justify-center text-center cursor-pointer min-h-[120px]"
              >
                <Plus className="h-4 w-4 text-slate-400 mb-1" />
                <span className="text-xs font-medium text-slate-700">Add Figures</span>
                <span className="text-[10px] text-slate-400">PNG, SVG, JPG</span>
              </Link>
            </div>
          )}
        </div>

        {/* RESEARCH TEAM MEMBERS */}
        <div className="space-y-3 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
                Research Team Members
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                {members.length} {members.length === 1 ? "member" : "members"}
              </span>
            </div>
            <Link
              href={`/workspace/${workspaceId}/members`}
              className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 font-medium transition"
            >
              <span>Manage Team</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {members.slice(0, 5).map((member) => (
              <div
                key={member.uid}
                className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 truncate">
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={member.displayName || "Member"}
                      className="h-8 w-8 rounded-full object-cover ring-1 ring-[#27272a]"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-[#1f1f25] text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {(member.displayName?.[0] || member.email?.[0] || "U").toUpperCase()}
                    </div>
                  )}
                  <div className="truncate">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {member.displayName || "Researcher"}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono truncate">
                      {member.email || "No email"}
                    </p>
                  </div>
                </div>

                <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 uppercase tracking-wider shrink-0">
                  {member.role}
                </span>
              </div>
            ))}

            <Link
              href={`/workspace/${workspaceId}/members`}
              className="p-3.5 rounded-xl border border-dashed border-slate-200 hover:border-zinc-500 bg-slate-50 hover:bg-[#121215] transition flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <UserPlus className="h-3.5 w-3.5 text-slate-400" />
              <span>Invite Collaborator</span>
            </Link>
          </div>
        </div>

        {/* CREATE PAPER MODAL */}
        {isNewPaperModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-slate-900">
                  New Research Paper
                </h3>
                <button
                  type="button"
                  onClick={() => zipInputRef.current?.click()}
                  disabled={isImportingZip}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-700 text-xs font-semibold transition cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isImportingZip ? "Importing..." : "Upload .zip / .tex Template"}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Choose a title and research template. Texy deterministically structures the document into valid LaTeX.
              </p>

              <form onSubmit={handleCreatePaper} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Paper Title <span className="text-indigo-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Deep Neural Representation of Single-Cell Biomarkers"
                    value={newPaperTitle}
                    onChange={(e) => setNewPaperTitle(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Academic Template Format
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PAPER_TEMPLATES.map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => setSelectedTemplate(tpl.id)}
                        className={`p-3 rounded-lg border cursor-pointer transition ${
                          selectedTemplate === tpl.id
                            ? "bg-slate-100 border-white text-slate-900 shadow-sm"
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300"
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-800">{tpl.name}</p>
                        <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">
                          {tpl.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsNewPaperModalOpen(false)}
                    className="px-3.5 py-1.5 text-xs rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingPaper || !newPaperTitle.trim()}
                    className="px-4 py-2 text-xs rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    {isCreatingPaper ? "Creating..." : "Create & Launch Studio"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE WORKSPACE CONFIRMATION MODAL */}
        {isDeleteModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-red-950/60 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-red-950/60 border border-red-900/60 text-red-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Delete Workspace?</h3>
                  <p className="text-xs text-slate-500">Permanently removes this lab and all papers from DB.</p>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed bg-slate-100 p-3 rounded-lg border border-slate-200">
                Are you sure you want to delete <strong className="text-slate-900 font-semibold">"{workspace?.name}"</strong>? All research paper drafts, shared figure assets, and member access will be permanently wiped from the database.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeletingWorkspace}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingWorkspace}
                  onClick={handleDeleteWorkspace}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {isDeletingWorkspace ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Deleting from DB...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Permanently</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
