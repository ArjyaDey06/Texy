import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { authFetch } from "@/lib/authFetch";
import { AssetFolder, AssetFile } from "@/types";

export async function getWorkspaceFolders(
  workspaceId: string
): Promise<AssetFolder[]> {
  const q = query(
    collection(db, "folders"),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as AssetFolder)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createFolder(
  workspaceId: string,
  name: string,
  parentFolderId: string | null,
  createdBy: string
): Promise<AssetFolder> {
  const folderRef = doc(collection(db, "folders"));
  const now = Date.now();
  const folder: AssetFolder = {
    id: folderRef.id,
    workspaceId,
    parentFolderId,
    name: name.trim(),
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(folderRef, folder);
  return folder;
}

export async function deleteFolder(folderId: string): Promise<void> {
  await deleteDoc(doc(db, "folders", folderId));
}

export async function uploadAndSaveAsset(
  workspaceId: string,
  file: File,
  folderId: string | null = null,
  userId: string
): Promise<AssetFile> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("workspaceId", workspaceId);
  if (folderId) formData.append("folderId", folderId);
  formData.append("uploadedBy", userId);

  const res = await authFetch("/api/assets/upload", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Upload failed");
  }

  // Create record in Firestore collection("files")
  const fileRef = doc(collection(db, "files"));
  const assetRecord: AssetFile = {
    id: fileRef.id,
    workspaceId,
    folderId: folderId || null,
    name: file.name,
    url: data.file.url,
    storagePath: data.file.storagePath,
    mimeType: file.type || data.file.mimeType || "application/octet-stream",
    size: file.size,
    uploadedBy: userId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  await setDoc(fileRef, assetRecord);
  return assetRecord;
}

export async function saveExtractedAssetsToDb(
  workspaceId: string,
  extractedAssets: Array<{
    name: string;
    url: string;
    storagePath: string;
    mimeType: string;
    size: number;
  }>,
  userId: string
): Promise<void> {
  if (!extractedAssets || extractedAssets.length === 0) return;
  const now = Date.now();
  await Promise.all(
    extractedAssets.map(async (item) => {
      const fileRef = doc(collection(db, "files"));
      const assetRecord: AssetFile = {
        id: fileRef.id,
        workspaceId,
        folderId: null,
        name: item.name,
        url: item.url,
        storagePath: item.storagePath,
        mimeType: item.mimeType || "image/jpeg",
        size: item.size || 0,
        uploadedBy: userId,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(fileRef, assetRecord);
    })
  );
}

export async function getWorkspaceFiles(
  workspaceId: string,
  folderId: string | null = null
): Promise<AssetFile[]> {
  try {
    let q;
    if (folderId) {
      q = query(
        collection(db, "files"),
        where("workspaceId", "==", workspaceId),
        where("folderId", "==", folderId)
      );
    } else {
      q = query(
        collection(db, "files"),
        where("workspaceId", "==", workspaceId),
        where("folderId", "==", null)
      );
    }
    const snap = await getDocs(q);
    const dbFiles = snap.docs.map((d) => d.data() as AssetFile);

    // If root folder, also merge disk files to ensure zero lost uploads
    if (!folderId && typeof window !== "undefined") {
      try {
        const res = await fetch(`/api/assets/upload?workspaceId=${workspaceId}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.files)) {
          const existingUrls = new Set(dbFiles.map((f) => f.url));
          for (const diskFile of data.files) {
            if (!existingUrls.has(diskFile.url)) {
              dbFiles.push(diskFile);
            }
          }
        }
      } catch (diskErr) {
        // Non-blocking
      }
    }

    return dbFiles.sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    console.error("Error fetching workspace files:", err);
    return [];
  }
}

export async function getAllWorkspaceFiles(
  workspaceId: string
): Promise<AssetFile[]> {
  try {
    const q = query(
      collection(db, "files"),
      where("workspaceId", "==", workspaceId)
    );
    const snap = await getDocs(q);
    const dbFiles = snap.docs.map((d) => d.data() as AssetFile);

    // Also merge disk uploads to ensure immediately uploaded assets appear
    if (typeof window !== "undefined") {
      try {
        const res = await authFetch(`/api/assets/upload?workspaceId=${workspaceId}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.files)) {
          const existingUrls = new Set(dbFiles.map((f) => f.url));
          for (const diskFile of data.files) {
            if (!existingUrls.has(diskFile.url)) {
              dbFiles.push(diskFile);
            }
          }
        }
      } catch (e) {
        // Non-blocking
      }
    }

    return dbFiles.sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    console.error("Error fetching all workspace files:", err);
    return [];
  }
}

export async function deleteFile(fileId: string, fileUrl?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "files", fileId));
  } catch {}

  // Also remove from disk if fileUrl is supplied or if fileId is a filename
  if (typeof window !== "undefined") {
    const targetUrl = fileUrl || fileId;
    if (targetUrl) {
      try {
        await authFetch(`/api/assets/upload?url=${encodeURIComponent(targetUrl)}`, {
          method: "DELETE",
        });
      } catch {}
    }
  }
}
