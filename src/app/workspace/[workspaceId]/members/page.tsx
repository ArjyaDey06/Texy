"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import {
  getWorkspaceMembers,
  updateMemberRole,
  removeMember,
  createInvite,
  getWorkspace,
} from "@/lib/workspace";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { WorkspaceMember, WorkspaceRole, WorkspaceInvite } from "@/types";
import {
  Users,
  UserPlus,
  Trash2,
  Copy,
  Check,
  Mail,
  Loader2,
} from "lucide-react";

export default function WorkspaceMembersPage() {
  const params = useParams();
  const workspaceId = params?.workspaceId as string;
  const { user, profile } = useAuth();

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [myRole, setMyRole] = useState<WorkspaceRole | null>(null);
  const [workspaceName, setWorkspaceName] = useState("");
  const [loading, setLoading] = useState(true);

  // Invite modal
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("EDITOR");
  const [isCreatingInvite, setIsCreatingInvite] = useState(false);
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  useEffect(() => {
    if (workspaceId) {
      loadMembersAndInvites();
    }
  }, [workspaceId]);

  const loadMembersAndInvites = async () => {
    setLoading(true);
    try {
      const [ws, mems] = await Promise.all([
        getWorkspace(workspaceId),
        getWorkspaceMembers(workspaceId),
      ]);
      if (ws) setWorkspaceName(ws.name);
      setMembers(mems);

      if (user) {
        const me = mems.find((m) => m.uid === user.uid);
        setMyRole(me ? me.role : null);
      }

      const q = query(
        collection(db, "invites"),
        where("workspaceId", "==", workspaceId)
      );
      const snap = await getDocs(q);
      setInvites(snap.docs.map((d) => d.data() as WorkspaceInvite));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (memberUid: string, newRole: WorkspaceRole) => {
    if (myRole !== "OWNER" && myRole !== "ADMIN") {
      alert("Only owners and admins can assign roles.");
      return;
    }
    try {
      await updateMemberRole(workspaceId, memberUid, newRole);
      await loadMembersAndInvites();
    } catch (err: any) {
      alert("Failed to update role: " + err.message);
    }
  };

  const handleRemoveMember = async (memberUid: string, name: string) => {
    if (myRole !== "OWNER" && myRole !== "ADMIN") {
      alert("Only owners and admins can remove members.");
      return;
    }
    if (!confirm(`Remove ${name} from this workspace?`)) return;

    try {
      await removeMember(workspaceId, memberUid);
      await loadMembersAndInvites();
    } catch (err: any) {
      alert("Failed to remove member: " + err.message);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !inviteEmail.trim()) return;

    setIsCreatingInvite(true);
    try {
      const inv = await createInvite(
        workspaceId,
        workspaceName,
        inviteEmail,
        inviteRole,
        user.uid,
        user.displayName || user.email || "Workspace Admin"
      );

      const link = `${window.location.origin}/invite/${inv.token}`;
      setGeneratedInviteLink(link);
      await loadMembersAndInvites();
    } catch (err: any) {
      alert("Failed to create invite: " + err.message);
    } finally {
      setIsCreatingInvite(false);
    }
  };

  const handleCopyLink = () => {
    if (!generatedInviteLink) return;
    navigator.clipboard.writeText(generatedInviteLink);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  const canManage = myRole === "OWNER" || myRole === "ADMIN";

  return (
    <AppShell>
      <div className="p-8 max-w-5xl mx-auto w-full space-y-8">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f1f23]">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Team & Permissions</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Manage research collaborators and assign backend-enforced roles (Owner, Admin, Editor, Viewer).
            </p>
          </div>

          {canManage && (
            <button
              onClick={() => {
                setGeneratedInviteLink(null);
                setInviteEmail("");
                setIsInviteModalOpen(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-sm transition active:scale-[0.98] self-start sm:self-auto cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Invite Teammate</span>
            </button>
          )}
        </div>

        {/* MEMBERS TABLE */}
        <div className="bg-[#121214] rounded-xl overflow-hidden border border-[#222226]">
          <div className="px-5 py-3.5 border-b border-[#1f1f23] flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono">
              Active Collaborators ({members.length})
            </h3>
          </div>

          {loading ? (
            <div className="py-14 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-zinc-500" />
            </div>
          ) : (
            <div className="divide-y divide-[#1f1f23]">
              {members.map((member) => (
                <div
                  key={member.uid}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#151518] transition"
                >
                  <div className="flex items-center gap-3">
                    {member.photoURL ? (
                      <img
                        src={member.photoURL}
                        alt={member.displayName || "Member"}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-8 w-8 rounded-full bg-[#1e1e24] text-zinc-300 flex items-center justify-center font-bold text-xs">
                        {(member.displayName?.[0] || member.email?.[0] || "U").toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-white flex items-center gap-2">
                        <span>{member.displayName || member.email?.split("@")[0]}</span>
                        {member.uid === user?.uid && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-[#18181b] text-zinc-400 border border-[#27272a]">
                            You
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-zinc-400 font-mono">{member.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {canManage && member.role !== "OWNER" && member.uid !== user?.uid ? (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member.uid, e.target.value as WorkspaceRole)
                        }
                        className="bg-[#18181b] border border-[#27272a] text-zinc-200 text-xs font-mono rounded-md px-2.5 py-1 focus:border-zinc-500 outline-none cursor-pointer"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="EDITOR">EDITOR</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                    ) : (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#18181b] text-zinc-300 border border-[#27272a] uppercase tracking-wider font-semibold">
                        {member.role}
                      </span>
                    )}

                    {canManage && member.role !== "OWNER" && member.uid !== user?.uid && (
                      <button
                        onClick={() =>
                          handleRemoveMember(
                            member.uid,
                            member.displayName || member.email || "Member"
                          )
                        }
                        className="p-1.5 text-zinc-500 hover:text-red-400 rounded-md hover:bg-[#18181b] transition cursor-pointer"
                        title="Remove member"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* INVITATIONS LIST */}
        {invites.length > 0 && (
          <div className="bg-[#121214] rounded-xl overflow-hidden border border-[#222226]">
            <div className="px-5 py-3.5 border-b border-[#1f1f23]">
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono">
                Pending Invitations ({invites.length})
              </h3>
            </div>
            <div className="divide-y divide-[#1f1f23]">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="px-5 py-3 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-3.5 w-3.5 text-zinc-500" />
                    <div>
                      <p className="font-semibold text-zinc-200">{inv.email}</p>
                      <p className="text-[10px] text-zinc-500 font-mono">
                        Role: <span className="text-zinc-300 font-semibold">{inv.role}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                        inv.status === "ACCEPTED"
                          ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                          : "bg-amber-950 text-amber-400 border border-amber-800"
                      }`}
                    >
                      {inv.status}
                    </span>

                    {inv.status === "PENDING" && (
                      <button
                        onClick={() => {
                          const link = `${window.location.origin}/invite/${inv.token}`;
                          navigator.clipboard.writeText(link);
                          alert("Invite link copied to clipboard!");
                        }}
                        className="text-xs text-zinc-300 hover:text-white font-medium cursor-pointer"
                      >
                        Copy Link
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* INVITE MODAL */}
        {isInviteModalOpen && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-[#121214] border border-[#242428] rounded-xl max-w-md w-full p-6 shadow-2xl">
              <h3 className="text-sm font-bold text-white mb-1">
                Invite Teammate to Workspace
              </h3>
              <p className="text-xs text-zinc-400 mb-4">
                Assign a role and generate an invitation link for your collaborator.
              </p>

              {!generatedInviteLink ? (
                <form onSubmit={handleCreateInvite} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Teammate Email <span className="text-indigo-400">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="colleague@university.edu"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Assigned Role & Permissions
                    </label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                      className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-white focus:outline-none cursor-pointer"
                    >
                      <option value="ADMIN">ADMIN — Manage papers, members & assets</option>
                      <option value="EDITOR">EDITOR — Write and edit papers collaboratively</option>
                      <option value="VIEWER">VIEWER — Read-only access to papers & assets</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-[#1f1f23]">
                    <button
                      type="button"
                      onClick={() => setIsInviteModalOpen(false)}
                      className="px-3 py-1.5 text-xs rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181b] transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingInvite || !inviteEmail.trim()}
                      className="px-3.5 py-1.5 text-xs rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                    >
                      {isCreatingInvite ? "Generating..." : "Generate Link"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-lg bg-[#0c0c0e] border border-[#242428] space-y-2">
                    <p className="text-xs text-zinc-400">Share this link with your teammate:</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={generatedInviteLink}
                        className="flex-1 bg-[#18181b] border border-[#27272a] rounded-md px-2.5 py-1.5 text-xs text-zinc-200 select-all font-mono"
                      />
                      <button
                        onClick={handleCopyLink}
                        className="px-3 py-1.5 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                      >
                        {hasCopied ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => setIsInviteModalOpen(false)}
                      className="px-4 py-1.5 text-xs rounded-lg bg-[#18181b] hover:bg-[#222228] text-white font-medium cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
