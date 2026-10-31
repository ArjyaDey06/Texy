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
} from "@/lib/assets";
import { AssetFolder, AssetFile } from "@/types";
import { formatBytes, formatDate } from "@/lib/utils";
import {
  Folder,
  FolderPlus,
  Upload,
  File,
  ImageIcon,
  Trash2,
  Download,
  ChevronRight,
  ExternalLink,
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
        const formData = new FormData();
        formData.append("file", file);
        formData.append("workspaceId", workspaceId);
        if (currentFolderId) {
          formData.append("folderId", currentFolderId);
        }
        formData.append("uploadedBy", user.uid);

        const res = await fetch("/api/assets/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Upload failed");
        }
      }
      await loadAssets(currentFolderId);
    } catch (err: any) {
      alert("Failed to upload: " + err.message);
    } finally {
      setIsUploading(false);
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

  const handleDeleteFile = async (fileId: string, name: string) => {
    if (!confirm(`Delete file "${name}"?`)) return;
    try {
      await deleteFile(fileId);
      await loadAssets(currentFolderId);
    } catch (err: any) {
      alert("Failed to delete file: " + err.message);
    }
  };

  return (
    <AppShell>
      <div className="p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Shared Asset Library</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Store figures, datasets, SVGs, and research supplements for your papers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFolderModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition"
            >
              <FolderPlus className="h-4 w-4" />
              New Folder
            </button>

            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/30 cursor-pointer transition">
              <Upload className="h-4 w-4" />
              {isUploading ? "Uploading..." : "Upload Asset"}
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

        {/* BREADCRUMBS */}
        <div className="flex items-center gap-1.5 text-xs text-zinc-400 bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800">
          <button
            onClick={() => setCurrentFolderId(null)}
            className={`hover:text-white transition ${
              currentFolderId === null ? "text-indigo-400 font-semibold" : ""
            }`}
          >
            Assets Root
          </button>
          {folderPath.map((f, i) => (
            <React.Fragment key={f.id}>
              <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
              <button
                onClick={() => setCurrentFolderId(f.id)}
                className={`hover:text-white transition ${
                  i === folderPath.length - 1 ? "text-indigo-400 font-semibold" : ""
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
            <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Folders
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {folders.map((folder) => (
                <div
                  key={folder.id}
                  onClick={() => setCurrentFolderId(folder.id)}
                  className="group relative cursor-pointer p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 truncate">
                    <Folder className="h-4 w-4 text-amber-400 shrink-0" />
                    <span className="text-xs text-zinc-200 truncate font-medium">
                      {folder.name}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFolder(folder.id, folder.name);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-red-400 transition"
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
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
            Files & Figures
          </h3>

          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : files.length === 0 && folders.length === 0 ? (
            <div className="p-12 text-center border border-zinc-800/80 rounded-xl bg-zinc-900/20">
              <Upload className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
              <p className="text-sm font-medium text-zinc-300">This folder is empty</p>
              <p className="text-xs text-zinc-500 mt-1">
                Upload images, figures, SVGs or datasets using the upload button above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {files.map((file) => {
                const isImage =
                  file.mimeType.startsWith("image/") ||
                  file.name.match(/\.(png|jpe?g|svg|webp)$/i);

                return (
                  <div
                    key={file.id}
                    className="group relative p-3 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:border-indigo-500/50 transition flex flex-col justify-between"
                  >
                    <div className="h-28 w-full bg-zinc-950 rounded-lg overflow-hidden flex items-center justify-center border border-zinc-800/80 mb-2">
                      {isImage ? (
                        <img
                          src={file.url}
                          alt={file.name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <FileText className="h-10 w-10 text-zinc-600" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-medium text-zinc-200 truncate" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-[10px] text-zinc-500">{formatBytes(file.size)}</p>
                    </div>

                    <div className="mt-2 pt-2 border-t border-zinc-800/60 flex items-center justify-between text-xs">
                      <a
                        href={file.url}
                        download={file.name}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-400 hover:text-indigo-300 p-1"
                        title="Download file"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button
                        onClick={() => handleDeleteFile(file.id, file.name)}
                        className="text-zinc-500 hover:text-red-400 p-1"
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
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-sm w-full p-6 shadow-2xl">
              <h3 className="text-sm font-semibold text-white mb-3">Create Asset Folder</h3>
              <form onSubmit={handleCreateFolder} className="space-y-4">
                <input
                  type="text"
                  required
                  placeholder="e.g. Figures or Benchmark Data"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFolderModalOpen(false)}
                    className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newFolderName.trim()}
                    className="px-4 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium disabled:opacity-50"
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
