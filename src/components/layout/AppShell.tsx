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
  Loader2,
  Check,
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
      <div className="flex h-screen w-full items-center justify-center bg-[#f8fafc] text-slate-900">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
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
    <div className="flex h-screen w-full overflow-hidden bg-[#f8fafc] text-slate-900 font-sans selection:bg-indigo-100">
      {/* SIDEBAR */}
      <aside className="w-60 border-r border-slate-200 bg-white flex flex-col justify-between shrink-0 select-none z-20">
        <div>
          {/* Brand header */}
          <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-200">
            <div className="h-7 w-7 rounded-md bg-slate-900 flex items-center justify-center font-bold text-white text-xs shadow-sm">
              T
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-tight text-slate-900">Texy</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                STUDIO
              </span>
            </div>
          </div>

          {/* Workspace Switcher */}
          <div className="p-2.5 border-b border-slate-200 relative">
            <button
              onClick={() => setIsSwitcherOpen(!isSwitcherOpen)}
              className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <div className="h-5 w-5 rounded bg-slate-900 flex items-center justify-center text-[10px] font-bold text-white">
                  {currentWorkspace?.name ? currentWorkspace.name[0].toUpperCase() : "W"}
                </div>
                <div className="truncate">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {currentWorkspace?.name || "Select Workspace"}
                  </p>
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-1" />
            </button>

            {/* Dropdown */}
            {isSwitcherOpen && (
              <div className="absolute top-full left-2.5 right-2.5 mt-1 bg-white border border-slate-200 rounded-lg shadow-xl p-1 z-50">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 px-2 py-1">
                  Workspaces
                </div>
                <div className="max-h-48 overflow-y-auto space-y-0.5 my-1">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => {
                        setIsSwitcherOpen(false);
                        router.push(`/workspace/${ws.id}`);
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1.5 text-xs rounded-md transition truncate cursor-pointer ${
                        ws.id === activeWorkspaceId
                          ? "bg-slate-100 text-slate-900 font-semibold"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{ws.name}</span>
                      {ws.id === activeWorkspaceId && (
                        <Check className="h-3 w-3 text-indigo-600 shrink-0 ml-1" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="border-t border-slate-200 pt-1 mt-1 space-y-0.5">
                  <Link
                    href="/"
                    onClick={() => setIsSwitcherOpen(false)}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-50 rounded-md font-medium cursor-pointer"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-slate-400" />
                    All Workspaces Hub
                  </Link>
                  <button
                    onClick={() => {
                      setIsSwitcherOpen(false);
                      setIsNewWsModalOpen(true);
                    }}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 text-xs text-indigo-600 hover:bg-indigo-50 rounded-md font-medium cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Workspace
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Navigation */}
          {activeWorkspaceId && (
            <nav className="p-2.5 space-y-0.5">
              {navItems.map((item) => {
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                      isActive
                        ? "bg-slate-100 text-slate-900 font-semibold border border-slate-200"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${isActive ? "text-indigo-600" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* User Profile */}
        <div className="p-2.5 border-t border-slate-200 bg-white">
          <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 truncate">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <div className="h-7 w-7 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                  {user.displayName?.[0] || user.email?.[0] || "U"}
                </div>
              )}
              <div className="truncate">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user.displayName || user.email?.split("@")[0]}
                </p>
                <p className="text-[10px] text-slate-500 truncate font-mono">{user.email}</p>
              </div>
            </div>
            <button
              onClick={() => signOut()}
              title="Sign Out"
              className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 overflow-y-auto flex flex-col bg-[#f8fafc]">
        {children}
      </main>

      {/* CREATE WORKSPACE MODAL */}
      {isNewWsModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Create Research Workspace
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Workspaces organize your research group, active papers, and team members.
            </p>
            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cancer Biomarker Lab"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Research focus and collaboration objectives..."
                  value={newWsDesc}
                  onChange={(e) => setNewWsDesc(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewWsModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingWs || !newWsName.trim()}
                  className="px-3.5 py-1.5 text-xs rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold transition disabled:opacity-50 cursor-pointer"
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

export default AppShell;

