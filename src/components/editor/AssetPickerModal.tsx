"use client";

import React, { useState, useEffect } from "react";
import { getAllWorkspaceFiles } from "@/lib/assets";
import { AssetFile } from "@/types";
import { ImageIcon, Upload, Loader2, X, Plus } from "lucide-react";

interface AssetPickerModalProps {
  workspaceId: string;
  isOpen: boolean;
  onClose: () => void;
  onSelectAsset: (assetUrl: string, assetName: string) => void;
}

export function AssetPickerModal({
  workspaceId,
  isOpen,
  onClose,
  onSelectAsset,
}: AssetPickerModalProps) {
  const [assets, setAssets] = useState<AssetFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadAssets();
    }
  }, [isOpen, workspaceId]);

  const loadAssets = async () => {
    setLoading(true);
    try {
      const files = await getAllWorkspaceFiles(workspaceId);
      // Filter for image assets
      const images = files.filter(
        (f) =>
          f.mimeType.startsWith("image/") ||
          f.name.match(/\.(png|jpe?g|svg|webp)$/i)
      );
      setAssets(images);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("workspaceId", workspaceId);

      const res = await fetch("/api/assets/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      await loadAssets();
      onSelectAsset(data.file.url, file.name);
      onClose();
    } catch (err: any) {
      alert("Failed to upload: " + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-xl w-full p-6 shadow-2xl flex flex-col max-h-[80vh]">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div>
            <h3 className="text-sm font-semibold text-white">Insert Figure Asset</h3>
            <p className="text-xs text-zinc-400">
              Select an image from this workspace or upload a new figure.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 flex items-center justify-between">
          <label className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium cursor-pointer shadow-md shadow-indigo-600/30 transition">
            <Upload className="h-3.5 w-3.5" />
            {isUploading ? "Uploading..." : "Upload New Figure"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
              disabled={isUploading}
            />
          </label>
          <span className="text-xs text-zinc-500">
            {assets.length} figure{assets.length === 1 ? "" : "s"} available
          </span>
        </div>

        <div className="flex-1 overflow-y-auto min-h-[220px]">
          {loading ? (
            <div className="h-full flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : assets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-12 text-center text-zinc-500">
              <ImageIcon className="h-10 w-10 text-zinc-700 mb-2" />
              <p className="text-xs font-medium text-zinc-400">No figures in workspace</p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Upload a figure above or add one in the Assets section.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  onClick={() => {
                    onSelectAsset(asset.url, asset.name);
                    onClose();
                  }}
                  className="group relative cursor-pointer border border-zinc-800 hover:border-indigo-500 rounded-lg overflow-hidden bg-zinc-950 p-2 transition flex flex-col items-center"
                >
                  <div className="h-24 w-full flex items-center justify-center overflow-hidden rounded bg-zinc-900">
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <p className="text-[11px] text-zinc-300 font-medium truncate w-full mt-2 text-center">
                    {asset.name}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
