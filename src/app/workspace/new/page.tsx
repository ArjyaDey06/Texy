"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { createWorkspace } from "@/lib/workspace";
import { ArrowRight, Loader2, Building2, FlaskConical, Atom, Compass } from "lucide-react";

export default function NewWorkspacePage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;

    setIsSubmitting(true);
    try {
      const ws = await createWorkspace(name.trim(), description.trim(), user.uid, profile);
      router.push(`/workspace/${ws.id}`);
    } catch (err: any) {
      alert("Failed to create workspace: " + err.message);
      setIsSubmitting(false);
    }
  };

  const sampleSuggestions = [
    { title: "Genomics & Biomarker Lab", icon: FlaskConical },
    { title: "Deep Learning & Robotics", icon: Atom },
    { title: "Quantum Optics Research", icon: Compass },
  ];

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#09090b] text-white">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#09090b] p-6 text-zinc-100 font-sans selection:bg-indigo-600/30">
      <div className="max-w-md w-full rounded-xl bg-[#121214] p-7 border border-[#222226] shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="h-9 w-9 rounded-lg bg-[#18181b] border border-[#27272a] text-zinc-200 flex items-center justify-center">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight">
              Create Research Workspace
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Workspaces organize your research group, active papers, and team members.
            </p>
          </div>
        </div>

        {/* Quick Suggestions */}
        <div className="mb-5">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block mb-2">
            Suggested Names
          </span>
          <div className="flex flex-wrap gap-1.5">
            {sampleSuggestions.map((sug) => {
              const Icon = sug.icon;
              return (
                <button
                  key={sug.title}
                  type="button"
                  onClick={() => setName(sug.title)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[#18181b] hover:bg-[#202024] text-zinc-300 border border-[#27272a] transition cursor-pointer"
                >
                  <Icon className="h-3 w-3 text-zinc-400" />
                  <span>{sug.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Workspace Name <span className="text-indigo-400">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Cancer Biomarker Lab"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Primary research goals, publications in progress..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 resize-none"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold shadow-sm transition active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Creating Workspace...</span>
                </>
              ) : (
                <>
                  <span>Create Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
