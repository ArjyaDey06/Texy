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
    id: "thesis-report",
    name: "Thesis / Project Report (Chapters + TOC)",
    description:
      "Multi-chapter report with automatic Table of Contents, List of Figures, List of Tables, and Chapter/Sub-chapter numbering.",
    category: "thesis",
  },
  {
    id: "university-blackbook",
    name: "University Black Book Format",
    description:
      "Complete college project Black Book format with Title Page, Roman front-matter indexing (TOC, LOF, LOT), and Arabic chapter numbering.",
    category: "thesis",
  },
  {
    id: "standard-preprint",
    name: "Academic Preprint",
    description:
      "Clean single-column research paper with geometry margins, hyperref, and automatic section numbering.",
    category: "academic",
  },
  {
    id: "ieee-conference",
    name: "IEEE Conference (Two-Column)",
    description:
      "Standard IEEEtran format with double columns for computer science and engineering.",
    category: "conference",
  },
  {
    id: "acm-sigconf",
    name: "ACM Proceedings",
    description:
      "ACM SIGCONF format suited for computational research and HCI publications.",
    category: "conference",
  },
  {
    id: "nature-letter",
    name: "Nature Letter Format",
    description:
      "High-density single-column format with compact abstracts and numbered reference lists.",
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

  const isChapterTemplate =
    templateId === "thesis-report" || templateId === "university-blackbook";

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
            text: "Write your abstract here. Texy automatically builds your Table of Contents, List of Figures, List of Tables, and Chapter/Section numbering while generating publication-ready LaTeX behind the scenes.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: isChapterTemplate ? 1 : 2 },
        content: [{ type: "text", text: "Introduction" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Writing research papers and project reports in collaborative environments no longer requires writing raw LaTeX code. Type naturally here, click '+ New Chapter' to add chapters, and every section, figure, and table is indexed automatically with page numbers.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: isChapterTemplate ? 2 : 3 },
        content: [{ type: "text", text: "Problem Statement & Objectives" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Sub-chapters and subsections are automatically numbered (e.g., 1.1, 1.2) and added to the initial index pages.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: isChapterTemplate ? 1 : 2 },
        content: [{ type: "text", text: "Methodology & Formulation" }],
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
            text: "$$ L(\\theta) = \\frac{1}{N} \\sum_{i=1}^N \\ell(f(x_i; \\theta), y_i) + \\lambda ||\\theta||^2 $$",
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
    autoIndex: true,
    useChapters: isChapterTemplate,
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
  latexCode: string,
  extraFields?: {
    title?: string;
    templateId?: string;
    autoIndex?: boolean;
    useChapters?: boolean;
    customPreamble?: string;
    mainFile?: string;
    projectBundleId?: string;
    projectFiles?: any[];
  }
): Promise<void> {
  const paperRef = doc(db, "papers", paperId);
  // Strip undefined values so Firestore updateDoc never throws Unsupported field value: undefined
  const cleanExtra: Record<string, any> = {};
  if (extraFields) {
    for (const [k, v] of Object.entries(extraFields)) {
      if (v !== undefined) cleanExtra[k] = v;
    }
  }
  await updateDoc(paperRef, {
    contentJson: contentJson ?? null,
    latexCode: latexCode ?? "",
    ...cleanExtra,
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
  // Delete subcollection papers/{paperId}/files first (Firestore does not cascade-delete subcollections)
  const filesSnap = await getDocs(collection(db, `papers/${paperId}/files`));
  await Promise.all(
    filesSnap.docs.map((d) => deleteDoc(doc(db, `papers/${paperId}/files`, d.id)))
  );
  await deleteDoc(doc(db, "papers", paperId));
}
