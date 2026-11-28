"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkspacePapers, createPaper, updatePaperContent, deletePaper, PAPER_TEMPLATES } from "@/lib/papers";
import { getWorkspaceMembers } from "@/lib/workspace";
import { saveExtractedAssetsToDb } from "@/lib/assets";
import { replaceAllPaperFiles } from "@/lib/projectFiles";
import { authFetch } from "@/lib/authFetch";
import { Paper, WorkspaceMember } from "@/types";
import { formatDate } from "@/lib/utils";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";
import {
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  Clock,
  Search,
  Loader2,
  Upload,
} from "lucide-react";

export default function WorkspacePapersPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params?.workspaceId as string;
  const { user } = useAuth();

  const [papers, setPapers] = useState<Paper[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // Modal
  const [isNewPaperModalOpen, setIsNewPaperModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [templateId, setTemplateId] = useState("thesis-report");
  const [isCreating, setIsCreating] = useState(false);
  const [isImportingZip, setIsImportingZip] = useState(false);
  const zipInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (workspaceId) {
      loadPapers();
    }
  }, [workspaceId]);

  const loadPapers = async () => {
    setLoading(true);
    try {
      const [list, mems] = await Promise.all([
        getWorkspacePapers(workspaceId),
        getWorkspaceMembers(workspaceId),
      ]);
      setPapers(list);
      setMembers(mems);
      if (user) {
        const me = mems.find((m) => m.uid === user.uid);
        setUserRole(me ? me.role : null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle.trim()) return;

    setIsCreating(true);
    try {
      const p = await createPaper(workspaceId, newTitle, templateId, user.uid);
      setIsNewPaperModalOpen(false);
      setNewTitle("");
      router.push(`/workspace/${workspaceId}/paper/${p.id}`);
    } catch (err: any) {
      alert("Failed to create paper: " + err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleUploadZipOrTexToCreatePaper = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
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

      // Create the paper in Firestore and populate with the extracted template content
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

  const handleDeletePaper = async (paperId: string, title: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      await deletePaper(paperId);
      await loadPapers();
    } catch (err: any) {
      alert("Failed to delete paper: " + err.message);
    }
  };

  const filteredPapers = papers.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <AppShell>
      <div className="p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Research Papers</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Collaboratively write and compile research papers with automated LaTeX formatting.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,.tex"
              onChange={handleUploadZipOrTexToCreatePaper}
              className="hidden"
            />
            <button
              onClick={() => zipInputRef.current?.click()}
              disabled={isImportingZip}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer"
              title="Upload a .zip folder (like your college Black Book format) or .tex file to start a paper"
            >
              {isImportingZip ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#138a07]" />
              ) : (
                <Upload className="h-4 w-4 text-[#138a07]" />
              )}
              <span>{isImportingZip ? "Importing..." : "Upload .zip / .tex"}</span>
            </button>

            <button
              onClick={() => setIsNewPaperModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#138a07] hover:bg-[#0f7305] text-white text-xs font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Paper</span>
            </button>
          </div>
        </div>

        {/* SEARCH BAR */}
        <div className="relative max-w-md">
          <Search className="h-4 w-4 absolute left-3.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search papers by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-lg pl-10 pr-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-[#138a07] focus:ring-2 focus:ring-[#138a07]/15 transition"
          />
        </div>

        {/* PAPERS LIST */}
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#138a07]" />
          </div>
        ) : filteredPapers.length === 0 ? (
          <div className="p-14 text-center bg-white border border-dashed border-slate-300 rounded-2xl">
            <FileText className="h-10 w-10 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No papers found</p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {searchQuery ? "Try a different search term" : "Create your first paper to begin"}
            </p>
            {!searchQuery && (
              <button
                onClick={() => setIsNewPaperModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#138a07] hover:bg-[#0f7305] text-white text-xs font-semibold transition cursor-pointer"
              >
                Create Paper
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPapers.map((paper) => (
              <div
                key={paper.id}
                onClick={() => router.push(`/workspace/${workspaceId}/paper/${paper.id}`)}
                className="group relative cursor-pointer p-5 rounded-xl bg-white border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-500/50 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 uppercase tracking-wider font-mono font-semibold">
                      {paper.templateId || "preprint"}
                    </span>

                    {(userRole === "OWNER" || userRole === "ADMIN") && (
                      <button
                        onClick={(e) => handleDeletePaper(paper.id, paper.title, e)}
                        title="Delete Paper"
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#138a07] transition-colors line-clamp-2">
                    {paper.title}
                  </h3>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1.5 text-[11px] font-mono">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {formatDate(paper.updatedAt)}
                  </span>
                  <span className="text-[11px] text-[#138a07] group-hover:translate-x-0.5 transition-transform flex items-center gap-1 font-semibold">
                    <span>Open</span>
                    <ExternalLink className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MODAL */}
        {isNewPaperModalOpen && (
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-2 pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">
                  New Research Paper
                </h3>
                <button
                  type="button"
                  onClick={() => zipInputRef.current?.click()}
                  disabled={isImportingZip}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold transition cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isImportingZip ? "Importing..." : "Import from .zip / .tex"}</span>
                </button>
              </div>
              <form onSubmit={handleCreatePaper} className="space-y-4 mt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Paper Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Robust Optimization under Non-convex Constraints"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#138a07] focus:ring-2 focus:ring-[#138a07]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Academic Template Format
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PAPER_TEMPLATES.map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => setTemplateId(tpl.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          templateId === tpl.id
                            ? "bg-emerald-50/80 border-[#138a07] text-slate-900 ring-2 ring-[#138a07]/15"
                            : "bg-slate-50/70 hover:bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900">{tpl.name}</p>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {tpl.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsNewPaperModalOpen(false)}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating || !newTitle.trim()}
                    className="px-4 py-2 text-xs rounded-lg bg-[#138a07] hover:bg-[#0f7305] text-white font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    {isCreating ? "Creating..." : "Create Paper"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
