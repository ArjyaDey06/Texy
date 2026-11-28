import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { sanitizeRelativePath } from "@/lib/server/auth";
import { getObject } from "@/lib/server/storage";

function getMimeType(key: string): string {
  const ext = path.extname(key).toLowerCase();
  switch (ext) {
    case ".pdf":
      return "application/pdf";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".eps":
      return "application/postscript";
    case ".bib":
    case ".txt":
    case ".csv":
      return "text/plain; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

export async function GET(req: NextRequest) {
  try {
    const rawKey = req.nextUrl.searchParams.get("key");
    if (!rawKey) {
      return new NextResponse("Missing key", { status: 400 });
    }

    const safeKey = sanitizeRelativePath(rawKey);
    if (
      !safeKey ||
      (!safeKey.startsWith("uploads/") && !safeKey.startsWith("pdfs/"))
    ) {
      return new NextResponse("Invalid storage key", { status: 400 });
    }

    const data = await getObject(safeKey);
    if (!data) {
      return new NextResponse("Not found", { status: 404 });
    }

    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": getMimeType(safeKey),
        "Cache-Control": safeKey.startsWith("pdfs/")
          ? "no-store"
          : "public, max-age=31536000, immutable",
      },
    });
  } catch (err: any) {
    return new NextResponse(err?.message || "Storage read error", { status: 500 });
  }
}
