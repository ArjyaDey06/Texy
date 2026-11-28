export type WorkspaceRole = "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Workspace {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceMember {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role: WorkspaceRole;
  joinedAt: number;
  invitedBy?: string;
}

export interface WorkspaceInvite {
  id: string;
  token: string;
  workspaceId: string;
  workspaceName: string;
  email: string;
  role: WorkspaceRole;
  invitedByUid: string;
  invitedByName: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  createdAt: number;
}

export interface AssetFolder {
  id: string;
  workspaceId: string;
  parentFolderId: string | null;
  name: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface AssetFile {
  id: string;
  workspaceId: string;
  folderId: string | null;
  name: string;
  url: string;
  storagePath: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectFile {
  id?: string;
  paperId?: string;
  workspaceId?: string;
  path: string;
  kind: "tex" | "bib" | "style" | "asset" | "other";
  content?: string;
  contentJson?: any;
  url?: string;
  editable?: boolean;
  isMain?: boolean;
  updatedAt?: number;
}

export interface Paper {
  id: string;
  workspaceId: string;
  title: string;
  templateId: string;
  contentJson?: any;
  latexCode?: string;
  mainFile?: string;
  projectBundleId?: string;
  projectFiles?: ProjectFile[];
  pdfUrl?: string;
  lastCompiledAt?: number;
  autoIndex?: boolean;
  useChapters?: boolean;
  customPreamble?: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface PaperTemplate {
  id: string;
  name: string;
  description: string;
  category: "academic" | "conference" | "journal" | "thesis" | "custom";
  previewImage?: string;
}

export interface CollaboratorPresence {
  uid: string;
  displayName: string;
  photoURL?: string;
  color: string;
  lastActive: number;
}
