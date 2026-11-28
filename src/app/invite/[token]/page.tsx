"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getInviteByToken, acceptInvite } from "@/lib/workspace";
import { WorkspaceInvite } from "@/types";
import { Users, Loader2, ArrowRight } from "lucide-react";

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
      <div className="h-screen w-full flex items-center justify-center bg-[#f8fafc] text-slate-900">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#f8fafc] p-4 font-sans text-slate-900 selection:bg-indigo-100">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 shadow-lg text-center space-y-6">
        <div className="h-10 w-10 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center mx-auto">
          <Users className="h-5 w-5" />
        </div>

        {error ? (
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">Invitation Unavailable</h2>
            <p className="text-xs text-slate-500">{error}</p>
            <button
              onClick={() => router.push("/")}
              className="mt-3 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-900 font-medium border border-slate-200"
            >
              Go to Home
            </button>
          </div>
        ) : invite ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                You've been invited!
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                <span className="font-semibold text-slate-900">{invite.invitedByName}</span> invited
                you to collaborate in:
              </p>
              <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-sm font-semibold text-slate-900">{invite.workspaceName}</p>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                  Assigned Role: <span className="text-slate-900 font-semibold">{invite.role}</span>
                </p>
              </div>
            </div>

            {!user ? (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-slate-500">
                  Please sign in with Google to accept this invitation.
                </p>
                <button
                  onClick={() => signInWithGoogle()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  Sign in with Google
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-slate-500">
                  Signed in as <span className="text-slate-900 font-medium">{user.email}</span>
                </p>
                <button
                  onClick={handleAccept}
                  disabled={isAccepting}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {isAccepting ? (
                    "Joining Workspace..."
                  ) : (
                    <>
                      <span>Accept & Join Workspace</span>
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
