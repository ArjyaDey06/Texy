# Texy — Collaborative Research Paper Studio

> **Overleaf-grade LaTeX output without writing LaTeX.** Write naturally in a rich-text studio (or paste directly from AI tools), import full `.zip` university/journal templates, collaborate in role-based workspaces, and compile publication-ready PDFs with parallel `.tex` and `.zip` export.

---

## Why Texy?

Writing research papers usually forces teams into a painful tradeoff:
- **Raw Overleaf / `.tex`**: Great typography, terrible ergonomics—manual syntax, broken braces when copy-pasting from AI assistants, and steep onboarding for non-LaTeX teammates.
- **Google Docs / Word**: Easy to write, painful to format for IEEE, ACM, or university thesis guidelines.

**Texy** combines a **Visual-first rich-text studio** with a **deterministic LaTeX & multi-file compiler pipeline**—so authors write normally while clean `.tex` and compiled `.pdf` outputs stay in sync.

![Texy Landing and Google Sign-In](docs/screenshots/landing.png)

---

## A look around

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/workspace.png" alt="Workspaces Hub" /><br />
      <strong>Workspaces</strong><br />
      <sub>Multi-workspace hub with role-based access and quick stats</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/assests.png" alt="Shared Asset Library" /><br />
      <strong>Shared Asset Library</strong><br />
      <sub>Store figures and supplements in cloud storage with direct paper insertion</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/preview.png" alt="Visual Studio and AI Paste" /><br />
      <strong>Visual Studio &amp; Formatting</strong><br />
      <sub>Write naturally, paste AI Markdown, and insert citations &amp; cross-references</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/preview2.png" alt="Live PDF Preview" /><br />
      <strong>Live PDF &amp; Export</strong><br />
      <sub>One-click Recompile with live PDF preview and .pdf / .tex / .zip export</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/editor.png" alt="Split-Pane Paper Studio" width="85%" /><br />
  <strong>Split-Pane Paper Studio</strong><br />
  <sub>Write naturally on the left; compile two-column IEEE LaTeX &amp; PDF live on the right</sub>
</p>

---

## Key Features

### 1. Overleaf-Style 3-Pane Studio
- **Left Sidebar (`Outline` & `Files`)**: Live hierarchical Chapter / Section / Figure / Table outline alongside a multi-file project tree (`.tex`, `.bib`, `.cls`, `.sty`, and assets).
- **Center Editor (`Visual` | `Code` + Open File Tabs)**:
  - Edit content files in **Visual** rich-text mode (headings, bold/italic, lists, blockquotes, captioned tables, figures, inline/display KaTeX math) or switch to **Code** mode to inspect/edit raw `.tex` and `.bib` files.
  - **Smart AI-Paste Normalizer**: Pasting Markdown from ChatGPT, Claude, or Gemini (`#` headings, `**bold**`, lists, Markdown tables, fenced code, `\[...\]` / `\(...\)` / `$$...$$` math) automatically converts into structured editor blocks.
- **Right Preview Pane**:
  - One-click **Recompile** with parsed error/warning badge and compiler logs.
  - Built-in PDF viewer (`CustomPdfViewer`) and live `.tex` source inspector.
  - Direct **Download PDF (`.pdf`)**, **Download LaTeX (`.tex`)**, and **Export Overleaf Bundle (`.zip`)**.

### 2. Built-In Academic Presets + Full `.zip` Template Import
- **Built-in Templates**: Thesis / Project Report, University Black Book, Standard Preprint, IEEE Conference (Two-Column), ACM SIGCONF, and Nature Letter.
- **Overleaf `.zip` Import (`/api/templates/import`)**: Preserves the entire project structure—`.cls`, `.sty`, `.bib`, `.bst`, nested `.tex` files (`\input` / `\include`), and figures—storing project files in a Firestore subcollection (`papers/{paperId}/files`) so you can edit chapters in Visual mode without breaking the template shell.

### 3. Workspaces, RBAC & Shared Assets
- **Google Sign-In** via Firebase Authentication.
- **Role-Based Access Control (`OWNER`, `ADMIN`, `EDITOR`, `VIEWER`)** enforced in [firestore.rules](file:///d:/Texy/firestore.rules) and verified on API routes via Firebase ID tokens.
- **Token-Based Team Invites** (`/invite/[token]`) and a **Shared Workspace Asset Library** for figures and supplements.

---

## Architecture

```text
Rich-Text Editor (Tiptap / ProseMirror AST)
        │
        ├──► Smart AI-Paste Parser (Markdown + Math -> AST)
        │
        └──► Deterministic LaTeX Serializer (src/lib/latex/)
                    │
                    ▼
        Multi-File Project Bundle (papers/{id}/files + .cls/.sty/.bib/assets)
                    │
                    ▼
        Isolated Compiler Pipeline (/api/compile -> Tectonic / pdflatex + bibtex)
                    │
                    ▼
        Compiled PDF Preview + .pdf / .tex / Overleaf .zip Export
```

### Tech Stack
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Tiptap v2, KaTeX, Lucide Icons
- **Auth & Database**: Firebase Authentication (Google Sign-In) & Cloud Firestore (with `papers/{paperId}/files` subcollection)
- **Compiler**: Tectonic (cross-platform binary or system `tectonic`) / TeX Live (`pdflatex` + `bibtex`) in isolated per-build temp directories (`--no-shell-escape` / no shell interpolation)
- **Containerization**: Multi-stage `Dockerfile` with TeX Live (`texlive-latex-base`, `texlive-latex-recommended`, `texlive-latex-extra`, `texlive-fonts-recommended`)

---

## Project Structure

```text
Texy/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── assets/upload/       # Authenticated workspace asset upload/list/delete
│   │   │   ├── compile/             # Isolated Tectonic / pdflatex multi-file compiler
│   │   │   ├── compile/download/    # Authenticated .pdf, .tex, and Overleaf .zip export
│   │   │   └── templates/import/    # Safe PKZIP extractor & LaTeX-to-Tiptap importer
│   │   ├── invite/[token]/          # Token-based team invite acceptance
│   │   ├── login/                   # Google Sign-In page
│   │   └── workspace/               # Workspace creation, overview, assets, members, papers, studio
│   ├── components/
│   │   ├── editor/                  # PaperEditor (Visual/Code/Tabs), PdfPreviewPane, CustomPdfViewer, AssetPickerModal
│   │   └── layout/                  # AppShell navigation
│   ├── contexts/                    # AuthContext (Firebase Auth + user profile sync)
│   └── lib/
│       ├── latex/                   # escape.ts, nodes.ts, serializer.ts, templates.ts, pasteParser.ts
│       ├── server/                  # auth.ts (Firebase ID token + Firestore REST), zip.ts (safe PKZIP)
│       ├── assets.ts                # Workspace asset helpers
│       ├── authFetch.ts             # Authenticated client fetch wrapper
│       ├── firebase.ts              # Firebase client SDK setup
│       ├── papers.ts                # Paper CRUD + cascade delete
│       ├── projectFiles.ts          # Firestore papers/{paperId}/files subcollection helpers
│       └── workspace.ts             # Workspace, RBAC & invite helpers
├── samples/                         # Sample .zip template fixture for local testing
├── firestore.rules                  # Workspace-scoped Firestore security rules
├── Dockerfile                       # Production Next.js + TeX Live container
└── package.json
```

---

## Local Development Setup

### Prerequisites
- **Node.js** 18+ and **npm**
- **LaTeX Engine**: Either `tectonic` (`bin/tectonic.exe` on Windows or `tectonic` on `PATH`) or TeX Live (`pdflatex` + `bibtex` on `PATH`)
- A **Firebase project** with Authentication (Google provider) and Cloud Firestore enabled

### 1. Install Dependencies
```bash
npm install --legacy-peer-deps
```

### 2. Configure Environment Variables
Create `.env.local` in the project root:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

### 3. Publish Firestore Security Rules
Deploy [firestore.rules](file:///d:/Texy/firestore.rules) via Firebase CLI (`firebase deploy --only firestore:rules`) or paste it into **Firebase Console → Firestore Database → Rules**.

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Roadmap
- Real-time multi-cursor collaborative editing (Yjs)
- Interactive `.bib` citation picker (`\cite{}`) and `\ref{}` cross-referencing in Visual mode
- Cloud object storage adapter (Firebase Storage / Cloudflare R2) + Cloud Run compiler worker deployment

---

**Concept, Design & Development:** [Arjya Dey](https://github.com/ArjyaDey06)
