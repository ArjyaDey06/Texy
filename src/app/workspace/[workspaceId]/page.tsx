"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkspace, getWorkspaceMembers } from "@/lib/workspace";
import { getWorkspacePapers, createPaper, PAPER_TEMPLATES } from "@/lib/papers";
import { getAllWorkspaceFiles } from "@/lib/assets";
import { Workspace, Paper, AssetFile, WorkspaceMember } from "@/types";
import { formatDate } from "@/lib/utils";
import {
  FileText,
  FolderOpen,
  Users,
  Plus,
  ArrowRight,
  Clock,
  Sparkles,
  Layers,
  ChevronRight,
  Loader2,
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
  const [selectedTemplate, setSelectedTemplate] = useState("standard-preprint");
  const [isCreatingPaper, setIsCreatingPaper] = useState(false);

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

  if (loading) {
    return (
      <AppShell>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="p-8 max-w-6xl mx-auto w-full space-y-8">
        {/* HERO / WORKSPACE HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-800">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {workspace?.name}
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              {workspace?.description || "Collaborative research workspace and paper studio."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsNewPaperModalOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 transition"
            >
              <Plus className="h-4 w-4" />
              New Research Paper
            </button>
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href={`/workspace/${workspaceId}/papers`}
            className="p-5 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-zinc-400">Research Papers</span>
              <FileText className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-bold text-white">{papers.length}</div>
            <p className="text-[11px] text-zinc-500 mt-1">Active drafts & publications</p>
          </Link>

          <Link
            href={`/workspace/${workspaceId}/assets`}
            className="p-5 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-zinc-400">Shared Assets</span>
              <FolderOpen className="h-4 w-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-white">{assets.length}</div>
            <p className="text-[11px] text-zinc-500 mt-1">Figures, datasets & documents</p>
          </Link>

          <Link
            href={`/workspace/${workspaceId}/members`}
            className="p-5 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 transition group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-zinc-400">Collaborators</span>
              <Users className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-white">{members.length}</div>
            <p className="text-[11px] text-zinc-500 mt-1">Authors, editors & reviewers</p>
          </Link>
        </div>

        {/* RECENT PAPERS SECTION */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider">
              Recent Papers
            </h2>
            <Link
              href={`/workspace/${workspaceId}/papers`}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
            >
              View all
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {papers.length === 0 ? (
            <div className="p-8 rounded-xl border border-zinc-800/80 bg-zinc-900/30 text-center">
              <FileText className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
              <p className="text-sm font-medium text-zinc-300">No papers written yet</p>
              <p className="text-xs text-zinc-500 mt-1 mb-4">
                Start by creating your team's first research paper.
              </p>
              <button
                onClick={() => setIsNewPaperModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
              >
                Create Paper
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {papers.slice(0, 4).map((p) => (
                <Link
                  key={p.id}
                  href={`/workspace/${workspaceId}/paper/${p.id}`}
                  className="p-5 rounded-xl bg-zinc-900/40 border border-zinc-800 hover:border-indigo-500/50 transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                        {p.templateId || "standard-preprint"}
                      </span>
                      <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(p.updatedAt)}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white group-hover:text-indigo-400 transition line-clamp-1">
                      {p.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-zinc-800/60 text-xs text-zinc-400">
                    <span className="text-[11px] text-zinc-500">
                      {p.pdfUrl ? "PDF compiled" : "Draft"}
                    </span>
                    <span className="text-indigo-400 group-hover:translate-x-1 transition flex items-center gap-1 text-[11px]">
                      Open Studio
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* CREATE PAPER MODAL */}
        {isNewPaperModalOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-lg w-full p-6 shadow-2xl">
              <h3 className="text-base font-semibold text-white mb-1">
                Create New Research Paper
              </h3>
              <p className="text-xs text-zinc-400 mb-5">
                Choose a title and research template. The system automatically handles formatting and LaTeX compilation.
              </p>

              <form onSubmit={handleCreatePaper} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Paper Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Deep Neural Representation of Single-Cell Biomarkers"
                    value={newPaperTitle}
                    onChange={(e) => setNewPaperTitle(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-2">
                    Template Format
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PAPER_TEMPLATES.map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => setSelectedTemplate(tpl.id)}
                        className={`p-3 rounded-lg border cursor-pointer transition ${
                          selectedTemplate === tpl.id
                            ? "bg-indigo-600/15 border-indigo-500 text-white"
                            : "bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                        }`}
                      >
                        <p className="text-xs font-semibold text-zinc-200">{tpl.name}</p>
                        <p className="text-[10px] text-zinc-500 mt-1 line-clamp-2">
                          {tpl.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewPaperModalOpen(false)}
                    className="px-3.5 py-1.5 text-xs text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingPaper || !newPaperTitle.trim()}
                    className="px-4 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-md shadow-indigo-600/30 transition disabled:opacity-50"
                  >
                    {isCreatingPaper ? "Creating..." : "Create & Open Studio"}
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
