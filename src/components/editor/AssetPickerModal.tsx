"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getAllWorkspaceFiles, uploadAndSaveAsset } from "@/lib/assets";
import { AssetFile } from "@/types";
import { ImageIcon, Upload, Loader2, X } from "lucide-react";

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
  const { user } = useAuth();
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
      const images = files.filter(
        (f) =>
          f.mimeType?.startsWith("image/") ||
          f.name.match(/\.(png|jpe?g|svg|webp|gif|heic)$/i)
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
      const savedAsset = await uploadAndSaveAsset(
        workspaceId,
        file,
        null,
        user?.uid || "author"
      );
      await loadAssets();
      onSelectAsset(savedAsset.url, file.name);
      onClose();
    } catch (err: any) {
      alert("Failed to upload: " + err.message);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-2xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <ImageIcon className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Insert Figure Asset</h3>
              <p className="text-xs text-slate-500">
                Select an image from this workspace or upload a new publication figure.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 flex items-center justify-between">
          <label className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer shadow-sm transition active:scale-[0.98]">
            <Upload className="h-3.5 w-3.5" />
            <span>{isUploading ? "Uploading..." : "Upload New Figure"}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
              disabled={isUploading}
            />
          </label>
          <span className="text-xs font-mono text-slate-400">
            {assets.length} figure{assets.length === 1 ? "" : "s"} available
          </span>
        </div>

        <div className="flex-1 overflow-y-auto min-h-[240px] pr-1">
          {loading ? (
            <div className="h-full flex items-center justify-center py-14">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : assets.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-14 text-center bg-white border border-slate-200 rounded-xl border-dashed">
              <ImageIcon className="h-8 w-8 text-zinc-600 mb-2" />
              <p className="text-xs font-semibold text-slate-700">No figures in workspace</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Upload a figure above or drag one into the Shared Assets section.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  onClick={() => {
                    onSelectAsset(asset.url, asset.name);
                    onClose();
                  }}
                  className="group relative cursor-pointer bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg p-2 flex flex-col items-center"
                >
                  <div className="h-24 w-full flex items-center justify-center overflow-hidden rounded bg-white p-1">
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <p className="text-[11px] text-slate-700 font-medium truncate w-full mt-1.5 text-center">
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
