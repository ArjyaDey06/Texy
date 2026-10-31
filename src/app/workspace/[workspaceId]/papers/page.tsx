"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { getWorkspacePapers, createPaper, deletePaper, PAPER_TEMPLATES } from "@/lib/papers";
import { getWorkspaceMembers } from "@/lib/workspace";
import { Paper, WorkspaceMember } from "@/types";
import { formatDate } from "@/lib/utils";
import {
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  Clock,
  Search,
  Loader2,
  Layers,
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
  const [templateId, setTemplateId] = useState("standard-preprint");
  const [isCreating, setIsCreating] = useState(false);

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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Research Papers</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Collaboratively write and compile research papers with automated LaTeX formatting.
            </p>
          </div>

          <button
            onClick={() => setIsNewPaperModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 transition self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            New Paper
          </button>
        </div>

        {/* SEARCH */}
        <div className="relative max-w-md">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-zinc-500" />
          <input
            type="text"
            placeholder="Search papers by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* PAPERS LIST */}
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
          </div>
        ) : filteredPapers.length === 0 ? (
          <div className="p-12 text-center border border-zinc-800/80 rounded-xl bg-zinc-900/20">
            <FileText className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
            <p className="text-sm font-medium text-zinc-300">No papers found</p>
            <p className="text-xs text-zinc-500 mt-1 mb-4">
              {searchQuery ? "Try a different search term" : "Create your first paper to begin"}
            </p>
            {!searchQuery && (
              <button
                onClick={() => setIsNewPaperModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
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
                className="group relative cursor-pointer p-5 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:border-indigo-500/50 transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 uppercase tracking-wider font-mono">
                      {paper.templateId || "preprint"}
                    </span>

                    {(userRole === "OWNER" || userRole === "ADMIN") && (
                      <button
                        onClick={(e) => handleDeletePaper(paper.id, paper.title, e)}
                        title="Delete Paper"
                        className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-red-400 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-white group-hover:text-indigo-400 transition line-clamp-2">
                    {paper.title}
                  </h3>
                </div>

                <div className="mt-5 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500">
                  <span className="flex items-center gap-1 text-[11px]">
                    <Clock className="h-3 w-3" />
                    {formatDate(paper.updatedAt)}
                  </span>
                  <span className="text-[11px] text-indigo-400 group-hover:translate-x-0.5 transition flex items-center gap-1">
                    Open <ExternalLink className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MODAL */}
        {isNewPaperModalOpen && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-lg w-full p-6 shadow-2xl">
              <h3 className="text-base font-semibold text-white mb-1">
                New Research Paper
              </h3>
              <form onSubmit={handleCreatePaper} className="space-y-4 mt-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Paper Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Robust Optimization under Non-convex Constraints"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-2">
                    Template Format
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PAPER_TEMPLATES.map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => setTemplateId(tpl.id)}
                        className={`p-2.5 rounded-lg border cursor-pointer transition ${
                          templateId === tpl.id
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
                    disabled={isCreating || !newTitle.trim()}
                    className="px-4 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition disabled:opacity-50"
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
