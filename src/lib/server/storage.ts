import crypto from "crypto";
import fs from "fs";
import path from "path";

export interface StoredObjectMeta {
  key: string;
  size: number;
  lastModified: number;
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "texy-storage";

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey, bucket };
}

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    publicUrl,
    host: `${accountId}.r2.cloudflarestorage.com`,
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function getSigningKey(secretKey: string, dateStamp: string, region = "auto", service = "s3"): Buffer {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

function encodeS3Key(key: string): string {
  return key
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

async function signedR2Fetch(
  method: "GET" | "PUT" | "DELETE",
  canonicalUri: string,
  canonicalQuery: string,
  body?: Buffer,
  contentType?: string
): Promise<Response> {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error("Cloudflare R2 is not configured.");
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body || Buffer.alloc(0));

  const headers: Record<string, string> = {
    host: cfg.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) {
    headers["content-type"] = contentType;
  }

  const sortedHeaderKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${headers[k]}\n`)
    .join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp);
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `https://${cfg.host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ""}`;
  return fetch(url, {
    method,
    headers: {
      ...headers,
      Authorization: authorization,
    },
    body: body ? new Uint8Array(body) : undefined,
    cache: "no-store",
  });
}

function getLocalFallbackPath(key: string): string {
  const cleanKey = key.replace(/^\/+/, "").replace(/\.\./g, "");
  return path.join(process.cwd(), "public", cleanKey);
}

/**
 * Returns the browser-accessible URL for a stored object key.
 * Uses R2_PUBLIC_URL if configured, otherwise /api/storage?key=...
 */
export function getStoragePublicUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  const cfg = getR2Config();
  if (cfg?.publicUrl) {
    return `${cfg.publicUrl}/${encodeS3Key(cleanKey)}`;
  }
  return `/api/storage?key=${encodeURIComponent(cleanKey)}`;
}

/**
 * Extracts the canonical storage key from either a /api/storage?key=... URL,
 * an R2_PUBLIC_URL, or a legacy /uploads/... or /pdfs/... URL.
 */
export function extractStorageKeyFromUrl(urlOrPath: string): string | null {
  if (!urlOrPath) return null;
  const trimmed = urlOrPath.trim();

  if (trimmed.startsWith("/api/storage")) {
    try {
      const parsed = new URL(trimmed, "http://localhost");
      return parsed.searchParams.get("key");
    } catch {
      return null;
    }
  }

  const cfg = getR2Config();
  if (cfg?.publicUrl && trimmed.startsWith(cfg.publicUrl)) {
    return decodeURIComponent(
      trimmed.slice(cfg.publicUrl.length).replace(/^\/+/, "").split("?")[0]
    );
  }

  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/pdfs/")) {
    return trimmed.replace(/^\/+/, "").split("?")[0];
  }

  return null;
}

export async function putObject(
  key: string,
  data: Buffer,
  contentType = "application/octet-stream"
): Promise<string> {
  const cleanKey = key.replace(/^\/+/, "");

  const sb = getSupabaseConfig();
  if (sb) {
    const res = await fetch(
      `${sb.url}/storage/v1/object/${encodeURIComponent(sb.bucket)}/${encodeS3Key(cleanKey)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sb.serviceRoleKey}`,
          apikey: sb.serviceRoleKey,
          "Content-Type": contentType,
          "x-upsert": "true",
        },
        body: new Uint8Array(data),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
    }
    return getStoragePublicUrl(cleanKey);
  }

  const cfg = getR2Config();

  if (cfg) {
    const canonicalUri = `/${cfg.bucket}/${encodeS3Key(cleanKey)}`;
    const res = await signedR2Fetch("PUT", canonicalUri, "", data, contentType);
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`R2 upload failed (${res.status}): ${errText}`);
    }
    return getStoragePublicUrl(cleanKey);
  }

  // Local disk fallback when R2 env vars are not set
  const localPath = getLocalFallbackPath(cleanKey);
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, data);
  return getStoragePublicUrl(cleanKey);
}

export async function getObject(key: string): Promise<Buffer | null> {
  const cleanKey = key.replace(/^\/+/, "");

  const sb = getSupabaseConfig();
  if (sb) {
    const res = await fetch(
      `${sb.url}/storage/v1/object/${encodeURIComponent(sb.bucket)}/${encodeS3Key(cleanKey)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${sb.serviceRoleKey}`,
          apikey: sb.serviceRoleKey,
        },
        cache: "no-store",
      }
    );
    if (res.ok) {
      const ab = await res.arrayBuffer();
      return Buffer.from(ab);
    }
    if (res.status !== 404 && res.status !== 400) {
      throw new Error(`Supabase Storage read failed (${res.status})`);
    }
    // Fall through to local disk fallback for legacy files created before Supabase was enabled
  }

  const cfg = getR2Config();

  if (cfg) {
    const canonicalUri = `/${cfg.bucket}/${encodeS3Key(cleanKey)}`;
    const res = await signedR2Fetch("GET", canonicalUri, "");
    if (res.ok) {
      const ab = await res.arrayBuffer();
      return Buffer.from(ab);
    }
    if (res.status !== 404) {
      throw new Error(`R2 read failed (${res.status})`);
    }
  }

  const localPath = getLocalFallbackPath(cleanKey);
  if (!fs.existsSync(localPath)) return null;
  return fs.readFileSync(localPath);
}

export async function deleteObject(key: string): Promise<void> {
  const cleanKey = key.replace(/^\/+/, "");

  const sb = getSupabaseConfig();
  if (sb) {
    await fetch(
      `${sb.url}/storage/v1/object/${encodeURIComponent(sb.bucket)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${sb.serviceRoleKey}`,
          apikey: sb.serviceRoleKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefixes: [cleanKey] }),
        cache: "no-store",
      }
    );
    return;
  }

  const cfg = getR2Config();

  if (cfg) {
    const canonicalUri = `/${cfg.bucket}/${encodeS3Key(cleanKey)}`;
    await signedR2Fetch("DELETE", canonicalUri, "");
    return;
  }

  const localPath = getLocalFallbackPath(cleanKey);
  if (fs.existsSync(localPath)) {
    fs.unlinkSync(localPath);
  }
}

export async function listObjects(prefix: string): Promise<StoredObjectMeta[]> {
  const cleanPrefix = prefix.replace(/^\/+/, "");

  const sb = getSupabaseConfig();
  if (sb) {
    // Split prefix into folder + optional filename prefix for Supabase /object/list
    const lastSlash = cleanPrefix.lastIndexOf("/");
    const folder = lastSlash >= 0 ? cleanPrefix.slice(0, lastSlash) : "";
    const search = lastSlash >= 0 ? cleanPrefix.slice(lastSlash + 1) : cleanPrefix;

    const res = await fetch(
      `${sb.url}/storage/v1/object/list/${encodeURIComponent(sb.bucket)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sb.serviceRoleKey}`,
          apikey: sb.serviceRoleKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prefix: folder,
          limit: 500,
          offset: 0,
          ...(search ? { search } : {}),
        }),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];

    return items
      .filter((it: any) => it?.id && it?.name)
      .map((it: any) => ({
        key: folder ? `${folder}/${it.name}` : it.name,
        size: Number(it.metadata?.size || 0),
        lastModified: it.updated_at ? Date.parse(it.updated_at) || Date.now() : Date.now(),
      }));
  }

  const cfg = getR2Config();

  if (cfg) {
    const canonicalUri = `/${cfg.bucket}`;
    const canonicalQuery = `list-type=2&prefix=${encodeURIComponent(cleanPrefix)}`;
    const res = await signedR2Fetch("GET", canonicalUri, canonicalQuery);
    if (!res.ok) return [];
    const xml = await res.text();

    const items: StoredObjectMeta[] = [];
    const contentsRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
    let match: RegExpExecArray | null;
    while ((match = contentsRegex.exec(xml)) !== null) {
      const block = match[1];
      const keyMatch = block.match(/<Key>([\s\S]*?)<\/Key>/);
      const sizeMatch = block.match(/<Size>(\d+)<\/Size>/);
      const dateMatch = block.match(/<LastModified>([\s\S]*?)<\/LastModified>/);
      if (keyMatch) {
        items.push({
          key: keyMatch[1],
          size: sizeMatch ? Number(sizeMatch[1]) : 0,
          lastModified: dateMatch ? Date.parse(dateMatch[1]) || Date.now() : Date.now(),
        });
      }
    }
    return items;
  }

  // Local disk fallback
  const baseDir = getLocalFallbackPath(cleanPrefix);
  if (!fs.existsSync(baseDir)) return [];

  const results: StoredObjectMeta[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const stat = fs.statSync(full);
        const rel = path
          .relative(path.join(process.cwd(), "public"), full)
          .replace(/\\/g, "/");
        results.push({
          key: rel,
          size: stat.size,
          lastModified: stat.mtimeMs,
        });
      }
    }
  };
  walk(baseDir);
  return results;
}
