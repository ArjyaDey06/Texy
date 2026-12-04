"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import katex from "katex";
import {
  looksLikeMarkdown,
  parseAiMarkdownToTiptapNodes,
} from "@/lib/latex/pasteParser";
import { CitationNode, CrossRefNode } from "@/lib/latex/tiptapNodes";
import {
  parseBibtex,
  serializeBibEntry,
  formatShortCitationLabel,
  BibEntry,
} from "@/lib/latex/bibtex";
import type { ProjectFile } from "@/types";
import {
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Table as TableIcon,
  ImageIcon,
  Sigma,
  Undo,
  Redo,
  X,
  BookOpen,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  FileText,
  FolderTree,
  Code2,
  Eye,
  Sparkles,
  Quote as QuoteCiteIcon,
  Link2,
  Search,
} from "lucide-react";

interface PaperEditorProps {
  initialContent: any;
  onChange: (json: any) => void;
  readOnly?: boolean;
  onInsertAsset?: () => void;
  useChapters?: boolean;
  paperTitle?: string;
  externalUpdateVersion?: number;
  latexCode?: string;
  onLatexChange?: (newCode: string) => void;
  projectFiles?: ProjectFile[];
  activeFilePath?: string;
  openFilePaths?: string[];
  onSelectProjectFile?: (file: ProjectFile) => void;
  onCloseTab?: (filePath: string) => void;
  onAddBibEntry?: (rawBibEntry: string) => void;
}

interface OutlineHeadingItem {
  id: string;
  level: number;
  numberLabel: string;
  text: string;
  nodeIndex: number;
}

interface OutlineIndexItem {
  numberLabel: string;
  caption: string;
}

export function PaperEditor({
  initialContent,
  onChange,
  readOnly = false,
  onInsertAsset,
  useChapters = true,
  paperTitle = "",
  externalUpdateVersion = 0,
  latexCode = "",
  onLatexChange,
  projectFiles = [],
  activeFilePath,
  openFilePaths = [],
  onSelectProjectFile,
  onCloseTab,
  onAddBibEntry,
}: PaperEditorProps) {
  const [mathInput, setMathInput] = useState("");
  const [isMathModalOpen, setIsMathModalOpen] = useState(false);
  const [isDisplayMath, setIsDisplayMath] = useState(false);

  // Cite modal state
  const [isCiteModalOpen, setIsCiteModalOpen] = useState(false);
  const [citeSearch, setCiteSearch] = useState("");
  const [citeTab, setCiteTab] = useState<"pick" | "add">("pick");
  const [newBibTitle, setNewBibTitle] = useState("");
  const [newBibAuthor, setNewBibAuthor] = useState("");
  const [newBibYear, setNewBibYear] = useState(String(new Date().getFullYear()));
  const [newBibVenue, setNewBibVenue] = useState("");
  const [newBibUrl, setNewBibUrl] = useState("");
  const [newBibRaw, setNewBibRaw] = useState("");

  // Ref modal state
  const [isRefModalOpen, setIsRefModalOpen] = useState(false);

  // Overleaf-style Visual / Code mode & Left sidebar tab (Outline vs Files)
  const [editorMode, setEditorMode] = useState<"visual" | "code">("visual");
  const [sidebarTab, setSidebarTab] = useState<"outline" | "files">("outline");
  const [aiPasteNotice, setAiPasteNotice] = useState(false);

  // Chapter modal state
  const [isChapterModalOpen, setIsChapterModalOpen] = useState(false);
  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [newChapterFirstSub, setNewChapterFirstSub] = useState("");

  // Table with caption modal state
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [tableCaption, setTableCaption] = useState("");
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);

  // Sidebar outline toggle
  const [isOutlineOpen, setIsOutlineOpen] = useState(true);
  const [docSnapshot, setDocSnapshot] = useState<any>(initialContent);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Image.configure({
        inline: false,
        allowBase64: true,
      }),
      Placeholder.configure({
        placeholder:
          "Type normally here — Chapters, Sections, Figures, Tables & LaTeX are indexed automatically behind the scenes...",
      }),
      CitationNode,
      CrossRefNode,
    ],
    content: initialContent || {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Introduction" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Start writing your introduction..." }],
        },
      ],
    },
    editable: !readOnly,
    onUpdate: ({ editor }) => {
      const json = editor.getJSON();
      setDocSnapshot(json);
      onChange(json);
    },
    editorProps: {
      attributes: {
        class:
          "focus:outline-none min-h-[750px] p-8 md:p-12 font-serif text-slate-900",
      },
      handlePaste: (_view, event) => {
        const plain = event.clipboardData?.getData("text/plain") || "";
        const html = event.clipboardData?.getData("text/html") || "";
        // If user pastes Markdown / AI-formatted text (no rich HTML or markdown syntax present)
        if (plain && looksLikeMarkdown(plain) && (!html || !/<table|<h[1-3]/i.test(html))) {
          const parsedNodes = parseAiMarkdownToTiptapNodes(plain);
          if (parsedNodes.length > 0 && editor) {
            event.preventDefault();
            editor.chain().focus().insertContent(parsedNodes).run();
            setAiPasteNotice(true);
            setTimeout(() => setAiPasteNotice(false), 2500);
            return true;
          }
        }
        return false;
      },
    },
    immediatelyRender: false,
  });

  // Sync read-only state when workspace role resolves asynchronously
  useEffect(() => {
    if (editor) {
      editor.setEditable(!readOnly);
    }
  }, [editor, readOnly]);

  // Sync external updates (e.g. template import or asset picker insertion)
  useEffect(() => {
    if (editor && externalUpdateVersion > 0 && initialContent) {
      editor.commands.setContent(initialContent, false);
      setDocSnapshot(initialContent);
    }
  }, [externalUpdateVersion, editor, initialContent]);

  // Compute live hierarchical Chapter / Section / Figure / Table outline from docSnapshot
  const outlineData = useMemo(() => {
    const headings: OutlineHeadingItem[] = [];
    const figures: OutlineIndexItem[] = [];
    const tables: OutlineIndexItem[] = [];

    const nodes = docSnapshot?.content || [];
    let c1 = 0;
    let c2 = 0;
    let c3 = 0;
    let figIdx = 0;
    let tabIdx = 0;
    let inFrontMatterSection = false;

    const frontMatterRegex =
      /^(title\s*page|approval\s*sheet|approval\s*certificate|certificate|acknowledg(e)?ment(s)?|declaration|abstract|list\s*of\s*abbreviations|abbreviations|nomenclature|dedication)$/i;
    const backMatterRegex =
      /^(bibliography|references|appendices|appendix(\s*[a-z0-9\-:]+)?|publication(s)?)$/i;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];

      if (n.type === "heading") {
        const rawText = (n.content || [])
          .map((c: any) => c.text || "")
          .join("")
          .trim();
        if (!rawText) continue;

        const cleanText =
          rawText
            .replace(/^(?:chapter\s+\d+\s*[:.\-–—]?\s*)/i, "")
            .replace(/^\d+(?:\.\d+)*\.?\s+/, "")
            .trim() || rawText;

        // Skip top node if it's identical to the paper title and not a front-matter heading
        if (
          i === 0 &&
          n.attrs?.level === 1 &&
          paperTitle &&
          cleanText.toLowerCase() === paperTitle.toLowerCase() &&
          !frontMatterRegex.test(cleanText) &&
          !/^chapter\s+\d+/i.test(rawText)
        ) {
          continue;
        }

        const lvl = n.attrs?.level || 1;

        if (lvl === 1 && frontMatterRegex.test(cleanText)) {
          inFrontMatterSection = true;
          headings.push({
            id: `heading-${i}`,
            level: 1,
            numberLabel: "Front",
            text: cleanText,
            nodeIndex: i,
          });
          continue;
        }

        if (backMatterRegex.test(cleanText)) {
          inFrontMatterSection = false;
          headings.push({
            id: `heading-${i}`,
            level: lvl,
            numberLabel: "Back",
            text: cleanText,
            nodeIndex: i,
          });
          continue;
        }

        inFrontMatterSection = false;
        let numLabel = "";

        if (lvl === 1) {
          c1++;
          c2 = 0;
          c3 = 0;
          figIdx = 0;
          tabIdx = 0;
          numLabel = useChapters ? `Chapter ${c1}` : `${c1}.`;
        } else if (lvl === 2) {
          if (c1 === 0) c1 = 1;
          c2++;
          c3 = 0;
          numLabel = `${c1}.${c2}`;
        } else {
          if (c1 === 0) c1 = 1;
          if (c2 === 0) c2 = 1;
          c3++;
          numLabel = `${c1}.${c2}.${c3}`;
        }

        headings.push({
          id: `heading-${i}`,
          level: lvl,
          numberLabel: numLabel,
          text: cleanText,
          nodeIndex: i,
        });
      } else if (n.type === "image" && !inFrontMatterSection) {
        figIdx++;
        const chapPrefix = useChapters && c1 > 0 ? `${c1}.${figIdx}` : `${figIdx}`;
        const rawCap = (n.attrs?.title || n.attrs?.alt || "Diagram").replace(
          /^Figure\s*\d*(?:\.\d+)?\s*[:.\-]?\s*/i,
          ""
        );
        figures.push({
          numberLabel: `Fig ${chapPrefix}`,
          caption: rawCap || `Figure ${chapPrefix}`,
        });
      } else if (n.type === "table" && !inFrontMatterSection) {
        tabIdx++;
        const chapPrefix = useChapters && c1 > 0 ? `${c1}.${tabIdx}` : `${tabIdx}`;
        let capText = "";
        if (i > 0 && nodes[i - 1]?.type === "paragraph") {
          const prevText = (nodes[i - 1].content || [])
            .map((c: any) => c.text || "")
            .join("")
            .trim();
          if (/^table(\s*\d*(?:\.\d+)?)?\s*[:.\-]/i.test(prevText)) {
            capText = prevText
              .replace(/^table(\s*\d*(?:\.\d+)?)?\s*[:.\-]\s*/i, "")
              .trim();
          }
        }
        if (!capText) {
          capText = `Data Table ${chapPrefix}`;
        }
        tables.push({
          numberLabel: `Table ${chapPrefix}`,
          caption: capText,
        });
      }
    }

    return { headings, figures, tables, totalChapters: c1 };
  }, [docSnapshot, useChapters, paperTitle]);

  // Parse all .bib files in projectFiles for the Cite picker
  const bibEntries = useMemo<BibEntry[]>(() => {
    const bibFiles = (projectFiles || []).filter(
      (f) => f.kind === "bib" && f.path.toLowerCase().endsWith(".bib") && f.content
    );
    const all: BibEntry[] = [];
    for (const bf of bibFiles) {
      all.push(...parseBibtex(bf.content || ""));
    }
    return all;
  }, [projectFiles]);

  // Build exact LaTeX cross-reference targets matching src/lib/latex/nodes.ts
  const refTargets = useMemo(() => {
    const items: Array<{ category: "Heading" | "Figure" | "Table"; label: string; display: string }> = [];
    outlineData.headings.forEach((h) => {
      if (h.numberLabel === "Front" || h.numberLabel === "Back") return;
      const slug =
        h.text
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "sec";
      let prefix = "sec";
      if (useChapters) {
        prefix = h.level === 1 ? "chap" : h.level === 2 ? "sec" : "subsec";
      } else {
        prefix = h.level === 1 ? "sec" : "subsec";
      }
      items.push({
        category: "Heading",
        label: `${prefix}:${slug}`,
        display: `${h.numberLabel} ${h.text}`,
      });
    });
    outlineData.figures.forEach((f, idx) => {
      items.push({
        category: "Figure",
        label: `fig:fig_${idx + 1}`,
        display: `${f.numberLabel}: ${f.caption}`,
      });
    });
    outlineData.tables.forEach((t, idx) => {
      items.push({
        category: "Table",
        label: `tab:tab_${idx + 1}`,
        display: `${t.numberLabel}: ${t.caption}`,
      });
    });
    return items;
  }, [outlineData, useChapters]);

  const handleInsertCitation = (entry: BibEntry) => {
    if (!editor) return;
    const shortLabel = formatShortCitationLabel(entry);
    editor
      .chain()
      .focus()
      .insertContent({
        type: "citation",
        attrs: { key: entry.key, label: shortLabel },
      })
      .run();
    setIsCiteModalOpen(false);
  };

  const handleAddAndInsertReference = () => {
    let raw = newBibRaw.trim();
    if (!raw) {
      if (!newBibTitle.trim() || !newBibAuthor.trim()) return;
      raw = serializeBibEntry({
        title: newBibTitle,
        author: newBibAuthor,
        year: newBibYear,
        venue: newBibVenue,
        url: newBibUrl,
      });
    }
    const parsed = parseBibtex(raw);
    if (parsed.length === 0) {
      alert("Could not parse BibTeX entry. Check the syntax or use the form fields.");
      return;
    }
    if (onAddBibEntry) {
      onAddBibEntry(raw);
    }
    handleInsertCitation(parsed[0]);
    setNewBibTitle("");
    setNewBibAuthor("");
    setNewBibVenue("");
    setNewBibUrl("");
    setNewBibRaw("");
  };

  const handleInsertCrossRef = (targetLabel: string, displayText: string) => {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: "crossRef",
        attrs: { targetLabel, displayText },
      })
      .run();
    setIsRefModalOpen(false);
  };

  const renderedMathHtml = useMemo(() => {
    if (!mathInput.trim()) return "";
    try {
      return katex.renderToString(mathInput.trim(), {
        displayMode: isDisplayMath,
        throwOnError: false,
      });
    } catch {
      return "<span class='text-red-600 text-xs font-mono'>Invalid formula syntax</span>";
    }
  }, [mathInput, isDisplayMath]);

  const handleInsertMath = () => {
    if (!editor || !mathInput.trim()) return;
    if (isDisplayMath) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "paragraph",
          content: [
            {
              type: "text",
              marks: [{ type: "code" }],
              text: `$$ ${mathInput.trim()} $$`,
            },
          ],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          marks: [{ type: "code" }],
          text: `$${mathInput.trim()}$`,
        })
        .run();
    }
    setMathInput("");
    setIsMathModalOpen(false);
  };

  const handleAddChapter = () => {
    if (!editor) return;
    const nextNum = outlineData.totalChapters + 1;
    const titleToInsert = newChapterTitle.trim() || `New Chapter ${nextNum}`;
    const subToInsert = newChapterFirstSub.trim();

    const blocksToInsert: any[] = [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: titleToInsert }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: `Begin writing the content for ${titleToInsert} here...`,
          },
        ],
      },
    ];

    if (subToInsert) {
      blocksToInsert.push(
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: subToInsert }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: `Discuss ${subToInsert} in detail...`,
            },
          ],
        }
      );
    }

    // Append at the end of the document and focus
    const endPos = editor.state.doc.content.size;
    editor.chain().focus(endPos).insertContentAt(endPos, blocksToInsert).run();

    setNewChapterTitle("");
    setNewChapterFirstSub("");
    setIsChapterModalOpen(false);
  };

  const handleAddSubsectionHere = (level: 2 | 3) => {
    if (!editor) return;
    const label = level === 2 ? "New Sub-Chapter / Section" : "New Sub-Section";
    editor
      .chain()
      .focus()
      .insertContent([
        {
          type: "heading",
          attrs: { level },
          content: [{ type: "text", text: label }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Write section details here..." }],
        },
      ])
      .run();
  };

  const handleInsertCaptionedTable = () => {
    if (!editor) return;
    const cap = tableCaption.trim() || "Experimental Results and Comparison";

    // Insert caption paragraph followed by the table
    editor
      .chain()
      .focus()
      .insertContent({
        type: "paragraph",
        content: [
          { type: "text", marks: [{ type: "bold" }], text: "Table: " },
          { type: "text", text: cap },
        ],
      })
      .insertTable({
        rows: Math.max(1, Math.min(20, tableRows)),
        cols: Math.max(1, Math.min(10, tableCols)),
        withHeaderRow: true,
      })
      .run();

    setTableCaption("");
    setIsTableModalOpen(false);
  };

  const scrollToHeadingInEditor = (headingText: string) => {
    const container = document.querySelector(".ProseMirror");
    if (!container) return;
    const headingEls = container.querySelectorAll("h1, h2, h3");
    for (const el of Array.from(headingEls)) {
      if ((el.textContent || "").includes(headingText)) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        break;
      }
    }
  };

  if (!editor) {
    return (
      <div className="h-full flex items-center justify-center text-slate-400 text-xs font-mono">
        Initializing document studio...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white">
      {/* OVERLEAF-STYLE OPEN FILE TABS */}
      {openFilePaths.length > 0 && (
        <div className="flex items-center gap-0.5 px-2 pt-1.5 bg-slate-50 border-b border-slate-200 overflow-x-auto select-none shrink-0">
          {openFilePaths.map((fp) => {
            const pf = projectFiles.find((f) => f.path === fp);
            const isActive = fp === activeFilePath;
            const label = fp.split("/").pop() || fp;
            return (
              <div
                key={fp}
                onClick={() => pf && onSelectProjectFile && onSelectProjectFile(pf)}
                className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md text-[11px] font-mono cursor-pointer border border-b-0 transition shrink-0 ${
                  isActive
                    ? "bg-white text-slate-900 border-slate-200"
                    : "bg-transparent text-slate-500 hover:text-slate-800 border-transparent hover:bg-slate-50"
                }`}
                title={fp}
              >
                <FileText className="h-3 w-3 text-emerald-600 shrink-0" />
                <span className="max-w-[130px] truncate">{label}</span>
                {openFilePaths.length > 1 && onCloseTab && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(fp);
                    }}
                    className="opacity-50 hover:opacity-100 hover:text-red-600 p-0.5 rounded"
                    title="Close tab"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TOOLBAR */}
      {!readOnly && (
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1.5 px-3 py-1.5 border-b border-slate-200 bg-white select-none">
          {/* Outline Sidebar Toggle */}
          <button
            onClick={() => setIsOutlineOpen((prev) => !prev)}
            className={`p-1.5 rounded-md border transition cursor-pointer ${
              isOutlineOpen
                ? "bg-emerald-50 text-[#138a07] border-emerald-200"
                : "bg-slate-50 text-slate-500 hover:text-slate-900 border-slate-200"
            }`}
            title="Toggle Chapters & Auto-Index Outline"
          >
            {isOutlineOpen ? (
              <PanelLeftClose className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            )}
          </button>

          {/* + CHAPTER BUTTON */}
          <button
            onClick={() => setIsChapterModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition cursor-pointer shadow-2xs"
            title="Add a new Chapter (automatically numbered in TOC & LaTeX)"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Chapter</span>
          </button>

          {/* Headings */}
          <div className="flex items-center gap-0.5 bg-slate-50 p-0.5 rounded-md border border-slate-200">
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("heading", { level: 1 })
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title={useChapters ? "Chapter Heading (\\chapter)" : "Section Heading (\\section)"}
            >
              <Heading1 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("heading", { level: 2 })
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title={
                useChapters
                  ? "Sub-Chapter Heading 1.1 (\\section)"
                  : "Subsection Heading 1.1 (\\subsection)"
              }
            >
              <Heading2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("heading", { level: 3 })
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Sub-subsection 1.1.1"
            >
              <Heading3 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Formatting */}
          <div className="flex items-center gap-0.5 bg-slate-50 p-0.5 rounded-md border border-slate-200">
            <button
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("bold")
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Bold (\textbf)"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("italic")
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Italic (\textit)"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("strike")
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Strikethrough"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Lists & Quotes */}
          <div className="flex items-center gap-0.5 bg-slate-50 p-0.5 rounded-md border border-slate-200">
            <button
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("bulletList")
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Itemize List"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("orderedList")
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Numbered List"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              className={`p-1 rounded transition cursor-pointer ${
                editor.isActive("blockquote")
                  ? "bg-white shadow-xs text-slate-900"
                  : "text-slate-500 hover:text-slate-900"
              }`}
              title="Quote"
            >
              <Quote className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Academic Features (Math, Captioned Table, Captioned Figure) */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMathModalOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-mono font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition cursor-pointer"
              title="Insert Math Equation"
            >
              <Sigma className="h-3 w-3" />
              <span>Math</span>
            </button>

            <button
              onClick={() => setIsTableModalOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
              title="Insert Indexed Table with Caption"
            >
              <TableIcon className="h-3 w-3 text-emerald-600" />
              <span>Table</span>
            </button>

            <button
              onClick={() => {
                if (onInsertAsset) {
                  onInsertAsset();
                } else {
                  const url = prompt("Enter figure image URL:");
                  if (url) {
                    const cap = prompt("Enter Figure Caption:", "System Architecture Diagram") || "Diagram";
                    editor.chain().focus().setImage({ src: url, alt: cap, title: cap }).run();
                  }
                }
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
              title="Insert Indexed Figure from Workspace Assets"
            >
              <ImageIcon className="h-3 w-3 text-sky-600" />
              <span>Figure</span>
            </button>

            <button
              onClick={() => {
                setCiteTab("pick");
                setIsCiteModalOpen(true);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition cursor-pointer"
              title="Insert Citation (\cite{...})"
            >
              <QuoteCiteIcon className="h-3 w-3 text-indigo-600" />
              <span>Cite</span>
            </button>

            <button
              onClick={() => setIsRefModalOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition cursor-pointer"
              title="Insert Cross-Reference to Chapter, Figure, or Table (\ref{...})"
            >
              <Link2 className="h-3 w-3 text-emerald-600" />
              <span>Ref</span>
            </button>
          </div>

          <div className="flex-1" />

          {aiPasteNotice && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 text-[10px] font-mono">
              <Sparkles className="h-3 w-3" />
              AI Markdown Formatted
            </span>
          )}

          {/* Overleaf-style Visual / Code Switcher */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80">
            <button
              onClick={() => setEditorMode("visual")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                editorMode === "visual"
                  ? "bg-[#138a07] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Visual Rich-Text Mode (Write Normally)"
            >
              <Eye className="h-3 w-3" />
              <span>Visual</span>
            </button>
            <button
              onClick={() => setEditorMode("code")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                editorMode === "code"
                  ? "bg-[#138a07] text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Raw LaTeX Code Mode"
            >
              <Code2 className="h-3 w-3" />
              <span>Code</span>
            </button>
          </div>

          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 bg-slate-50 p-0.5 rounded-md border border-slate-200">
            <button
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              className="p-1 rounded text-slate-500 hover:text-slate-900 disabled:opacity-30 transition cursor-pointer"
              title="Undo"
            >
              <Undo className="h-3 w-3" />
            </button>
            <button
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              className="p-1 rounded text-slate-500 hover:text-slate-900 disabled:opacity-30 transition cursor-pointer"
              title="Redo"
            >
              <Redo className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* BODY: CHAPTER OUTLINE / PROJECT FILES SIDEBAR + DRAFTING CANVAS */}
      <div className="flex-1 flex overflow-hidden">
        {/* LIVE CHAPTER & PROJECT FILE NAVIGATOR */}
        {isOutlineOpen && (
          <aside className="w-60 shrink-0 border-r border-slate-200 bg-[#fbfcfd] flex flex-col overflow-y-auto select-none">
            <div className="p-2 border-b border-slate-200 flex items-center gap-1">
              <button
                onClick={() => setSidebarTab("outline")}
                className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[11px] font-mono transition cursor-pointer ${
                  sidebarTab === "outline"
                    ? "bg-slate-100 text-slate-900 font-semibold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <BookOpen className="h-3 w-3 text-indigo-600" />
                <span>Outline</span>
              </button>
              <button
                onClick={() => setSidebarTab("files")}
                className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[11px] font-mono transition cursor-pointer ${
                  sidebarTab === "files"
                    ? "bg-slate-100 text-slate-900 font-semibold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <FolderTree className="h-3 w-3 text-emerald-600" />
                <span>Files{projectFiles.length > 0 ? ` (${projectFiles.length})` : ""}</span>
              </button>
            </div>

            {sidebarTab === "files" ? (
              <div className="p-2 space-y-0.5 flex-1 overflow-y-auto">
                {projectFiles.length === 0 ? (
                  <div className="text-[11px] text-slate-400 p-2 leading-relaxed">
                    Single-file studio mode. Import an Overleaf <strong>.zip</strong> template to browse all chapters, <code>.cls</code>, <code>.bib</code>, and figures here.
                  </div>
                ) : (
                  projectFiles.map((pf) => {
                    const isActive = activeFilePath === pf.path;
                    const extColor =
                      pf.kind === "tex"
                        ? "text-emerald-600"
                        : pf.kind === "bib"
                        ? "text-amber-600"
                        : pf.kind === "style"
                        ? "text-purple-400"
                        : "text-sky-600";
                    return (
                      <button
                        key={pf.path}
                        onClick={() => {
                          if (onSelectProjectFile) onSelectProjectFile(pf);
                          if (pf.kind === "bib" || pf.kind === "style" || pf.isMain) {
                            setEditorMode("code");
                          }
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded-md text-[11px] flex items-center gap-1.5 transition cursor-pointer ${
                          isActive
                            ? "bg-indigo-500/20 text-slate-900 border border-indigo-500/30"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                        title={pf.path}
                      >
                        <FileText className={`h-3 w-3 shrink-0 ${extColor}`} />
                        <span className="truncate font-mono">{pf.path}</span>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
            /* Headings / Chapters Tree */
            <div className="p-2 space-y-0.5 flex-1 overflow-y-auto">
              {outlineData.headings.length === 0 ? (
                <div className="text-[11px] text-slate-400 p-2">
                  No chapters yet. Click <strong>+ New Chapter</strong> to add one.
                </div>
              ) : (
                outlineData.headings.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => scrollToHeadingInEditor(h.text)}
                    className={`w-full text-left px-2 py-1.5 rounded-md text-xs hover:bg-slate-100 transition flex items-start gap-1.5 cursor-pointer ${
                      h.level === 1
                        ? "font-semibold text-slate-900"
                        : h.level === 2
                        ? "pl-4 text-slate-700 text-[11px]"
                        : "pl-7 text-slate-500 text-[11px]"
                    }`}
                  >
                    <span className="font-mono text-[10px] text-indigo-600 shrink-0 mt-0.5">
                      {h.numberLabel}
                    </span>
                    <span className="truncate">{h.text}</span>
                  </button>
                ))
              )}

              {/* Quick + New Chapter button inside outline */}
              <button
                onClick={() => setIsChapterModalOpen(true)}
                className="w-full mt-2 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border border-dashed border-slate-300 hover:border-indigo-500/50 text-slate-500 hover:text-indigo-700 text-[11px] transition cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Add Chapter</span>
              </button>

              {/* Indexed Figures Summary */}
              {outlineData.figures.length > 0 && (
                <div className="pt-4 mt-3 border-t border-slate-200">
                  <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    List of Figures ({outlineData.figures.length})
                  </div>
                  {outlineData.figures.map((f, idx) => (
                    <div
                      key={idx}
                      className="px-2 py-1 text-[11px] text-slate-500 flex items-center gap-1.5 truncate"
                    >
                      <span className="font-mono text-[10px] text-sky-600 shrink-0">
                        {f.numberLabel}:
                      </span>
                      <span className="truncate">{f.caption}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Indexed Tables Summary */}
              {outlineData.tables.length > 0 && (
                <div className="pt-3 mt-2 border-t border-slate-200">
                  <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    List of Tables ({outlineData.tables.length})
                  </div>
                  {outlineData.tables.map((t, idx) => (
                    <div
                      key={idx}
                      className="px-2 py-1 text-[11px] text-slate-500 flex items-center gap-1.5 truncate"
                    >
                      <span className="font-mono text-[10px] text-emerald-600 shrink-0">
                        {t.numberLabel}:
                      </span>
                      <span className="truncate">{t.caption}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}
          </aside>
        )}

        {/* DRAFTING CANVAS (VISUAL OR CODE) */}
        {editorMode === "code" ? (
          <div className="flex-1 flex flex-col bg-[#f8fafc] overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-200 bg-white flex items-center justify-between text-xs font-mono text-slate-500">
              <span>{activeFilePath || "main.tex"}</span>
              <span className="text-[10px] text-slate-400">
                {readOnly
                  ? "View-only access"
                  : "Edit LaTeX directly or switch back to Visual"}
              </span>
            </div>
            <textarea
              value={latexCode}
              readOnly={readOnly}
              onChange={(e) => {
                if (!readOnly && onLatexChange) onLatexChange(e.target.value);
              }}
              spellCheck={false}
              className="flex-1 w-full bg-[#f8fafc] text-slate-800 font-mono text-xs p-5 leading-relaxed outline-none resize-none"
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto bg-white">
            <div className="max-w-[780px] w-full mx-auto">
              <EditorContent editor={editor} />
            </div>
          </div>
        )}
      </div>

      {/* + NEW CHAPTER MODAL */}
      {isChapterModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600">
                  <FileText className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Add Chapter {outlineData.totalChapters + 1}
                </h3>
              </div>
              <button
                onClick={() => setIsChapterModalOpen(false)}
                className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Chapter Title
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. Proposed Methodology & System Design"
                  value={newChapterTitle}
                  onChange={(e) => setNewChapterTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddChapter();
                  }}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  No need to type &quot;Chapter {outlineData.totalChapters + 1}&quot; — Texy numbers it and adds it to the Table of Contents automatically.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  First Sub-Chapter / Section ({outlineData.totalChapters + 1}.1) — Optional
                </label>
                <input
                  type="text"
                  placeholder="e.g. Architectural Overview"
                  value={newChapterFirstSub}
                  onChange={(e) => setNewChapterFirstSub(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddChapter();
                  }}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  onClick={() => setIsChapterModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddChapter}
                  className="px-3.5 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition cursor-pointer"
                >
                  Create Chapter
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INSERT CAPTIONED TABLE MODAL */}
      {isTableModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600">
                  <TableIcon className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Insert Indexed Table</h3>
              </div>
              <button
                onClick={() => setIsTableModalOpen(false)}
                className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Table Caption (Indexed in List of Tables)
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. Performance Comparison Across Benchmark Datasets"
                  value={tableCaption}
                  onChange={(e) => setTableCaption(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleInsertCaptionedTable();
                  }}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rows
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={tableRows}
                    onChange={(e) => setTableRows(Number(e.target.value) || 3)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Columns
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={tableCols}
                    onChange={(e) => setTableCols(Number(e.target.value) || 3)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  onClick={() => setIsTableModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleInsertCaptionedTable}
                  className="px-3.5 py-1.5 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition cursor-pointer"
                >
                  Insert Table
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MATH FORMULA MODAL */}
      {isMathModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <Sigma className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Insert Academic Formula</h3>
              </div>
              <button
                onClick={() => setIsMathModalOpen(false)}
                className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-mono">
                  LaTeX Math Expression
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. \int_0^\infty e^{-x^2} dx = \frac{\sqrt{\pi}}{2}"
                  value={mathInput}
                  onChange={(e) => setMathInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleInsertMath();
                  }}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-amber-700 focus:outline-none focus:border-zinc-500"
                />
              </div>

              {/* LIVE PREVIEW BOX */}
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                  Formula Preview
                </span>
                <div className="p-4 rounded-lg bg-white border border-slate-200 min-h-[60px] flex items-center justify-center overflow-x-auto text-slate-900">
                  {mathInput.trim() ? (
                    <div
                      dangerouslySetInnerHTML={{ __html: renderedMathHtml }}
                      className="text-base"
                    />
                  ) : (
                    <span className="text-xs text-zinc-600 font-mono">
                      Type equation above to preview
                    </span>
                  )}
                </div>
              </div>

              {/* Mode switch */}
              <div className="flex items-center gap-6 text-xs pt-1">
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="mathType"
                    checked={!isDisplayMath}
                    onChange={() => setIsDisplayMath(false)}
                    className="accent-indigo-500"
                  />
                  <span>Inline formula ($...$)</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="mathType"
                    checked={isDisplayMath}
                    onChange={() => setIsDisplayMath(true)}
                    className="accent-indigo-500"
                  />
                  <span>Display equation ($$...$$)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  onClick={() => setIsMathModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleInsertMath}
                  disabled={!mathInput.trim()}
                  className="px-3.5 py-1.5 text-xs rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold transition disabled:opacity-40 cursor-pointer"
                >
                  Insert Formula
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CITE MODAL (REFERENCE SHELF + ADD REFERENCE) */}
      {isCiteModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                  <QuoteCiteIcon className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Insert Citation</h3>
              </div>
              <button
                onClick={() => setIsCiteModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2 mt-3 border-b border-slate-200 pb-2">
              <button
                onClick={() => setCiteTab("pick")}
                className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  citeTab === "pick"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Saved References ({bibEntries.length})
              </button>
              <button
                onClick={() => setCiteTab("add")}
                className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  citeTab === "add"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                + Add New Reference
              </button>
            </div>

            {citeTab === "pick" ? (
              <div className="mt-3 space-y-3">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by title, author, year, or key..."
                    value={citeSearch}
                    onChange={(e) => setCiteSearch(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1.5">
                  {bibEntries.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500 space-y-2">
                      <p>No references saved in this paper yet.</p>
                      <button
                        onClick={() => setCiteTab("add")}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100 cursor-pointer"
                      >
                        + Add Your First Reference
                      </button>
                    </div>
                  ) : (
                    bibEntries
                      .filter((b) => {
                        const q = citeSearch.toLowerCase();
                        return (
                          !q ||
                          b.title.toLowerCase().includes(q) ||
                          b.author.toLowerCase().includes(q) ||
                          b.key.toLowerCase().includes(q) ||
                          b.year.includes(q)
                        );
                      })
                      .map((entry) => (
                        <button
                          key={entry.key}
                          onClick={() => handleInsertCitation(entry)}
                          className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 line-clamp-1">
                              {entry.title}
                            </span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                              {entry.key}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {entry.author} {entry.year ? `(${entry.year})` : ""} {entry.venue ? `· ${entry.venue}` : ""}
                          </div>
                        </button>
                      ))
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Paper Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Attention Is All You Need"
                      value={newBibTitle}
                      onChange={(e) => setNewBibTitle(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Authors *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Vaswani, Ashish and Shazeer, Noam"
                      value={newBibAuthor}
                      onChange={(e) => setNewBibAuthor(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Year
                    </label>
                    <input
                      type="text"
                      placeholder="2024"
                      value={newBibYear}
                      onChange={(e) => setNewBibYear(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Journal / Conference
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NeurIPS / IEEE"
                      value={newBibVenue}
                      onChange={(e) => setNewBibVenue(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      URL / DOI (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="https://arxiv.org/abs/..."
                      value={newBibUrl}
                      onChange={(e) => setNewBibUrl(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Or paste raw BibTeX directly:
                  </label>
                  <textarea
                    rows={3}
                    placeholder="@article{vaswani2017attention, author={...}, title={...}, year={2017}}"
                    value={newBibRaw}
                    onChange={(e) => setNewBibRaw(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-800 outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setIsCiteModalOpen(false)}
                    className="px-3 py-1.5 text-xs rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddAndInsertReference}
                    disabled={!newBibRaw.trim() && (!newBibTitle.trim() || !newBibAuthor.trim())}
                    className="px-3.5 py-1.5 text-xs rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Save & Insert Citation
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CROSS-REFERENCE MODAL (CHAPTERS / FIGURES / TABLES) */}
      {isRefModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <Link2 className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Insert Cross-Reference
                </h3>
              </div>
              <button
                onClick={() => setIsRefModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mt-2.5 mb-3">
              Pick a Chapter, Figure, or Table. LaTeX will automatically keep its number up to date.
            </p>

            <div className="max-h-72 overflow-y-auto space-y-1.5">
              {refTargets.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  No chapters, figures, or tables found in this document yet.
                </div>
              ) : (
                refTargets.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleInsertCrossRef(item.label, item.display)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 flex items-center justify-between gap-2 transition cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-800 truncate">
                      {item.display}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                      {item.category}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
