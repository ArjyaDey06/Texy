import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  collectionGroup,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceInvite,
  UserProfile,
} from "@/types";

export const PERMISSIONS = {
  OWNER: {
    canManageWorkspace: true,
    canDeleteWorkspace: true,
    canManageMembers: true,
    canAssignRoles: true,
    canCreatePaper: true,
    canEditPaper: true,
    canDeletePaper: true,
    canManageAssets: true,
  },
  ADMIN: {
    canManageWorkspace: true,
    canDeleteWorkspace: false,
    canManageMembers: true,
    canAssignRoles: true,
    canCreatePaper: true,
    canEditPaper: true,
    canDeletePaper: true,
    canManageAssets: true,
  },
  EDITOR: {
    canManageWorkspace: false,
    canDeleteWorkspace: false,
    canManageMembers: false,
    canAssignRoles: false,
    canCreatePaper: true,
    canEditPaper: true,
    canDeletePaper: false,
    canManageAssets: true,
  },
  VIEWER: {
    canManageWorkspace: false,
    canDeleteWorkspace: false,
    canManageMembers: false,
    canAssignRoles: false,
    canCreatePaper: false,
    canEditPaper: false,
    canDeletePaper: false,
    canManageAssets: false,
  },
};

export function hasPermission(
  role: WorkspaceRole | null | undefined,
  action: keyof typeof PERMISSIONS.OWNER
): boolean {
  if (!role) return false;
  return !!PERMISSIONS[role]?.[action];
}

export async function createWorkspace(
  name: string,
  description: string,
  ownerUid: string,
  ownerProfile: UserProfile | null
): Promise<Workspace> {
  const workspaceRef = doc(collection(db, "workspaces"));
  const now = Date.now();
  const workspace: Workspace = {
    id: workspaceRef.id,
    name,
    description,
    ownerId: ownerUid,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(workspaceRef, workspace);

  // Add owner as a member
  const memberRef = doc(db, `workspaces/${workspaceRef.id}/members`, ownerUid);
  const member: WorkspaceMember = {
    uid: ownerUid,
    email: ownerProfile?.email || null,
    displayName: ownerProfile?.displayName || "Workspace Owner",
    photoURL: ownerProfile?.photoURL || null,
    role: "OWNER",
    joinedAt: now,
  };
  await setDoc(memberRef, member);

  return workspace;
}

export async function getUserWorkspaces(uid: string): Promise<Workspace[]> {
  try {
    // Query membership collection group
    const membersQuery = query(
      collectionGroup(db, "members"),
      where("uid", "==", uid)
    );
    const snap = await getDocs(membersQuery);
    const workspaceIds = snap.docs.map((docSnap) => {
      // Doc path is workspaces/{workspaceId}/members/{uid}
      const parts = docSnap.ref.path.split("/");
      return parts[1];
    });

    const uniqueIds = Array.from(new Set(workspaceIds));
    const workspaces: Workspace[] = [];

    for (const wsId of uniqueIds) {
      const wsDoc = await getDoc(doc(db, "workspaces", wsId));
      if (wsDoc.exists()) {
        workspaces.push(wsDoc.data() as Workspace);
      }
    }

    return workspaces.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.error("Error fetching user workspaces:", err);
    return [];
  }
}

export async function getWorkspace(
  workspaceId: string
): Promise<Workspace | null> {
  const wsDoc = await getDoc(doc(db, "workspaces", workspaceId));
  if (!wsDoc.exists()) return null;
  return wsDoc.data() as Workspace;
}

export async function getWorkspaceMembers(
  workspaceId: string
): Promise<WorkspaceMember[]> {
  const membersRef = collection(db, `workspaces/${workspaceId}/members`);
  const snap = await getDocs(membersRef);
  return snap.docs.map((d) => d.data() as WorkspaceMember);
}

export async function updateMemberRole(
  workspaceId: string,
  memberUid: string,
  newRole: WorkspaceRole
): Promise<void> {
  const memberRef = doc(db, `workspaces/${workspaceId}/members`, memberUid);
  await updateDoc(memberRef, { role: newRole });
}

export async function removeMember(
  workspaceId: string,
  memberUid: string
): Promise<void> {
  const memberRef = doc(db, `workspaces/${workspaceId}/members`, memberUid);
  await deleteDoc(memberRef);
}

export async function createInvite(
  workspaceId: string,
  workspaceName: string,
  email: string,
  role: WorkspaceRole,
  inviterUid: string,
  inviterName: string
): Promise<WorkspaceInvite> {
  const inviteRef = doc(collection(db, "invites"));
  // Unique shareable token
  const token = Math.random().toString(36).substring(2) + Date.now().toString(36);
  const invite: WorkspaceInvite = {
    id: inviteRef.id,
    token,
    workspaceId,
    workspaceName,
    email: email.trim().toLowerCase(),
    role,
    invitedByUid: inviterUid,
    invitedByName: inviterName,
    status: "PENDING",
    createdAt: Date.now(),
  };

  await setDoc(inviteRef, invite);
  return invite;
}

export async function getInviteByToken(
  token: string
): Promise<WorkspaceInvite | null> {
  const q = query(
    collection(db, "invites"),
    where("token", "==", token),
    where("status", "==", "PENDING")
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return snap.docs[0].data() as WorkspaceInvite;
}

export async function acceptInvite(
  token: string,
  user: { uid: string; email: string | null; displayName: string | null; photoURL: string | null }
): Promise<WorkspaceInvite> {
  const invite = await getInviteByToken(token);
  if (!invite) throw new Error("Invite not found or expired");

  // Add member to workspace
  const memberRef = doc(db, `workspaces/${invite.workspaceId}/members`, user.uid);
  const member: WorkspaceMember = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || user.email?.split("@")[0] || "Collaborator",
    photoURL: user.photoURL,
    role: invite.role,
    joinedAt: Date.now(),
    invitedBy: invite.invitedByUid,
  };
  await setDoc(memberRef, member);

  // Mark invite accepted
  await updateDoc(doc(db, "invites", invite.id), {
    status: "ACCEPTED",
  });

  return invite;
}
