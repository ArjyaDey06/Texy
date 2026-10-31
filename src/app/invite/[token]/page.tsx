"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getInviteByToken, acceptInvite } from "@/lib/workspace";
import { WorkspaceInvite } from "@/types";
import { Users, CheckCircle2, XCircle, Loader2, ArrowRight } from "lucide-react";

export default function InviteAcceptPage() {
  const params = useParams();
  const router = useRouter();
  const token = params?.token as string;
  const { user, profile, loading: authLoading, signInWithGoogle } = useAuth();

  const [invite, setInvite] = useState<WorkspaceInvite | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAccepting, setIsAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadInvite();
    }
  }, [token]);

  const loadInvite = async () => {
    setLoading(true);
    try {
      const inv = await getInviteByToken(token);
      if (!inv) {
        setError("This invite is invalid, already used, or has expired.");
      } else {
        setInvite(inv);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load invitation.");
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!user || !invite) return;

    setIsAccepting(true);
    try {
      await acceptInvite(token, {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      });
      router.push(`/workspace/${invite.workspaceId}`);
    } catch (err: any) {
      alert("Failed to join workspace: " + err.message);
      setIsAccepting(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-zinc-950 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-zinc-950 p-4 font-sans text-zinc-100">
      <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-2xl text-center space-y-6">
        <div className="h-12 w-12 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center mx-auto shadow-lg shadow-indigo-600/10">
          <Users className="h-6 w-6" />
        </div>

        {error ? (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-white">Invitation Unavailable</h2>
            <p className="text-xs text-zinc-400">{error}</p>
            <button
              onClick={() => router.push("/")}
              className="mt-4 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white font-medium"
            >
              Go to Home
            </button>
          </div>
        ) : invite ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                You've been invited!
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                <span className="font-semibold text-zinc-200">{invite.invitedByName}</span> invited
                you to collaborate in:
              </p>
              <div className="mt-3 p-3 bg-zinc-950 border border-zinc-800 rounded-xl">
                <p className="text-sm font-semibold text-white">{invite.workspaceName}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Assigned Role: <span className="font-mono text-indigo-400">{invite.role}</span>
                </p>
              </div>
            </div>

            {!user ? (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-zinc-400">
                  Please sign in with Google to accept this invitation.
                </p>
                <button
                  onClick={() => signInWithGoogle()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-lg transition"
                >
                  Sign in with Google
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-zinc-400">
                  Signed in as <span className="text-white font-medium">{user.email}</span>
                </p>
                <button
                  onClick={handleAccept}
                  disabled={isAccepting}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition disabled:opacity-50"
                >
                  {isAccepting ? (
                    "Joining Workspace..."
                  ) : (
                    <>
                      Accept & Join Workspace
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
