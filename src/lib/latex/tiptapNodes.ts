import { Node, mergeAttributes } from "@tiptap/core";

/**
 * Inline Tiptap pill node representing a LaTeX \cite{key} reference.
 */
export const CitationNode = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      key: { default: "" },
      label: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="citation"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const label = HTMLAttributes.label || HTMLAttributes.key || "cite";
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-type": "citation",
        class:
          "inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-sans text-[12px] font-medium select-none align-baseline",
      }),
      `[${label}]`,
    ];
  },
});

/**
 * Inline Tiptap pill node representing a LaTeX \ref{targetLabel} cross-reference.
 */
export const CrossRefNode = Node.create({
  name: "crossRef",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      targetLabel: { default: "" },
      displayText: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="crossRef"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const display =
      HTMLAttributes.displayText || HTMLAttributes.targetLabel || "ref";
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-type": "crossRef",
        class:
          "inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-sans text-[12px] font-medium select-none align-baseline",
      }),
      `[${display}]`,
    ];
  },
});
