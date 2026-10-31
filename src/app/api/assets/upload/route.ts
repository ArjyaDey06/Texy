import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const workspaceId = formData.get("workspaceId") as string | null;
    const folderId = formData.get("folderId") as string | null;
    const uploadedBy = formData.get("uploadedBy") as string | null;

    if (!file || !workspaceId) {
      return NextResponse.json(
        { error: "File and workspaceId are required" },
        { status: 400 }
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
        storagePath: filePath,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        folderId: folderId || null,
        workspaceId,
        uploadedBy: uploadedBy || "unknown",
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
