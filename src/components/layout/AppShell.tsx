"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import {
  getUserWorkspaces,
  getWorkspace,
  getWorkspaceMembers,
  createWorkspace,
} from "@/lib/workspace";
import { Workspace, WorkspaceMember } from "@/types";
import {
  FileText,
  FolderOpen,
  Users,
  LayoutDashboard,
  Plus,
  ChevronDown,
  LogOut,
  Sparkles,
  Loader2,
} from "lucide-react";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const activeWorkspaceId = params?.workspaceId as string | undefined;

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isNewWsModalOpen, setIsNewWsModalOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsDesc, setNewWsDesc] = useState("");
  const [isCreatingWs, setIsCreatingWs] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadWorkspaces();
    }
  }, [user]);

  useEffect(() => {
    if (activeWorkspaceId && user) {
      loadActiveWorkspace(activeWorkspaceId);
    }
  }, [activeWorkspaceId, user]);

  const loadWorkspaces = async () => {
    if (!user) return;
    try {
      const list = await getUserWorkspaces(user.uid);
      setWorkspaces(list);
      if (list.length > 0 && !activeWorkspaceId) {
        router.push(`/workspace/${list[0].id}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadActiveWorkspace = async (wsId: string) => {
    try {
      const ws = await getWorkspace(wsId);
      setCurrentWorkspace(ws);
      if (user) {
        const members = await getWorkspaceMembers(wsId);
        const me = members.find((m) => m.uid === user.uid);
        setUserRole(me ? me.role : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newWsName.trim()) return;
    setIsCreatingWs(true);
    try {
      const ws = await createWorkspace(newWsName, newWsDesc, user.uid, profile);
      setIsNewWsModalOpen(false);
      setNewWsName("");
      setNewWsDesc("");
      await loadWorkspaces();
      router.push(`/workspace/${ws.id}`);
    } catch (err: any) {
      alert("Failed to create workspace: " + err.message);
    } finally {
      setIsCreatingWs(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-zinc-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <p className="text-sm font-medium text-zinc-400">Loading Texy workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    {
      label: "Overview",
      href: `/workspace/${activeWorkspaceId}`,
      icon: LayoutDashboard,
      exact: true,
    },
    {
      label: "Papers",
      href: `/workspace/${activeWorkspaceId}/papers`,
      icon: FileText,
      exact: false,
    },
    {
      label: "Shared Assets",
      href: `/workspace/${activeWorkspaceId}/assets`,
      icon: FolderOpen,
      exact: false,
    },
    {
      label: "Team Members",
      href: `/workspace/${activeWorkspaceId}/members`,
      icon: Users,
      exact: false,
    },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-zinc-950 text-zinc-100 font-sans">
      {/* SIDEBAR */}
      <aside className="w-64 border-r border-zinc-800 bg-zinc-900/60 flex flex-col justify-between shrink-0 select-none">
        <div>
          {/* Brand header */}
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-zinc-800/80">
            <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-md shadow-indigo-600/30">
              T
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-sm tracking-tight text-white flex items-center gap-1.5">
                Texy
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-400 border border-indigo-800/50">
                  Research
                </span>
              </span>
              <span className="text-[11px] text-zinc-400">Collaborative LaTeX</span>
            </div>
          </div>

          {/* Workspace Switcher */}
          <div className="p-3 border-b border-zinc-800/80 relative">
            <button
              onClick={() => setIsSwitcherOpen(!isSwitcherOpen)}
              className="w-full flex items-center justify-between p-2 rounded-md hover:bg-zinc-800/80 border border-zinc-800 transition text-left"
            >
              <div className="truncate">
                <p className="text-xs font-semibold text-zinc-200 truncate">
                  {currentWorkspace?.name || "Select Workspace"}
                </p>
                <p className="text-[10px] text-zinc-400 uppercase tracking-wider">
                  Role: {userRole || "Member"}
                </p>
              </div>
              <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0 ml-1" />
            </button>

            {isSwitcherOpen && (
              <div className="absolute top-full left-3 right-3 mt-1 bg-zinc-900 border border-zinc-700/80 rounded-lg shadow-2xl p-1.5 z-50">
                <div className="text-[11px] font-semibold text-zinc-400 px-2 py-1">
                  Your Workspaces
                </div>
                <div className="max-h-48 overflow-y-auto space-y-0.5 my-1">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => {
                        setIsSwitcherOpen(false);
                        router.push(`/workspace/${ws.id}`);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 text-xs rounded-md transition truncate ${
                        ws.id === activeWorkspaceId
                          ? "bg-indigo-600/20 text-indigo-300 font-medium border border-indigo-500/30"
                          : "text-zinc-300 hover:bg-zinc-800"
                      }`}
                    >
                      {ws.name}
                    </button>
                  ))}
                </div>
                <div className="border-t border-zinc-800 pt-1 mt-1">
                  <button
                    onClick={() => {
                      setIsSwitcherOpen(false);
                      setIsNewWsModalOpen(true);
                    }}
                    className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-indigo-400 hover:bg-indigo-950/40 rounded-md font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Workspace
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Nav Items */}
          {activeWorkspaceId && (
            <nav className="p-3 space-y-1">
              {navItems.map((item) => {
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition ${
                      isActive
                        ? "bg-zinc-800 text-white border-l-2 border-indigo-500 shadow-sm"
                        : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* User Profile & Sign Out Footer */}
        <div className="p-3 border-t border-zinc-800/80 bg-zinc-950/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 truncate">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="h-8 w-8 rounded-full border border-zinc-700"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-indigo-600/30 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold text-xs">
                  {user.displayName?.[0] || user.email?.[0] || "U"}
                </div>
              )}
              <div className="truncate">
                <p className="text-xs font-semibold text-zinc-200 truncate">
                  {user.displayName || user.email?.split("@")[0]}
                </p>
                <p className="text-[10px] text-zinc-500 truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={() => signOut()}
              title="Sign Out"
              className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 overflow-y-auto flex flex-col bg-zinc-950">
        {children}
      </main>

      {/* CREATE WORKSPACE MODAL */}
      {isNewWsModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white mb-1">
              Create Research Workspace
            </h3>
            <p className="text-xs text-zinc-400 mb-5">
              Workspaces hold your papers, figures, datasets, and invited research team members.
            </p>
            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cancer Biomarker Lab"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Research focus and collaboration objectives..."
                  value={newWsDesc}
                  onChange={(e) => setNewWsDesc(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewWsModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingWs || !newWsName.trim()}
                  className="px-4 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition disabled:opacity-50"
                >
                  {isCreatingWs ? "Creating..." : "Create Workspace"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
