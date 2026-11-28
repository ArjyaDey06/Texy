import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { ProjectFile } from "@/types";

/**
 * Deterministic, Firestore-safe document ID from a relative file path.
 */
export function toProjectFileDocId(filePath: string): string {
  const norm = filePath.replace(/\\/g, "/").replace(/^\/+/, "");
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const slug = norm
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 60);
  return `f_${(hash >>> 0).toString(36)}_${slug}`;
}

export async function getPaperFiles(paperId: string): Promise<ProjectFile[]> {
  const colRef = collection(db, `papers/${paperId}/files`);
  const snap = await getDocs(colRef);
  const list = snap.docs.map((d) => d.data() as ProjectFile);
  return list.sort((a, b) => {
    if (a.isMain && !b.isMain) return -1;
    if (!a.isMain && b.isMain) return 1;
    return a.path.localeCompare(b.path);
  });
}

export async function savePaperFile(
  paperId: string,
  workspaceId: string,
  file: ProjectFile
): Promise<ProjectFile> {
  const fileId = file.id || toProjectFileDocId(file.path);
  const now = Date.now();
  const payload: ProjectFile = {
    ...file,
    id: fileId,
    paperId,
    workspaceId,
    updatedAt: now,
  };
  await setDoc(doc(db, `papers/${paperId}/files`, fileId), payload);
  return payload;
}

export async function replaceAllPaperFiles(
  paperId: string,
  workspaceId: string,
  files: ProjectFile[]
): Promise<ProjectFile[]> {
  const colRef = collection(db, `papers/${paperId}/files`);
  const existingSnap = await getDocs(colRef);

  const batch = writeBatch(db);
  existingSnap.docs.forEach((d) => batch.delete(d.ref));

  const now = Date.now();
  const saved: ProjectFile[] = [];
  for (const file of files) {
    const fileId = toProjectFileDocId(file.path);
    const payload: Record<string, any> = {
      id: fileId,
      paperId,
      workspaceId,
      path: file.path,
      kind: file.kind,
      updatedAt: now,
    };
    if (file.content !== undefined) payload.content = file.content;
    if (file.contentJson !== undefined) payload.contentJson = file.contentJson;
    if (file.url !== undefined) payload.url = file.url;
    if (file.editable !== undefined) payload.editable = file.editable;
    if (file.isMain !== undefined) payload.isMain = file.isMain;

    batch.set(doc(db, `papers/${paperId}/files`, fileId), payload);
    saved.push(payload as ProjectFile);
  }

  await batch.commit();
  return saved.sort((a, b) => {
    if (a.isMain && !b.isMain) return -1;
    if (!a.isMain && b.isMain) return 1;
    return a.path.localeCompare(b.path);
  });
}

export async function deletePaperFile(
  paperId: string,
  fileId: string
): Promise<void> {
  await deleteDoc(doc(db, `papers/${paperId}/files`, fileId));
}
