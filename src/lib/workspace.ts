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
import { getAllWorkspaceFiles } from "@/lib/assets";
import {
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceInvite,
  UserProfile,
} from "@/types";

export interface WorkspaceWithStats extends Workspace {
  papersCount: number;
  assetsCount: number;
  membersCount: number;
  myRole: WorkspaceRole;
}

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
    const workspacesMap = new Map<string, Workspace>();

    // 1. Direct query: Workspaces owned by user (never requires collectionGroup index)
    try {
      const ownerQuery = query(
        collection(db, "workspaces"),
        where("ownerId", "==", uid)
      );
      const ownerSnap = await getDocs(ownerQuery);
      ownerSnap.docs.forEach((d) => {
        workspacesMap.set(d.id, d.data() as Workspace);
      });
    } catch (ownerErr) {
      console.warn("Direct owner query error:", ownerErr);
    }

    // 2. Query membership subcollections across all workspaces (requires collectionGroup index for full collaborator access)
    try {
      const membersQuery = query(
        collectionGroup(db, "members"),
        where("uid", "==", uid)
      );
      const snap = await getDocs(membersQuery);
      for (const docSnap of snap.docs) {
        const parts = docSnap.ref.path.split("/");
        const wsId = parts[1];
        if (wsId && !workspacesMap.has(wsId)) {
          const wsDoc = await getDoc(doc(db, "workspaces", wsId));
          if (wsDoc.exists()) {
            workspacesMap.set(wsId, wsDoc.data() as Workspace);
          }
        }
      }
    } catch (indexErr: any) {
      // Gracefully catch index requirement error so app continues functioning
      console.warn(
        "Firestore collectionGroup('members') index pending. Falling back to owned workspaces.",
        indexErr.message
      );
    }

    const list = Array.from(workspacesMap.values());
    return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (err) {
    console.error("Error fetching user workspaces:", err);
    return [];
  }
}

export async function getUserWorkspacesWithStats(
  uid: string
): Promise<WorkspaceWithStats[]> {
  const workspaces = await getUserWorkspaces(uid);
  const results = await Promise.all(
    workspaces.map(async (ws) => {
      try {
        const [papersSnap, assets, members] = await Promise.all([
          getDocs(query(collection(db, "papers"), where("workspaceId", "==", ws.id))).catch(
            () => ({ size: 0 })
          ),
          getAllWorkspaceFiles(ws.id).catch(() => []),
          getWorkspaceMembers(ws.id).catch(() => []),
        ]);
        const me = (members as WorkspaceMember[]).find((m) => m.uid === uid);
        const myRole: WorkspaceRole =
          ws.ownerId === uid
            ? "OWNER"
            : (me?.role as WorkspaceRole) || "EDITOR";

        return {
          ...ws,
          papersCount: (papersSnap as any).size || 0,
          assetsCount: assets.length || 0,
          membersCount: Math.max((members as WorkspaceMember[]).length || 0, 1),
          myRole,
        };
      } catch {
        return {
          ...ws,
          papersCount: 0,
          assetsCount: 0,
          membersCount: 1,
          myRole: (ws.ownerId === uid ? "OWNER" : "EDITOR") as WorkspaceRole,
        };
      }
    })
  );
  return results;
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

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  // 1. Delete all papers (and their files subcollections) belonging to this workspace
  const papersQuery = query(collection(db, "papers"), where("workspaceId", "==", workspaceId));
  const papersSnap = await getDocs(papersQuery);
  const paperDeletions = papersSnap.docs.map(async (docSnap) => {
    const subFilesSnap = await getDocs(collection(db, `papers/${docSnap.id}/files`));
    await Promise.all(
      subFilesSnap.docs.map((sf) =>
        deleteDoc(doc(db, `papers/${docSnap.id}/files`, sf.id))
      )
    );
    await deleteDoc(doc(db, "papers", docSnap.id));
  });

  // 2. Delete all asset files belonging to this workspace
  const filesQuery = query(collection(db, "files"), where("workspaceId", "==", workspaceId));
  const filesSnap = await getDocs(filesQuery);
  const fileDeletions = filesSnap.docs.map((docSnap) =>
    deleteDoc(doc(db, "files", docSnap.id))
  );

  // 3. Delete all asset folders belonging to this workspace
  const foldersQuery = query(collection(db, "folders"), where("workspaceId", "==", workspaceId));
  const foldersSnap = await getDocs(foldersQuery);
  const folderDeletions = foldersSnap.docs.map((docSnap) =>
    deleteDoc(doc(db, "folders", docSnap.id))
  );

  // 4. Delete all members in subcollection
  const membersQuery = collection(db, `workspaces/${workspaceId}/members`);
  const membersSnap = await getDocs(membersQuery);
  const memberDeletions = membersSnap.docs.map((docSnap) =>
    deleteDoc(doc(db, `workspaces/${workspaceId}/members`, docSnap.id))
  );

  // 5. Delete all pending invites
  const invitesQuery = query(collection(db, "invites"), where("workspaceId", "==", workspaceId));
  const invitesSnap = await getDocs(invitesQuery);
  const inviteDeletions = invitesSnap.docs.map((docSnap) =>
    deleteDoc(doc(db, "invites", docSnap.id))
  );

  await Promise.all([
    ...paperDeletions,
    ...fileDeletions,
    ...folderDeletions,
    ...memberDeletions,
    ...inviteDeletions,
  ]);

  // 6. Delete the workspace document itself
  await deleteDoc(doc(db, "workspaces", workspaceId));
}
