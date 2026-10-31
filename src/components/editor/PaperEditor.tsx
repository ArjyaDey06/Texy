"use client";

import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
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
  Plus,
} from "lucide-react";

interface PaperEditorProps {
  initialContent: any;
  onChange: (json: any) => void;
  readOnly?: boolean;
  onInsertAsset?: () => void;
}

export function PaperEditor({
  initialContent,
  onChange,
  readOnly = false,
  onInsertAsset,
}: PaperEditorProps) {
  const [mathInput, setMathInput] = useState("");
  const [isMathModalOpen, setIsMathModalOpen] = useState(false);
  const [isDisplayMath, setIsDisplayMath] = useState(false);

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
        placeholder: "Write your research paper here. Press Enter for a new paragraph...",
      }),
    ],
    content: initialContent || {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Paper Title" }],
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
      onChange(json);
    },
    editorProps: {
      attributes: {
        class:
          "prose prose-invert prose-zinc max-w-none focus:outline-none min-h-[600px] px-8 py-8 font-serif leading-relaxed text-zinc-100",
      },
    },
    immediatelyRender: false,
  });

  const handleInsertMath = () => {
    if (!editor || !mathInput.trim()) return;
    if (isDisplayMath) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "paragraph",
          content: [{ type: "text", marks: [{ type: "code" }], text: `$$ ${mathInput.trim()} $$` }],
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

  if (!editor) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500 text-xs">
        Initializing document editor...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-950 border-r border-zinc-800">
      {/* TOOLBAR */}
      {!readOnly && (
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1 px-4 py-2 border-b border-zinc-800 bg-zinc-900/90 backdrop-blur-md select-none">
          {/* Headings */}
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("heading", { level: 1 }) ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Heading 1 (\section)"
          >
            <Heading1 className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("heading", { level: 2 }) ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Heading 2 (\subsection)"
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("heading", { level: 3 }) ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Heading 3 (\subsubsection)"
          >
            <Heading3 className="h-4 w-4" />
          </button>

          <div className="h-4 w-[1px] bg-zinc-800 mx-1" />

          {/* Inline formatting */}
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("bold") ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Bold (\textbf)"
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("italic") ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Italic (\textit)"
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("strike") ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Strikethrough"
          >
            <Strikethrough className="h-4 w-4" />
          </button>

          <div className="h-4 w-[1px] bg-zinc-800 mx-1" />

          {/* Lists & Quotes */}
          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("bulletList") ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Bullet List (\begin{itemize})"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("orderedList") ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Numbered List (\begin{enumerate})"
          >
            <ListOrdered className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={`p-1.5 rounded hover:bg-zinc-800 transition ${
              editor.isActive("blockquote") ? "bg-indigo-600/30 text-indigo-400" : "text-zinc-400"
            }`}
            title="Blockquote (\begin{quote})"
          >
            <Quote className="h-4 w-4" />
          </button>

          <div className="h-4 w-[1px] bg-zinc-800 mx-1" />

          {/* Academic Features: Math, Tables, Figures */}
          <button
            onClick={() => setIsMathModalOpen(true)}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-amber-400 hover:bg-zinc-800 transition font-mono border border-amber-500/20"
            title="Insert Math Equation"
          >
            <Sigma className="h-3.5 w-3.5" />
            Math
          </button>

          <button
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            }
            className="p-1.5 rounded hover:bg-zinc-800 text-zinc-400 transition"
            title="Insert Table (\begin{table})"
          >
            <TableIcon className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              if (onInsertAsset) {
                onInsertAsset();
              } else {
                const url = prompt("Enter figure image URL:");
                if (url) editor.chain().focus().setImage({ src: url }).run();
              }
            }}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs text-indigo-400 hover:bg-zinc-800 transition border border-indigo-500/20"
            title="Insert Figure from Workspace Assets"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Figure
          </button>

          <div className="h-4 w-[1px] bg-zinc-800 mx-1" />

          {/* Undo / Redo */}
          <button
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className="p-1.5 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 transition"
            title="Undo"
          >
            <Undo className="h-4 w-4" />
          </button>
          <button
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className="p-1.5 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-30 transition"
            title="Redo"
          >
            <Redo className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* DOCUMENT WRITING CANVAS */}
      <div className="flex-1 overflow-y-auto bg-zinc-950 p-6 md:p-12">
        <div className="max-w-3xl mx-auto bg-zinc-900/40 border border-zinc-800/80 rounded-xl shadow-xl min-h-[750px]">
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* INSERT MATH FORMULA MODAL */}
      {isMathModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
              <Sigma className="h-4 w-4 text-amber-400" />
              Insert Math Formula
            </h3>
            <p className="text-xs text-zinc-400 mb-4">
              Enter standard LaTeX mathematical notation (e.g. \frac{"{a}"}{"{b}"}, E = mc^2).
            </p>

            <div className="space-y-4">
              <div>
                <input
                  type="text"
                  placeholder="e.g. \sum_{i=1}^n x_i^2"
                  value={mathInput}
                  onChange={(e) => setMathInput(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="radio"
                    name="mathType"
                    checked={!isDisplayMath}
                    onChange={() => setIsDisplayMath(false)}
                    className="accent-indigo-500"
                  />
                  Inline formula ($...$)
                </label>
                <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="radio"
                    name="mathType"
                    checked={isDisplayMath}
                    onChange={() => setIsDisplayMath(true)}
                    className="accent-indigo-500"
                  />
                  Display equation ($$...$$)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setIsMathModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleInsertMath}
                  disabled={!mathInput.trim()}
                  className="px-4 py-1.5 text-xs rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold shadow-md disabled:opacity-50"
                >
                  Insert Formula
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
