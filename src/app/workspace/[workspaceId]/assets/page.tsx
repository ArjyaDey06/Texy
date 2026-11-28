"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import {
  getWorkspaceFolders,
  getWorkspaceFiles,
  createFolder,
  deleteFolder,
  deleteFile,
  uploadAndSaveAsset,
} from "@/lib/assets";
import { AssetFolder, AssetFile } from "@/types";
import { formatBytes } from "@/lib/utils";
import {
  Folder,
  FolderPlus,
  Upload,
  Trash2,
  Download,
  ChevronRight,
  Loader2,
  FileText,
} from "lucide-react";

export default function WorkspaceAssetsPage() {
  const params = useParams();
  const workspaceId = params?.workspaceId as string;
  const { user } = useAuth();

  const [folders, setFolders] = useState<AssetFolder[]>([]);
  const [files, setFiles] = useState<AssetFile[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<AssetFolder[]>([]);
  const [loading, setLoading] = useState(true);

  // New folder modal
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (workspaceId) {
      loadAssets(currentFolderId);
    }
  }, [workspaceId, currentFolderId]);

  const loadAssets = async (folderId: string | null) => {
    setLoading(true);
    try {
      const [allFolders, folderFiles] = await Promise.all([
        getWorkspaceFolders(workspaceId),
        getWorkspaceFiles(workspaceId, folderId),
      ]);
      setFolders(allFolders.filter((f) => f.parentFolderId === folderId));
      setFiles(folderFiles);

      // Build breadcrumbs
      const path: AssetFolder[] = [];
      let cur = allFolders.find((f) => f.id === folderId);
      while (cur) {
        path.unshift(cur);
        cur = allFolders.find((f) => f.id === cur?.parentFolderId);
      }
      setFolderPath(path);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newFolderName.trim()) return;

    try {
      await createFolder(
        workspaceId,
        newFolderName.trim(),
        currentFolderId,
        user.uid
      );
      setIsFolderModalOpen(false);
      setNewFolderName("");
      await loadAssets(currentFolderId);
    } catch (err: any) {
      alert("Failed to create folder: " + err.message);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles || uploadedFiles.length === 0 || !user) return;

    setIsUploading(true);
    try {
      for (let i = 0; i < uploadedFiles.length; i++) {
        const file = uploadedFiles[i];
        await uploadAndSaveAsset(workspaceId, file, currentFolderId, user.uid);
      }
      await loadAssets(currentFolderId);
    } catch (err: any) {
      alert("Failed to upload: " + err.message);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleDeleteFolder = async (folderId: string, name: string) => {
    if (!confirm(`Delete folder "${name}"?`)) return;
    try {
      await deleteFolder(folderId);
      await loadAssets(currentFolderId);
    } catch (err: any) {
      alert("Failed to delete folder: " + err.message);
    }
  };

  const handleDeleteFile = async (fileId: string, name: string, fileUrl?: string) => {
    if (!confirm(`Delete file "${name}"?`)) return;
    try {
      await deleteFile(fileId, fileUrl);
      await loadAssets(currentFolderId);
    } catch (err: any) {
      alert("Failed to delete file: " + err.message);
    }
  };

  return (
    <AppShell>
      <div className="p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Shared Asset Library</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Store figures, diagrams, SVGs, datasets, and research supplements for your team.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFolderModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 text-xs font-semibold transition cursor-pointer"
            >
              <FolderPlus className="h-4 w-4 text-amber-600" />
              <span>New Folder</span>
            </button>

            <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm cursor-pointer transition active:scale-[0.98]">
              <Upload className="h-4 w-4" />
              <span>{isUploading ? "Uploading..." : "Upload Asset"}</span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
                disabled={isUploading}
              />
            </label>
          </div>
        </div>

        {/* BREADCRUMB PATH */}
        <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-white border border-slate-200 p-2.5 rounded-lg">
          <button
            onClick={() => setCurrentFolderId(null)}
            className={`hover:text-slate-900 transition cursor-pointer ${
              currentFolderId === null ? "text-slate-900 font-semibold" : ""
            }`}
          >
            Assets Root
          </button>
          {folderPath.map((f, i) => (
            <React.Fragment key={f.id}>
              <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
              <button
                onClick={() => setCurrentFolderId(f.id)}
                className={`hover:text-slate-900 transition cursor-pointer ${
                  i === folderPath.length - 1 ? "text-slate-900 font-semibold" : ""
                }`}
              >
                {f.name}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* FOLDERS GRID */}
        {folders.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
              Folders
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {folders.map((folder) => (
                <div
                  key={folder.id}
                  onClick={() => setCurrentFolderId(folder.id)}
                  className="group relative cursor-pointer p-3 rounded-lg bg-white border border-slate-200 hover:border-slate-300 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 truncate">
                    <Folder className="h-4 w-4 text-amber-600 shrink-0" />
                    <span className="text-xs text-slate-800 truncate font-semibold">
                      {folder.name}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFolder(folder.id, folder.name);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FILES GRID */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
            Files & Figures ({files.length})
          </h3>

          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : files.length === 0 && folders.length === 0 ? (
            <div className="p-12 text-center bg-white border border-slate-200 rounded-xl border-dashed">
              <Upload className="h-8 w-8 text-zinc-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">This directory is empty</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Upload figures, diagrams, SVGs, or benchmark datasets using the button above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {files.map((file) => {
                const isImage =
                  file.mimeType?.startsWith("image/") ||
                  file.name.match(/\.(png|jpe?g|svg|webp|gif|heic)$/i);

                return (
                  <div
                    key={file.id}
                    className="group relative p-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 flex flex-col justify-between"
                  >
                    <div className="h-28 w-full bg-white rounded-lg overflow-hidden flex items-center justify-center border border-slate-200 mb-2 p-1.5">
                      {isImage ? (
                        <img
                          src={file.url}
                          alt={file.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <FileText className="h-8 w-8 text-zinc-600" />
                      )}
                    </div>

                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-slate-800 truncate" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">{formatBytes(file.size)}</p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                      <a
                        href={file.url}
                        download={file.name}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-500 hover:text-slate-900 p-1 transition"
                        title="Download file"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button
                        onClick={() => handleDeleteFile(file.id, file.name, file.url)}
                        className="text-slate-400 hover:text-red-600 p-1 transition cursor-pointer"
                        title="Delete file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* NEW FOLDER MODAL */}
        {isFolderModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 shadow-2xl">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Create Asset Folder</h3>
              <form onSubmit={handleCreateFolder} className="space-y-4">
                <input
                  type="text"
                  required
                  placeholder="e.g. Benchmark Figures"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-zinc-500"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFolderModalOpen(false)}
                    className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newFolderName.trim()}
                    className="px-4 py-1.5 text-xs rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50"
                  >
                    Create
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
