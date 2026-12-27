# Markdown Viewer: Product and Implementation Plan

> This is the original plan, kept for background. `README.md` and `AGENTS.md` describe the app as it is now.

## Goal

Build a polished, single-page Markdown workspace. Users can type or paste Markdown and see a live, faithful preview beside the editor. The interface should feel minimal and calm while making rich content—especially diagrams, code, and tables—easy to inspect and present.

## Proposed Stack

- **Vite + React + TypeScript** for a fast local development loop, typed UI components, and a small client-side app.
- **CodeMirror 6** as the editor, with Markdown language support, syntax highlighting, line numbers, and keyboard-friendly editing.
- **remark / unified** for Markdown parsing and GFM support (tables, task lists, strikethrough, autolinks); **rehype-sanitize** for safe HTML rendering.
- **Mermaid** for flowcharts, sequence diagrams, class/state diagrams, ER diagrams, user journeys, timelines, and other Mermaid diagram types.
- **KaTeX** for optional LaTeX math, and a syntax highlighting plugin for fenced code blocks.
- **CSS modules or plain CSS** with design tokens; avoid a heavy component framework unless the app grows enough to need one.

Keep rendering in the browser. Do not execute embedded scripts or arbitrary HTML. Sanitize generated HTML before display, and treat Mermaid input as untrusted content.

## Product Scope

### Core workspace

- Responsive split view: Markdown editor on the left, rendered preview on the right; on narrow screens, switch between **Write** and **Preview** tabs.
- Live preview with a short debounce, scroll position preservation, and a clear empty state.
- A compact top bar with document name, sample/reset action, theme toggle, and export/copy actions.
- Persist the draft locally in the browser and restore it on reload. Make the persistence behavior visible and provide a reset action.
- Helpful starter document demonstrating headings, links, lists, tables, task lists, blockquotes, images, code, math, and diagrams.

### Rich content and viewing controls

- Support standard Markdown plus GitHub Flavored Markdown, fenced code blocks with language labels and copy buttons, and optional math rendering.
- Render Mermaid diagrams with a useful error state that points users back to the source block. Include a diagram-level **Expand** control.
- Provide fullscreen for the whole preview and for individual diagrams/code blocks. In fullscreen, maximize available viewport space, keep an obvious close/escape control, and return focus to the invoking button.
- Offer light and dark themes, readable typography, responsive tables, and sensible image sizing. Unknown code languages should still render as readable plain text.

### Useful workflow additions

- Copy rendered Markdown source and export the preview as a standalone HTML file. Keep PDF export out of the first release unless browser print output proves insufficient.
- Add editor shortcuts for common formatting and a small command/help menu for discoverability.
- Make errors local to the affected block so one malformed diagram does not blank the full document.

## Architecture

Organize the app by responsibility once files are introduced:

```text
src/
  app/                 app shell, responsive layout, theme state
  components/          editor, preview, toolbar, fullscreen dialog
  markdown/            parser pipeline, plugins, sanitization, Mermaid renderer
  styles/              tokens, base styles, component styles
  main.tsx
public/                favicon and static assets
tests/                 parser, rendering, and interaction tests
```

Keep Markdown source as the single document state. The preview is derived from it; theme, pane selection, fullscreen target, and persistence status are separate UI state. Isolate diagram rendering so it can be rerun when source or theme changes without rebuilding unrelated UI.

## Delivery Plan

1. **Scaffold:** initialize Vite, React, TypeScript, lint/format scripts, and the responsive app shell.
2. **Editor and preview:** add CodeMirror, the Markdown pipeline, GFM, sanitization, debounced rendering, and starter content.
3. **Rich blocks:** add code highlighting/copy, Mermaid rendering and errors, KaTeX, and block-level fullscreen.
4. **Workspace polish:** implement app-level preview fullscreen, local draft persistence, themes, mobile tabs, and export/copy actions.
5. **Quality pass:** cover supported syntax and interactions, check keyboard and screen-reader access, and tune loading/error states and responsive layouts.

## Verification and Acceptance

- A change in the editor updates the preview without an explicit submit action.
- CommonMark and GFM examples render correctly; code, math, and valid Mermaid diagrams render independently.
- Invalid Mermaid input shows a recoverable message and leaves other content usable.
- Fullscreen works for the preview, a diagram, and a code block; Escape and the close control restore the prior view and focus.
- Drafts survive reload, reset is deliberate, and no document content is sent to a server.
- Layout remains usable on phone and desktop widths, with keyboard-operable controls and visible focus states.
- Run the project’s documented lint, typecheck, and test commands before release; add those commands when scaffolding establishes the package scripts.

## Initial Decisions and Deferred Work

Start without accounts, cloud sync, collaboration, server storage, or a backend; this keeps the first version private-by-default and easy to deploy as static files. Consider import from `.md`, PDF export, multiple tabs/documents, and configurable editor settings after the core workspace is validated. Confirm Mermaid and Markdown plugin compatibility when dependencies are selected, then pin compatible versions and document any unsupported syntax.
