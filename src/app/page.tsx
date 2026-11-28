"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import {
  getUserWorkspacesWithStats,
  createWorkspace,
  deleteWorkspace,
  WorkspaceWithStats,
} from "@/lib/workspace";
import { formatDate } from "@/lib/utils";
import {
  Building2,
  FileText,
  FolderOpen,
  Users,
  Plus,
  ArrowRight,
  Search,
  Clock,
  Shield,
  LogOut,
  Loader2,
  Sparkles,
  LayoutGrid,
  Trash2,
  AlertTriangle,
} from "lucide-react";

export default function WorkspacesDashboardPage() {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const router = useRouter();

  const [workspaces, setWorkspaces] = useState<WorkspaceWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // New workspace modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Delete workspace modal
  const [workspaceToDelete, setWorkspaceToDelete] = useState<WorkspaceWithStats | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push("/login");
      } else {
        fetchWorkspaces();
      }
    }
  }, [user, authLoading, router]);

  const fetchWorkspaces = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getUserWorkspacesWithStats(user.uid);
      setWorkspaces(data);
    } catch (err) {
      console.error("Error loading workspaces:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;

    setIsCreating(true);
    try {
      const newWs = await createWorkspace(name.trim(), description.trim(), user.uid, profile);
      setIsModalOpen(false);
      setName("");
      setDescription("");
      router.push(`/workspace/${newWs.id}`);
    } catch (err: any) {
      alert("Failed to create workspace: " + err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!workspaceToDelete) return;
    setIsDeleting(true);
    try {
      await deleteWorkspace(workspaceToDelete.id);
      setWorkspaces((prev) => prev.filter((w) => w.id !== workspaceToDelete.id));
      setWorkspaceToDelete(null);
    } catch (err: any) {
      alert("Failed to delete workspace: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (authLoading || (loading && workspaces.length === 0)) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#09090b] text-white space-y-3">
        <Loader2 className="h-7 w-7 animate-spin text-zinc-400" />
        <p className="text-xs text-zinc-500 font-mono">Loading research workspaces...</p>
      </div>
    );
  }

  const filteredWorkspaces = workspaces.filter(
    (w) =>
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (w.description && w.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalPapers = workspaces.reduce((sum, w) => sum + (w.papersCount || 0), 0);
  const totalAssets = workspaces.reduce((sum, w) => sum + (w.assetsCount || 0), 0);

  return (
    <div className="min-h-screen w-full bg-[#09090b] text-zinc-100 font-sans selection:bg-indigo-600/30 flex flex-col">
      {/* TOP GLOBAL BAR */}
      <header className="h-14 border-b border-[#1f1f23] bg-[#0c0c0e] px-6 md:px-12 flex items-center justify-between select-none z-20">
        <div className="flex items-center gap-3">
          <div className="h-7 w-7 rounded-md bg-white text-zinc-950 font-bold flex items-center justify-center text-xs shadow-sm">
            T
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight text-white">Texy</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#18181b] text-zinc-400 border border-[#27272a]">
              Workspaces Hub
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-sm transition active:scale-[0.98] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Workspace</span>
          </button>

          {user && (
            <div className="flex items-center gap-3 pl-3 border-l border-[#242428]">
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "User"}
                    className="h-7 w-7 rounded-full object-cover ring-1 ring-[#27272a]"
                  />
                ) : (
                  <div className="h-7 w-7 rounded-full bg-[#202025] text-zinc-300 flex items-center justify-center font-bold text-xs">
                    {(user.displayName?.[0] || user.email?.[0] || "U").toUpperCase()}
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-medium text-zinc-200 leading-tight">
                    {user.displayName || "Researcher"}
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono truncate max-w-[140px]">
                    {user.email}
                  </div>
                </div>
              </div>

              <button
                onClick={signOut}
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-[#18181b] transition cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* DASHBOARD HERO & STATS */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#1f1f23]">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono font-medium mb-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Research Command Center</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              Select a Workspace
            </h1>
            <p className="text-xs text-zinc-400 mt-1 max-w-xl leading-relaxed">
              Each workspace hosts your paper drafts, figures and dataset assets, and invited research co-authors.
            </p>
          </div>

          {/* Quick Metrics Banner */}
          <div className="flex items-center gap-3">
            <div className="px-3.5 py-2 rounded-lg bg-[#121214] border border-[#222226] text-center min-w-[90px]">
              <div className="text-base font-bold text-white font-mono">{workspaces.length}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider">Workspaces</div>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#121214] border border-[#222226] text-center min-w-[90px]">
              <div className="text-base font-bold text-white font-mono">{totalPapers}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider">Papers</div>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#121214] border border-[#222226] text-center min-w-[90px]">
              <div className="text-base font-bold text-white font-mono">{totalAssets}</div>
              <div className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider">Assets</div>
            </div>
          </div>
        </div>

        {/* SEARCH & FILTER CONTROLS */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search workspaces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#121214] border border-[#222226] focus:border-zinc-500 text-xs text-white pl-9 pr-3 py-2 rounded-lg outline-none transition placeholder:text-zinc-600"
            />
          </div>

          <div className="text-xs text-zinc-500 font-mono">
            Showing {filteredWorkspaces.length} of {workspaces.length} {workspaces.length === 1 ? "workspace" : "workspaces"}
          </div>
        </div>

        {/* WORKSPACES GRID */}
        {workspaces.length === 0 ? (
          <div className="p-12 rounded-2xl bg-[#121214] border border-[#222226] border-dashed text-center max-w-lg mx-auto space-y-4">
            <div className="h-12 w-12 rounded-xl bg-[#18181b] border border-[#27272a] text-zinc-400 flex items-center justify-center mx-auto">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">No Workspaces Found</h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                You haven't joined or created any research workspaces yet. Create your first workspace to start writing papers and uploading figures.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-sm transition active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Your First Workspace</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredWorkspaces.map((ws) => (
              <div
                key={ws.id}
                onClick={() => router.push(`/workspace/${ws.id}`)}
                className="group p-5 rounded-xl bg-[#121214] border border-[#222226] hover:border-[#383842] hover:bg-[#151518] transition-all duration-150 flex flex-col justify-between cursor-pointer relative shadow-sm hover:shadow-xl"
              >
                <div>
                  {/* Top card bar: Avatar + Role Badge */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="h-9 w-9 rounded-lg bg-[#18181b] border border-[#27272a] text-zinc-200 group-hover:text-white font-bold text-sm flex items-center justify-center transition">
                      {ws.name?.[0]?.toUpperCase() || "W"}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#18181b] text-zinc-400 border border-[#27272a] uppercase tracking-wider">
                        {ws.myRole || "MEMBER"}
                      </span>
                      {(ws.myRole === "OWNER" || ws.ownerId === user?.uid) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setWorkspaceToDelete(ws);
                          }}
                          className="p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-red-950/40 transition cursor-pointer"
                          title="Delete Workspace"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition line-clamp-1 mb-1">
                    {ws.name}
                  </h3>
                  <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed min-h-[32px]">
                    {ws.description || "Research project and publication workspace."}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#1f1f23] space-y-3">
                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-1.5 rounded bg-[#18181b] border border-[#242428]">
                      <div className="text-xs font-bold text-white font-mono">{ws.papersCount}</div>
                      <div className="text-[9px] text-zinc-500 uppercase font-mono">Papers</div>
                    </div>
                    <div className="p-1.5 rounded bg-[#18181b] border border-[#242428]">
                      <div className="text-xs font-bold text-white font-mono">{ws.assetsCount}</div>
                      <div className="text-[9px] text-zinc-500 uppercase font-mono">Assets</div>
                    </div>
                    <div className="p-1.5 rounded bg-[#18181b] border border-[#242428]">
                      <div className="text-xs font-bold text-white font-mono">{ws.membersCount}</div>
                      <div className="text-[9px] text-zinc-500 uppercase font-mono">Team</div>
                    </div>
                  </div>

                  {/* Enter Action */}
                  <div className="flex items-center justify-between text-xs text-zinc-400 group-hover:text-white pt-1">
                    <span className="text-[10px] font-mono text-zinc-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(ws.updatedAt)}
                    </span>
                    <span className="flex items-center gap-1 font-medium text-xs text-indigo-400 group-hover:text-indigo-300 transition">
                      <span>Enter Workspace</span>
                      <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {/* Quick Add Workspace Card */}
            <div
              onClick={() => setIsModalOpen(true)}
              className="p-6 rounded-xl border border-dashed border-[#27272a] hover:border-zinc-500 bg-[#0e0e11] hover:bg-[#121215] transition flex flex-col items-center justify-center text-center cursor-pointer min-h-[220px]"
            >
              <div className="h-10 w-10 rounded-full bg-[#18181b] text-zinc-400 flex items-center justify-center mb-3">
                <Plus className="h-5 w-5" />
              </div>
              <h4 className="text-xs font-bold text-zinc-200">New Research Workspace</h4>
              <p className="text-[11px] text-zinc-500 mt-1 max-w-[200px]">
                Create a distinct workspace for a new lab, grant, or conference paper.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* CREATE WORKSPACE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#121214] border border-[#242428] rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-[#18181b] border border-[#27272a] text-zinc-300 flex items-center justify-center">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Create New Workspace</h3>
                <p className="text-xs text-zinc-400">Collaborative hub for papers and assets.</p>
              </div>
            </div>

            <form onSubmit={handleCreateWorkspace} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Deep Learning & Robotics Lab"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#18181b] border border-[#27272a] focus:border-zinc-500 rounded-lg px-3 py-2 text-xs text-white outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Description <span className="text-zinc-500 font-normal">(optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Research focus, lab members, or target conferences..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#18181b] border border-[#27272a] focus:border-zinc-500 rounded-lg px-3 py-2 text-xs text-white outline-none resize-none transition"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#27272a] text-xs text-zinc-400 hover:text-white hover:bg-[#18181b] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !name.trim()}
                  className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-sm transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <span>Create Workspace</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE WORKSPACE CONFIRMATION MODAL */}
      {workspaceToDelete && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#121214] border border-red-950/60 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-red-950/60 border border-red-900/60 text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Delete Workspace?</h3>
                <p className="text-xs text-zinc-400">Permanently removes all data from database.</p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed bg-[#18181b] p-3 rounded-lg border border-[#242428]">
              Are you sure you want to delete <strong className="text-white font-semibold">"{workspaceToDelete.name}"</strong>? All research paper drafts, shared figure assets, and member access will be permanently deleted from the database.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setWorkspaceToDelete(null)}
                className="px-3.5 py-1.5 rounded-lg border border-[#27272a] text-xs text-zinc-400 hover:text-white hover:bg-[#18181b] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteWorkspace}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow-sm transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? (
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
  );
}