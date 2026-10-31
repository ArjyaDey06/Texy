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

export async function getWorkspaceFiles(
  workspaceId: string,
  folderId: string | null = null
): Promise<AssetFile[]> {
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
  return snap.docs
    .map((d) => d.data() as AssetFile)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getAllWorkspaceFiles(
  workspaceId: string
): Promise<AssetFile[]> {
  const q = query(
    collection(db, "files"),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as AssetFile);
}

export async function deleteFile(fileId: string): Promise<void> {
  await deleteDoc(doc(db, "files", fileId));
}
