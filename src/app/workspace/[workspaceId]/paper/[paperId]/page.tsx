"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { getPaper, updatePaperContent, updatePaperPdf, PAPER_TEMPLATES } from "@/lib/papers";
import { getWorkspaceMembers } from "@/lib/workspace";
import { PaperEditor } from "@/components/editor/PaperEditor";
import { PdfPreviewPane } from "@/components/editor/PdfPreviewPane";
import { AssetPickerModal } from "@/components/editor/AssetPickerModal";
import { Paper, WorkspaceMember } from "@/types";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";
import {
  ArrowLeft,
  Save,
  Check,
  RefreshCw,
  Users,
  Layers,
  ChevronDown,
  Loader2,
} from "lucide-react";

export default function PaperStudioPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params?.workspaceId as string;
  const paperId = params?.paperId as string;

  const { user } = useAuth();
  const [paper, setPaper] = useState<Paper | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [title, setTitle] = useState("");
  const [templateId, setTemplateId] = useState("standard-preprint");
  const [contentJson, setContentJson] = useState<any>(null);
  const [latexCode, setLatexCode] = useState("");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [isCompiling, setIsCompiling] = useState(false);
  const [compileLogs, setCompileLogs] = useState<string | undefined>(undefined);
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestJsonRef = useRef<any>(null);

  useEffect(() => {
    if (paperId && workspaceId) {
      loadData();
    }
  }, [paperId, workspaceId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const p = await getPaper(paperId);
      if (!p) {
        alert("Paper not found");
        router.push(`/workspace/${workspaceId}/papers`);
        return;
      }
      setPaper(p);
      setTitle(p.title);
      setTemplateId(p.templateId || "standard-preprint");
      setContentJson(p.contentJson);
      latestJsonRef.current = p.contentJson;

      const generatedTex =
        p.latexCode ||
        serializeDocumentToLatex(p.contentJson, {
          templateId: p.templateId,
          title: p.title,
        });
      setLatexCode(generatedTex);
      setPdfUrl(p.pdfUrl || null);

      const memList = await getWorkspaceMembers(workspaceId);
      setMembers(memList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Debounced auto-save function
  const triggerAutoSave = useCallback(
    (newJson: any) => {
      setSaveStatus("unsaved");
      latestJsonRef.current = newJson;

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(async () => {
        setSaveStatus("saving");
        try {
          const tex = serializeDocumentToLatex(newJson, {
            templateId,
            title,
          });
          setLatexCode(tex);
          await updatePaperContent(paperId, newJson, tex);
          setSaveStatus("saved");
        } catch (err) {
          console.error("Auto-save failed:", err);
          setSaveStatus("unsaved");
        }
      }, 1500);
    },
    [paperId, templateId, title]
  );

  const handleEditorChange = (newJson: any) => {
    setContentJson(newJson);
    triggerAutoSave(newJson);
  };

  const handleTitleChange = async (newTitle: string) => {
    setTitle(newTitle);
    setSaveStatus("saving");
    try {
      const tex = serializeDocumentToLatex(latestJsonRef.current || contentJson, {
        templateId,
        title: newTitle,
      });
      setLatexCode(tex);
      await updatePaperContent(paperId, latestJsonRef.current || contentJson, tex);
      setSaveStatus("saved");
    } catch (err) {
      console.error(err);
    }
  };

  const handleTemplateChange = async (newTemplateId: string) => {
    setTemplateId(newTemplateId);
    setSaveStatus("saving");
    try {
      const tex = serializeDocumentToLatex(latestJsonRef.current || contentJson, {
        templateId: newTemplateId,
        title,
      });
      setLatexCode(tex);
      await updatePaperContent(paperId, latestJsonRef.current || contentJson, tex);
      setSaveStatus("saved");
      // Trigger recompile on template change
      handleCompile(newTemplateId);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCompile = async (activeTpl = templateId) => {
    setIsCompiling(true);
    setCompileLogs(undefined);
    try {
      const currentJson = latestJsonRef.current || contentJson;
      const authorNames = members.map((m) => m.displayName || m.email || "Author");

      const res = await fetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperId,
          title,
          contentJson: currentJson,
          templateId: activeTpl,
          authors: authorNames.length > 0 ? authorNames : ["Research Team"],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Compilation failed");

      const generatedUrl = data.pdfUrl || data.previewUrl;
      setPdfUrl(generatedUrl);
      if (data.latexCode) setLatexCode(data.latexCode);
      if (data.logs) setCompileLogs(data.logs);

      await updatePaperPdf(paperId, generatedUrl);
    } catch (err: any) {
      alert("Compilation error: " + err.message);
      setCompileLogs(err.message);
    } finally {
      setIsCompiling(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-zinc-950 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-zinc-950">
      {/* PAPER STUDIO TOP BAR */}
      <header className="h-14 border-b border-zinc-800 bg-zinc-900/90 backdrop-blur-md px-4 flex items-center justify-between shrink-0 select-none z-30">
        <div className="flex items-center gap-3">
          <Link
            href={`/workspace/${workspaceId}/papers`}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            title="Back to Papers"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="h-4 w-[1px] bg-zinc-800" />

          {/* Paper Title Input */}
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Untitled Research Paper"
            className="bg-transparent border-b border-transparent hover:border-zinc-700 focus:border-indigo-500 text-sm font-semibold text-white px-1 py-0.5 outline-none transition w-64 md:w-96 truncate"
          />

          {/* Auto-save Indicator */}
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-zinc-500">
            {saveStatus === "saving" && (
              <>
                <RefreshCw className="h-3 w-3 animate-spin text-amber-400" />
                <span className="text-amber-400">Saving...</span>
              </>
            )}
            {saveStatus === "saved" && (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span>Saved</span>
              </>
            )}
            {saveStatus === "unsaved" && <span>Unsaved changes</span>}
          </span>
        </div>

        {/* Right action group */}
        <div className="flex items-center gap-3">
          {/* Active Collaborators */}
          <div className="flex items-center -space-x-1.5 overflow-hidden">
            {members.slice(0, 4).map((member) => (
              <div
                key={member.uid}
                title={`${member.displayName || member.email} (${member.role})`}
                className="inline-block h-6 w-6 rounded-full ring-2 ring-zinc-900 bg-indigo-600/40 text-[10px] text-indigo-300 font-semibold flex items-center justify-center cursor-pointer"
              >
                {member.photoURL ? (
                  <img
                    src={member.photoURL}
                    alt={member.displayName || "Member"}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  (member.displayName?.[0] || "U").toUpperCase()
                )}
              </div>
            ))}
            {members.length > 4 && (
              <div className="h-6 w-6 rounded-full bg-zinc-800 text-[10px] text-zinc-400 font-semibold flex items-center justify-center ring-2 ring-zinc-900">
                +{members.length - 4}
              </div>
            )}
          </div>

          {/* Template Selector */}
          <div className="relative">
            <select
              value={templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-500 cursor-pointer"
            >
              {PAPER_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* SPLIT VIEWPORT */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
        {/* LEFT: RICH TEXT DOCUMENT EDITOR */}
        <div className="h-full overflow-hidden">
          <PaperEditor
            initialContent={contentJson}
            onChange={handleEditorChange}
            onInsertAsset={() => setIsAssetModalOpen(true)}
          />
        </div>

        {/* RIGHT: PDF PREVIEW & LATEX EXPLORER */}
        <div className="h-full overflow-hidden border-t lg:border-t-0 lg:border-l border-zinc-800">
          <PdfPreviewPane
            pdfUrl={pdfUrl}
            latexCode={latexCode}
            isCompiling={isCompiling}
            onCompile={() => handleCompile()}
            paperTitle={title}
            paperId={paperId}
            compileLogs={compileLogs}
          />
        </div>
      </div>

      {/* ASSET INSERTION MODAL */}
      <AssetPickerModal
        workspaceId={workspaceId}
        isOpen={isAssetModalOpen}
        onClose={() => setIsAssetModalOpen(false)}
        onSelectAsset={(url, name) => {
          // Trigger figure insertion
          const current = latestJsonRef.current || contentJson;
          const updatedContent = [
            ...(current?.content || []),
            {
              type: "image",
              attrs: { src: url, alt: name, title: `Figure: ${name}` },
            },
          ];
          const updatedDoc = { ...current, content: updatedContent };
          handleEditorChange(updatedDoc);
        }}
      />
    </div>
  );
}
