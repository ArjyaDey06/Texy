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
import { formatDate } from "@/lib/utils";
import {
  Users,
  UserPlus,
  Shield,
  Trash2,
  Copy,
  Check,
  Mail,
  Loader2,
  Clock,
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

      // Load pending invites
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Team Members</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Manage collaborators and assign permissions (Owner, Admin, Editor, Viewer).
            </p>
          </div>

          {canManage && (
            <button
              onClick={() => {
                setGeneratedInviteLink(null);
                setInviteEmail("");
                setIsInviteModalOpen(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 transition self-start sm:self-auto"
            >
              <UserPlus className="h-4 w-4" />
              Invite Teammate
            </button>
          )}
        </div>

        {/* MEMBERS TABLE */}
        <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              Active Members ({members.length})
            </h3>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {members.map((member) => (
                <div
                  key={member.uid}
                  className="px-6 py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    {member.photoURL ? (
                      <img
                        src={member.photoURL}
                        alt={member.displayName || "Member"}
                        className="h-9 w-9 rounded-full border border-zinc-700"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 flex items-center justify-center font-bold text-xs">
                        {(member.displayName?.[0] || member.email?.[0] || "U").toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-white">
                        {member.displayName || member.email?.split("@")[0]}
                        {member.uid === user?.uid && (
                          <span className="ml-2 text-[10px] text-zinc-500 font-normal">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-zinc-400">{member.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Role dropdown */}
                    {canManage && member.role !== "OWNER" && member.uid !== user?.uid ? (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(member.uid, e.target.value as WorkspaceRole)
                        }
                        className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs rounded-lg px-2.5 py-1.5 focus:border-indigo-500 outline-none"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="EDITOR">EDITOR</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                    ) : (
                      <span className="text-xs font-mono px-2.5 py-1 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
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
                        className="p-1.5 text-zinc-500 hover:text-red-400 rounded-lg hover:bg-zinc-800 transition"
                        title="Remove member"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* PENDING INVITES */}
        {invites.length > 0 && (
          <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800">
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                Invitations ({invites.length})
              </h3>
            </div>
            <div className="divide-y divide-zinc-800/80">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="px-6 py-3.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-zinc-500" />
                    <div>
                      <p className="font-medium text-zinc-200">{inv.email}</p>
                      <p className="text-[10px] text-zinc-500">
                        Invited as <span className="font-mono text-zinc-400">{inv.role}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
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
                        className="text-xs text-indigo-400 hover:underline"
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
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
              <h3 className="text-base font-semibold text-white mb-1">
                Invite Teammate to Workspace
              </h3>
              <p className="text-xs text-zinc-400 mb-4">
                Assign a role and generate an invitation link for your teammate.
              </p>

              {!generatedInviteLink ? (
                <form onSubmit={handleCreateInvite} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Teammate Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="colleague@university.edu"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Role & Permissions
                    </label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="ADMIN">ADMIN — Can invite members and manage assets & papers</option>
                      <option value="EDITOR">EDITOR — Can collaboratively write and edit papers</option>
                      <option value="VIEWER">VIEWER — Read-only access to papers & assets</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsInviteModalOpen(false)}
                      className="px-3.5 py-1.5 text-xs text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreatingInvite || !inviteEmail.trim()}
                      className="px-4 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition disabled:opacity-50"
                    >
                      {isCreatingInvite ? "Generating..." : "Generate Invite Link"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg space-y-2">
                    <p className="text-xs text-zinc-400">Share this link with your teammate:</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={generatedInviteLink}
                        className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-indigo-300 select-all font-mono"
                      />
                      <button
                        onClick={handleCopyLink}
                        className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
                      >
                        {hasCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => setIsInviteModalOpen(false)}
                      className="px-4 py-1.5 text-xs rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-medium"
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
