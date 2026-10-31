# Texy — Collaborative Research Paper Platform

> **A browser-based workspace where research teams collaborate in a modern rich-text editor, automatically compiling structured documents into publication-grade LaTeX behind the scenes — with live PDF preview and PDF download.**

---

## 1. Product Vision

Writing academic papers has traditionally forced researchers to grapple with archaic `.tex` formatting, brittle compilation environments, and cumbersome synchronization engines. 

**Texy** bridges the gap between **Google Docs, Overleaf, and modern developer workspaces (Linear/Notion)**:
- **No LaTeX Knowledge Required**: Authors write naturally using familiar rich-text controls (headings, lists, blockquotes, academic tables, inline and display math formulas).
- **Deterministic Serialization**: The document is structured as an Abstract Syntax Tree (AST) that compiles deterministically into clean, human-readable LaTeX in milliseconds — **with zero LLM dependencies or hallucinations**.
- **Live PDF Preview & TeX Export**: Instant dual-pane feedback showing the rendered PDF and full `.tex` source code.
- **Enterprise-Ready Workspace & Permissions**: Granular Role-Based Access Control (RBAC) with Owner, Admin, Editor, and Viewer privileges enforced at the backend.
- **Shared Asset Library**: Workspace-wide repository for figures, diagrams, SVGs, and supplementary datasets with direct insertion into papers.

---

## 2. Architecture & Pipeline

```
Rich Text Editor (Tiptap / ProseMirror)
                ↓
    Structured Document Model (AST)
                ↓
 Deterministic LaTeX Serializer (TypeScript)
                ↓
   Template Engine (IEEE, ACM, Preprint)
                ↓
      Clean .tex Source Generation
                ↓
   Isolated LaTeX Compiler Pipeline
                ↓
        Publication-Ready PDF
```

### Architectural Differentiators
1. **Zero LLM Dependency for Core Serialization**: Document-to-LaTeX conversion is 100% deterministic, testable, and instantaneous.
2. **Dual-Mode File Storage**: Includes built-in server-side asset handling (`/api/assets/upload`) alongside Firebase Storage, allowing research teams to run fully on the free Firebase Spark tier without requiring credit card / Blaze plan upgrades.
3. **Safe Isolated Compilation**: LaTeX compilation runs with `--no-shell-escape` enabled, isolating build environments from untrusted code execution.

---

## 3. Core Features

### 🏢 Workspace Hub & Team Collaboration
- **Multi-Workspace Management**: Organize independent labs, projects, and research groups.
- **Role-Based Access Control (RBAC)**:
  - `OWNER`: Full administrative authority, role assignments, and workspace deletion.
  - `ADMIN`: Manage teammates, upload shared assets, create and edit papers.
  - `EDITOR`: Write and collaboratively edit papers, manage permitted assets.
  - `VIEWER`: Read-only access to papers and shared assets.
- **Token-Based Invite Links**: Single-click shareable invitation tokens (`/invite/[token]`) with assigned roles and Google-authenticated onboarding.

### ✍️ Research Paper Studio (Split-Pane View)
- **Normal Writing Canvas (Left)**:
  - Document headings mapped to `\section`, `\subsection`, and `\subsubsection`.
  - Academic math modal for inline ($...$) and display ($$...$$) KaTeX equations.
  - Academic table formatting converted into `\begin{table} ... \begin{tabular}`.
  - Figure insertion linked directly to the Workspace Asset Library.
  - Debounced auto-save directly to Firestore with visual sync state indicators.
- **Live PDF & Source Explorer (Right)**:
  - Split-screen live preview with responsive mobile stacking.
  - Tabbed viewer: toggle between the rendered PDF preview and raw `.tex` source code.
  - Single-click LaTeX source copy and direct PDF download.

### 📐 Pluggable Academic Templates
- **Standard Academic Preprint**: Single-column layout with `geometry` margins, `hyperref`, `booktabs`, and `microtype`.
- **IEEE Conference Format**: Two-column layout adhering to `IEEEtran` conference standards.
- **ACM SIGCONF Proceedings**: Two-column layout optimized for computer science proceedings (`acmart`).
- **Nature Letter Format**: Single-column layout with double-spacing and compact reference formatting.

### 📁 Shared Asset Library
- Nested directory structure for figures, diagrams, SVGs, PDFs, and CSV datasets.
- Real-time figure picker inside the editor: insert images into your paper without managing manual file paths.

---

## 4. Tech Stack

- **Frontend**: Next.js 15 (App Router), TypeScript, Tailwind CSS, Lucide Icons, KaTeX
- **Rich Text Editor**: Tiptap v2 / ProseMirror AST
- **Authentication**: Firebase Authentication (Google Sign-In)
- **Database**: Cloud Firestore with Security Rules
- **Storage**: Dual-mode (Local / Serverless Asset Engine + Firebase Storage)
- **Compiler**: Server-side isolated LaTeX runner (`/api/compile`) with fallback publication renderer

---

## 5. Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm (v9 or higher)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/Texy.git
   cd Texy
   ```

2. **Install dependencies**:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Configure Environment Variables**:
   Create a `.env.local` file in the project root:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
   NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
   ```

4. **Run the Development Server**:
   ```bash
   npm run dev
   ```

5. **Open in Browser**:
   Navigate to [http://localhost:3000](http://localhost:3000).

---

## 6. Project Structure

```
Texy/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── assets/upload/     # Server asset upload endpoint
│   │   │   ├── compile/           # LaTeX compilation runner
│   │   │   └── compile/download/  # PDF / TeX file export handler
│   │   ├── invite/[token]/        # Teammate invitation acceptance page
│   │   ├── login/                 # Google Sign-In authentication page
│   │   ├── workspace/
│   │   │   ├── new/               # Workspace creation wizard
│   │   │   └── [workspaceId]/     # Workspace dashboard overview
│   │   │       ├── assets/        # Shared asset library & folder tree
│   │   │       ├── members/       # Team members & RBAC management
│   │   │       ├── paper/[paperId]# Split-pane Paper Studio
│   │   │       └── papers/        # Workspace papers list
│   │   ├── globals.css            # Compiled Tailwind design tokens
│   │   └── layout.tsx             # Root app layout & AuthProvider
│   ├── components/
│   │   ├── editor/
│   │   │   ├── AssetPickerModal.tsx # Modal to pick figures for papers
│   │   │   ├── PaperEditor.tsx      # Tiptap rich-text writing canvas
│   │   │   └── PdfPreviewPane.tsx   # PDF viewer & raw TeX explorer
│   │   └── layout/
│   │       └── AppShell.tsx         # Responsive sidebar & workspace switcher
│   ├── contexts/
│   │   └── AuthContext.tsx        # Firebase Auth state & profile sync
│   ├── lib/
│   │   ├── latex/
│   │   │   ├── escape.ts          # LaTeX character sanitizer
│   │   │   ├── nodes.ts           # ProseMirror AST node serializers
│   │   │   ├── serializer.ts      # Deterministic document serializer
│   │   │   └── templates.ts       # IEEE, ACM, Preprint template engine
│   │   ├── assets.ts              # File & folder Firestore helpers
│   │   ├── firebase.ts            # Client SDK initialization
│   │   ├── papers.ts              # Paper CRUD & auto-save utilities
│   │   ├── utils.ts               # Formatting helpers
│   │   └── workspace.ts           # Workspace permissions & invite logic
│   └── types/
│       └── index.ts               # TypeScript data models & interfaces
├── firestore.rules                # Production security rules
├── next.config.ts                 # Next.js configuration
├── package.json                   # Project scripts and dependencies
└── README.md
```

---

Author: Arjya Dey
