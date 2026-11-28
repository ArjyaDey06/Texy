import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { verifyFirebaseUser, isValidId } from "@/lib/server/auth";

const ALLOWED_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".pdf",
  ".eps",
  ".bib",
  ".csv",
  ".txt",
]);

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB per asset

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".svg":
      return "image/svg+xml";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".pdf":
      return "application/pdf";
    default:
      return "application/octet-stream";
  }
}

export async function GET(req: NextRequest) {
  try {
    const authResult = await verifyFirebaseUser(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get("workspaceId");

    if (!isValidId(workspaceId)) {
      return NextResponse.json({ error: "Valid workspaceId is required" }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", workspaceId);
    if (!fs.existsSync(uploadDir)) {
      return NextResponse.json({ success: true, files: [] });
    }

    const dirFiles = fs.readdirSync(uploadDir);
    const files = dirFiles.map((filename) => {
      const filePath = path.join(uploadDir, filename);
      const stat = fs.statSync(filePath);
      // Strip leading timestamp if present e.g. 1793718568966_badmosi.jpg -> badmosi.jpg
      const originalName = filename.replace(/^\d+_/, "");
      const publicUrl = `/uploads/${workspaceId}/${filename}`;

      return {
        id: filename,
        name: originalName,
        url: publicUrl,
        storagePath: filePath,
        mimeType: getMimeType(filename),
        size: stat.size,
        folderId: null,
        workspaceId,
        uploadedBy: "system",
        createdAt: stat.birthtimeMs || stat.mtimeMs,
        updatedAt: stat.mtimeMs,
      };
    });

    return NextResponse.json({
      success: true,
      files: files.sort((a, b) => b.createdAt - a.createdAt),
    });
  } catch (error: any) {
    console.error("Asset list error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to list assets" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authResult = await verifyFirebaseUser(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { searchParams } = new URL(req.url);
    const fileUrl = searchParams.get("url");

    if (!fileUrl) {
      return NextResponse.json({ error: "url is required" }, { status: 400 });
    }

    // Safety check: only delete from public/uploads/
    const normalized = path.normalize(fileUrl).replace(/^[/\\]+/, "");
    if (!normalized.startsWith("uploads" + path.sep) && !normalized.startsWith("uploads/")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const fullPath = path.join(process.cwd(), "public", normalized);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await verifyFirebaseUser(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const workspaceId = formData.get("workspaceId") as string | null;
    const folderId = formData.get("folderId") as string | null;

    if (!file || !isValidId(workspaceId)) {
      return NextResponse.json(
        { error: "File and valid workspaceId are required" },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `Unsupported file type (${ext || "unknown"}). Allowed: PNG, JPG, WEBP, GIF, PDF, EPS, BIB, CSV, TXT.` },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 25 MB limit" },
        { status: 413 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Save to public/uploads/[workspaceId]/
    const uploadDir = path.join(process.cwd(), "public", "uploads", workspaceId);
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const filePath = path.join(uploadDir, safeName);
    fs.writeFileSync(filePath, buffer);

    const publicUrl = `/uploads/${workspaceId}/${safeName}`;

    return NextResponse.json({
      success: true,
      file: {
        name: file.name,
        url: publicUrl,
        storagePath: `uploads/${workspaceId}/${safeName}`,
        mimeType: file.type || getMimeType(file.name),
        size: file.size,
        folderId: folderId || null,
        workspaceId,
        uploadedBy: authResult.user!.uid,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    });
  } catch (error: any) {
    console.error("Asset upload error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to upload asset" },
      { status: 500 }
    );
  }
}
