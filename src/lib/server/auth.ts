import { NextRequest, NextResponse } from "next/server";

export interface VerifiedUser {
  uid: string;
  email: string | null;
  idToken: string;
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidId(value: string | null | undefined): value is string {
  return Boolean(value && SAFE_ID_REGEX.test(value));
}

export function sanitizeRelativePath(relPath: string): string | null {
  const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    return null;
  }
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0) return null;
  for (const seg of segments) {
    if (seg === "." || seg === ".." || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(seg)) {
      return null;
    }
  }
  return segments.join("/");
}

/**
 * Verifies a Firebase ID token passed via Authorization: Bearer <token>
 * (or ?token= query param for browser download links) using Firebase Auth's
 * official accounts:lookup endpoint so it works without a service-account JSON.
 */
export async function verifyFirebaseUser(
  req: NextRequest
): Promise<{ user: VerifiedUser | null; errorResponse?: NextResponse }> {
  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const queryToken = req.nextUrl.searchParams.get("token");
  const idToken = bearerToken || queryToken;

  if (!idToken) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey || apiKey === "dummy") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Firebase API key is not configured on the server" },
        { status: 500 }
      ),
    };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { error: "Invalid or expired authentication token" },
          { status: 401 }
        ),
      };
    }

    const data = await res.json();
    const account = data?.users?.[0];
    if (!account?.localId) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { error: "Invalid authentication session" },
          { status: 401 }
        ),
      };
    }

    return {
      user: {
        uid: account.localId,
        email: account.email || null,
        idToken,
      },
    };
  } catch {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Failed to verify authentication token" },
        { status: 401 }
      ),
    };
  }
}

function fromFirestoreValue(val: any): any {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("booleanValue" in val) return val.booleanValue;
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ("mapValue" in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

/**
 * Fetches a Firestore document using the user's ID token so Firestore Security Rules
 * are enforced natively without needing a service-account JSON.
 */
export async function fetchFirestoreDocAsUser(
  collectionPath: string,
  docId: string,
  idToken: string
): Promise<Record<string, any> | null> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId || projectId === "dummy") return null;

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/${collectionPath}/${encodeURIComponent(docId)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: "no-store",
  });

  if (!res.ok) return null;
  const json = await res.json();
  if (!json?.fields) return null;

  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(json.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export async function fetchFirestoreSubcollectionAsUser(
  parentCollection: string,
  parentId: string,
  subcollection: string,
  idToken: string
): Promise<Record<string, any>[]> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId || projectId === "dummy") return [];

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/${parentCollection}/${encodeURIComponent(
    parentId
  )}/${subcollection}?pageSize=200`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: "no-store",
  });

  if (!res.ok) return [];
  const json = await res.json();
  const docs = Array.isArray(json?.documents) ? json.documents : [];
  return docs.map((d: any) => {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(d.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  });
}
