# Markdown Viewer Implementation Plan

> **For agentic workers:** This plan implements [architecture.md](../../../architecture.md). Use the requested parallel-agent workflow for the independent UI, Markdown renderer, and editor modules; integrate them in the workspace after they finish.

**Goal:** Deliver a responsive, single-page Markdown editor with a live, safe rich preview, usable fullscreen controls, persistent drafts, and light/dark themes.

**Architecture:** A Vite React TypeScript client app owns the document and workspace state. CodeMirror edits one Markdown string; a remark/rehype renderer transforms that string for a preview; Mermaid renders diagram blocks in isolated client components. All content stays in the browser.

**Tech Stack:** Vite, React, TypeScript, CodeMirror 6, react-markdown/remark/rehype, Mermaid, KaTeX, and CSS custom properties.

**Spec:** `architecture.md`

## Global Constraints

- Keep rendering in the browser. Do not execute embedded scripts or arbitrary HTML. Sanitize generated HTML before display, and treat Mermaid input as untrusted content.
- Responsive split view: Markdown editor on the left, rendered preview on the right; on narrow screens, switch between **Write** and **Preview** tabs.
- Provide fullscreen for the whole preview and for individual diagrams/code blocks.
- Persist the draft locally in the browser and restore it on reload.
- Start without accounts, cloud sync, collaboration, server storage, or a backend.
- Support standard Markdown and GitHub Flavored Markdown, Mermaid, optional math, and fenced code blocks.

## Review Focus

- Raw HTML and unsafe link protocols must not execute or bypass sanitization; renderer configuration rejects unsafe URLs.
- Malformed or hostile Mermaid blocks must show a local error while leaving the rest of the document usable.
- Empty input, rapid edits, and reloads must not lose or stale the visible draft.
- Fullscreen dialogs must close with Escape and restore focus to the invoking control.
- Narrow viewports must retain reachable editor, preview, and toolbar controls without horizontal page overflow.

## File Map

- `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`: app scripts, HTML entry point, and Vite/TypeScript configuration.
- `src/main.tsx`: React mount and global CSS import.
- `src/App.tsx`, `src/styles.css`: workspace state, top bar, responsive layout, themes, persistence, export, and fullscreen.
- `src/components/MarkdownEditor.tsx`, `src/components/MarkdownEditor.css`: CodeMirror editor and controlled change interface.
- `src/markdown/MarkdownPreview.tsx`, `src/markdown/MarkdownPreview.css`: safe Markdown/GFM pipeline and custom diagram/code/math presentation.

## Tasks

### Task 1: Scaffold the app

**Files:** Create `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, and minimal `src/App.tsx`/`src/styles.css` entry files.

- [ ] Create Vite React TypeScript scripts for `dev`, `build`, and `preview`; include only dependencies needed by the app modules and keep deployment static.
- [ ] Mount `App` from `src/main.tsx` and ensure `npm run build` produces the static app bundle.

### Task 2: Build the workspace UI

**Files:** Own `src/App.tsx` and `src/styles.css` after the scaffold exists.

**Interfaces:** Import `MarkdownEditor` from `src/components/MarkdownEditor.tsx` with props `{ value: string; onChange: (value: string) => void; theme: 'light' | 'dark' }`. Import `MarkdownPreview` from `src/markdown/MarkdownPreview.tsx` with props `{ markdown: string; theme: 'light' | 'dark'; onFullscreen?: (target: HTMLElement) => void }`.

- [ ] Add split pane layout, starter markdown, localStorage draft restore/save, explicit reset, light/dark toggle, mobile Write/Preview tabs, copy-source action, standalone HTML export, and whole-preview fullscreen.
- [ ] Define visual tokens and keyboard-visible focus styles; use accessible labels and preserve focus after fullscreen closes.

### Task 3: Implement the Markdown preview

**Files:** Own `src/markdown/MarkdownPreview.tsx` and `src/markdown/MarkdownPreview.css`.

**Interfaces:** Export default `MarkdownPreview` with the props defined in Task 2. Render headings, links, lists, GFM tables/task lists/strikethrough, blockquotes, images, fenced code, math, and Mermaid blocks.

- [ ] Use remark/rehype plugins for GFM, math/KaTeX, code highlighting, and sanitization. Ignore raw HTML and reject unsafe URL protocols.
- [ ] Render Mermaid client-side with strict security settings; isolate diagram errors and add diagram/code fullscreen controls.
- [ ] Ensure code remains readable for unknown languages and provide a per-block copy action.

### Task 4: Implement the CodeMirror editor

**Files:** Own `src/components/MarkdownEditor.tsx` and `src/components/MarkdownEditor.css`.

**Interfaces:** Export default `MarkdownEditor` with `{ value: string; onChange: (value: string) => void; theme: 'light' | 'dark' }`.

- [ ] Create and dispose a CodeMirror 6 view with Markdown language support, line numbers, syntax highlighting, keyboard navigation, and theme integration.
- [ ] Keep external value updates synchronized without resetting the cursor on each render; emit user edits through `onChange`.

### Task 5: Integrate and verify

**Files:** Modify only integration defects in the files above; update `architecture.md` only if shipped scope differs.

- [ ] Install dependencies and run `npm run build` after all modules are integrated.
- [ ] Review the rendered app at desktop and mobile widths and correct broken accessibility, overflow, rendering, or fullscreen behavior found during verification.
- [ ] Confirm the initial draft, theme, local persistence, Mermaid errors, code copy, source copy, HTML export, and fullscreen flows operate together.
