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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Paper, PaperTemplate } from "@/types";

export const PAPER_TEMPLATES: PaperTemplate[] = [
  {
    id: "standard-preprint",
    name: "Academic Preprint",
    description: "Clean single-column research paper with geometry margins, hyperref, and microtype.",
    category: "academic",
  },
  {
    id: "ieee-conference",
    name: "IEEE Conference (Two-Column)",
    description: "Standard IEEEtran format with double columns for computer science and engineering.",
    category: "conference",
  },
  {
    id: "acm-sigconf",
    name: "ACM Proceedings",
    description: "ACM SIGCONF format suited for computational research and HCI publications.",
    category: "conference",
  },
  {
    id: "nature-letter",
    name: "Nature Letter Format",
    description: "High-density single-column format with compact abstracts and numbered reference lists.",
    category: "journal",
  },
];

export async function getWorkspacePapers(
  workspaceId: string
): Promise<Paper[]> {
  const q = query(
    collection(db, "papers"),
    where("workspaceId", "==", workspaceId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as Paper)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getPaper(paperId: string): Promise<Paper | null> {
  const snap = await getDoc(doc(db, "papers", paperId));
  if (!snap.exists()) return null;
  return snap.data() as Paper;
}

export async function createPaper(
  workspaceId: string,
  title: string,
  templateId: string,
  createdBy: string
): Promise<Paper> {
  const paperRef = doc(collection(db, "papers"));
  const now = Date.now();

  const initialDocument = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: title }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            marks: [{ type: "bold" }],
            text: "Abstract: ",
          },
          {
            type: "text",
            text: "Write your research paper abstract here. Antigravity and Texy will automatically compile this into publication-quality LaTeX without you having to write raw LaTeX code.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "1. Introduction" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Writing research papers in collaborative environments has traditionally required navigating complex LaTeX toolchains or clunky sync engines. This platform bridges modern rich-text collaborative editing with deterministic, reproducible LaTeX serialization.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "2. Methods and Formulation" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Consider an objective function parameterized by weight vector w. We can define our loss function mathematically:",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            marks: [{ type: "code" }],
            text: "L(\\theta) = \\frac{1}{N} \\sum_{i=1}^N \\ell(f(x_i; \\theta), y_i) + \\lambda ||\\theta||^2",
          },
        ],
      },
    ],
  };

  const paper: Paper = {
    id: paperRef.id,
    workspaceId,
    title: title.trim(),
    templateId,
    contentJson: initialDocument,
    latexCode: "",
    createdBy,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(paperRef, paper);
  return paper;
}

export async function updatePaperContent(
  paperId: string,
  contentJson: any,
  latexCode: string
): Promise<void> {
  const paperRef = doc(db, "papers", paperId);
  await updateDoc(paperRef, {
    contentJson,
    latexCode,
    updatedAt: Date.now(),
  });
}

export async function updatePaperPdf(
  paperId: string,
  pdfUrl: string
): Promise<void> {
  const paperRef = doc(db, "papers", paperId);
  await updateDoc(paperRef, {
    pdfUrl,
    lastCompiledAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export async function deletePaper(paperId: string): Promise<void> {
  await deleteDoc(doc(db, "papers", paperId));
}
