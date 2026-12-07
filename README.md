# Texy: Collaborative Research Paper Studio

> **Get Overleaf-grade LaTeX PDFs without actually writing LaTeX.** Write normally in a rich-text editor (or paste straight from ChatGPT/Claude/Gemini), import full `.zip` university or journal templates, collaborate with your team using role-based access, and export clean `.pdf`, `.tex`, or Overleaf-ready `.zip` bundles.

---

## Why I Built Texy

Writing research papers with a team usually leaves you stuck between two annoying options:
- **Overleaf / raw `.tex`**: Great formatting, but painful when you just want to write. One missing brace breaks the whole build, copy-pasting from AI tools messes up syntax, and teammates who don't know LaTeX end up stuck.
- **Google Docs / Word**: Easy to type in, miserable when you later have to force everything into IEEE, ACM, or university Black Book formatting.

**Texy** gives you a normal rich-text editor on the left and a live LaTeX compiler on the right. You write normally (or import an existing `.zip` template), Texy keeps the `.tex` updated behind the scenes, and compiles a real PDF in one click.

![Texy Landing and Google Sign-In](docs/screenshots/landing.png)

---

## A Look Around

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/workspace.png" alt="Workspaces Hub" /><br />
      <strong>Workspaces</strong><br />
      <sub>Multi-workspace hub with roles and quick stats</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/assests.png" alt="Workspace Overview" /><br />
      <strong>Workspace Overview</strong><br />
      <sub>Active drafts, shared figures, and team members</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/preview.png" alt="Visual Studio" /><br />
      <strong>Visual Studio</strong><br />
      <sub>Rich-text drafting with live LaTeX &amp; PDF preview</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/preview2.png" alt="Templates and Math" /><br />
      <strong>Templates &amp; Math</strong><br />
      <sub>Full .zip templates, KaTeX math, and team roles</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/editor.png" alt="Split-Pane Paper Studio" width="85%" /><br />
  <strong>Split-Pane Paper Studio</strong><br />
  <sub>Write normally on the left; compile two-column IEEE LaTeX &amp; PDF live on the right</sub>
</p>

---

## What It Does

### 1. Write Without Touching `.tex` (Unless You Want To)
- **Visual Mode & Code Mode**: Write headings, bold/italic text, lists, tables, figures, and KaTeX math in Visual mode while Texy generates the `.tex` in the background. Whenever you actually want raw control, switch to the **Code** tab to edit `.tex` or `.bib` files directly.
- **AI Paste Cleanup**: Copy Markdown from ChatGPT, Claude, or Gemini (`#` headings, `**bold**`, lists, tables, code blocks, `$...$` / `$$...$$` math) and paste it straight in. Texy converts it into clean editor blocks automatically.
- **Citations & Cross-References**: Insert `\cite{}` entries from your `.bib` file and `\ref{}` links to figures/tables/sections right from the toolbar.

### 2. Import Full `.zip` Templates & Export Anywhere
- **Built-in Formats**: Thesis / Project Report, University Black Book, Standard Academic Preprint, IEEE Conference (Two-Column), ACM SIGCONF, and Nature Letter.
- **Full `.zip` Import (`/api/templates/import`)**: Upload any Overleaf `.zip` project. Texy keeps the whole folder structure (`.cls`, `.sty`, `.bib`, `.bst`, nested `\input`/`\include` chapters, TikZ diagrams, tables, and code listings), converts the content into editable Visual pages, and automatically saves any images from the `.zip` into your workspace's Asset folder.
- **One-Click Exports**: Download **PDF only (`.pdf`)**, **LaTeX source (`.tex`)**, or the **complete Overleaf bundle (`.zip`)** with all templates and figures included.

### 3. Team Workspaces, Roles & Shared Assets
- **Google Sign-In**: Fast sign-in with Firebase Authentication.
- **Hierarchical Roles (`OWNER`, `ADMIN`, `EDITOR`, `VIEWER`)**: Enforced in [firestore.rules](./firestore.rules) and on API routes. `VIEWER` teammates get a clean read-only studio where they can read the paper and download PDFs without accidentally editing anything.
- **Role-Specific Invite Links**: Share an invite link (`/invite/[token]`) locked to the exact role you want that teammate to have.
- **Shared Asset Library**: Upload figures and project files to Supabase Storage once and insert them into any paper in the workspace.

---

## How It's Built

```text
Visual Editor (Tiptap / ProseMirror)
        │
        ├──► AI Markdown & Math Paste Parser
        │
        └──► LaTeX Serializer (src/lib/latex/)
                    │
                    ▼
        Multi-File Project Bundle (Firestore papers/{id}/files + Supabase Storage)
                    │
                    ▼
        Compiler API (/api/compile -> compile-service TeX Live + latexmk)
                    │
                    ▼
        Live PDF Preview + .pdf / .tex / .zip Export
```

### Tech Stack
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Tiptap v2, KaTeX, Lucide Icons
- **Auth & Database**: Firebase Authentication (Google Sign-In) and Cloud Firestore (`papers/{paperId}/files` subcollection)
- **File & PDF Storage**: Supabase Storage (`/api/storage` & `/api/assets/upload`)
- **PDF Compiler (`compile-service/`)**: Standalone Express + `latexmk` + TeX Live Docker service (deployed on Railway / Cloud Run) with `--no-shell-escape` isolation and optional local `tectonic` / `pdflatex` fallback

---

## Project Structure

```text
Texy/
├── compile-service/                 # Standalone TeX Live + latexmk Docker compiler service
│   ├── src/
│   │   ├── compiler.ts              # Runs latexmk with multi-pass & subdir fallback
│   │   ├── files.ts                 # Safe zip extraction & main .tex candidate detection
│   │   └── server.ts                # Express API (/health, /compile with secret check)
│   └── Dockerfile                   # TeX Live + Node 20 container for Railway / Cloud Run
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── assets/upload/       # Workspace asset upload/list/delete
│   │   │   ├── compile/             # Delegates builds to compile-service (or local fallback)
│   │   │   ├── compile/download/    # .pdf, .tex, and Overleaf .zip export
│   │   │   ├── storage/             # Authenticated Supabase Storage proxy
│   │   │   └── templates/import/    # Safe PKZIP extractor & LaTeX-to-Visual importer
│   │   ├── invite/[token]/          # Role-specific team invite acceptance
│   │   ├── login/                   # Google Sign-In page
│   │   └── workspace/               # Workspaces hub, overview, assets, members, papers, studio
│   ├── components/
│   │   ├── editor/                  # PaperEditor (Visual/Code/Tabs), PdfPreviewPane, CustomPdfViewer, AssetPickerModal
│   │   └── layout/                  # AppShell navigation
│   ├── contexts/                    # AuthContext (Firebase Auth + user profile sync)
│   └── lib/
│       ├── latex/                   # escape.ts, nodes.ts, serializer.ts, templates.ts, pasteParser.ts
│       ├── server/                  # auth.ts, storage.ts, zip.ts
│       ├── assets.ts                # Workspace asset helpers
│       ├── authFetch.ts             # Authenticated fetch wrapper
│       ├── firebase.ts              # Firebase client SDK setup
│       ├── papers.ts                # Paper CRUD + cascade delete
│       ├── projectFiles.ts          # Firestore papers/{paperId}/files helpers
│       └── workspace.ts             # Workspace, RBAC & invite helpers
├── firestore.rules                  # Workspace-scoped Firestore security rules
└── package.json
```

---

## Running Locally

### Prerequisites
- **Node.js** 18+ and **npm**
- A **Firebase project** (Google Auth + Cloud Firestore)
- A **Supabase project** (Storage bucket)
- Either a deployed `compile-service/` URL **or** local `tectonic` / TeX Live (`pdflatex`)

### 1. Install Dependencies
```bash
npm install --legacy-peer-deps
```

### 2. Environment Variables
Create `.env.local` in the project root:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_STORAGE_BUCKET=texy-storage

# Remote TeX Live + latexmk compiler (Railway / Cloud Run)
COMPILE_SERVICE_URL=https://your-compile-service-url
COMPILE_SERVICE_SECRET=your_shared_secret
```

### 3. Publish Firestore Rules
Deploy [firestore.rules](./firestore.rules) with Firebase CLI (`firebase deploy --only firestore:rules`) or paste it into **Firebase Console > Firestore Database > Rules**.

### 4. Start Dev Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Next Up
- Real-time multi-cursor collaborative editing (Yjs) so two people can type in the exact same paper at the same time.

---

**Concept, Design & Development:** [Arjya Dey](https://github.com/ArjyaDey06)
