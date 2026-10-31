import { NextRequest, NextResponse } from "next/server";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { serializeDocumentToLatex } from "@/lib/latex/serializer";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const paperId = searchParams.get("paperId");
    const downloadTex = searchParams.get("tex") === "true";

    if (!paperId) {
      return new NextResponse("paperId is required", { status: 400 });
    }

    const snap = await getDoc(doc(db, "papers", paperId));
    if (!snap.exists()) {
      return new NextResponse("Paper not found", { status: 404 });
    }

    const paper = snap.data();
    const latex =
      paper.latexCode ||
      serializeDocumentToLatex(paper.contentJson, {
        templateId: paper.templateId,
        title: paper.title,
      });

    if (downloadTex) {
      const fileName = `${paper.title.replace(/[^a-zA-Z0-9_-]/g, "_") || "paper"}.tex`;
      return new NextResponse(latex, {
        headers: {
          "Content-Type": "application/x-tex",
          "Content-Disposition": `attachment; filename="${fileName}"`,
        },
      });
    }

    // Default download tex
    return new NextResponse(latex, {
      headers: {
        "Content-Type": "application/x-tex",
        "Content-Disposition": `attachment; filename="${paper.title || "paper"}.tex"`,
      },
    });
  } catch (err: any) {
    return new NextResponse(err.message, { status: 500 });
  }
}
