# Pane and Media Controls Implementation Plan

> **For agentic workers:** Execute this plan in order using TDD. The user requested implementation after planning. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add adjustable desktop panes, editor-only fullscreen/expand, and bounded zoom controls for images, diagrams, and code blocks.

**Architecture:** Keep pane sizing in `App.tsx`, with a pure ratio-clamp helper for viewport bounds. Keep zoom state beside each rendered block in `MarkdownPreview.tsx`, using one shared control component and a pure clamp helper. Preserve the existing mobile tab layout and Markdown security pipeline.

**Tech Stack:** React, TypeScript, CSS Grid, Pointer Events, Fullscreen API, Vitest, React Testing Library, Chrome DevTools MCP.

**Spec:** `docs/superpowers/specs/2026-12-02-pane-and-media-controls-design.md`

## Global Constraints

- “Keep each pane at least 320 CSS pixels wide; persist the user's divider ratio and clamp it after viewport changes.”
- “Use Arrow keys for 24-pixel adjustments and Home/End for the minimum/maximum positions.”
- “Zoom starts at 100%, ranges from 50% through 200% in 25% steps, and includes reset.”
- “On mobile, retain the existing Write/Preview tabs and hide the desktop splitter.”
- “Keep raw HTML disabled and preserve Mermaid strict security.”

## Review Focus

- Divider input at either bound must keep both panes at least 320px; test with the pure clamp helper and keyboard controls.
- A narrow viewport must switch to mobile tabs and remove the splitter; test at 780px and below in Chrome.
- Fullscreen API denial must leave an editor-only expanded view that closes with Escape; test the fallback in a unit test and Chrome.
- Media zoom controls must clamp on repeated clicks and reset only their own media; test image and code controls and verify diagram controls in Chrome.
- Reload after resizing must restore a valid ratio after viewport width changes; test persistence and Chrome resize.

## File Map

- `src/utils/paneSizing.ts`: split ratio limits, clamping, and persistence-safe normalization.
- `src/markdown/mediaZoom.ts`: zoom constants and clamping.
- `src/markdown/MarkdownPreview.tsx`, `src/markdown/MarkdownPreview.css`: image, code, and Mermaid zoom controls plus media fullscreen styling.
- `src/App.tsx`, `src/styles.css`: pointer/keyboard separator, persisted ratio, editor fullscreen/fallback state, and responsive layout.
- `vite.config.ts`, `package.json`, `src/test/setup.ts`: Vitest and React Testing Library setup.
- `src/App.test.tsx`, `src/markdown/MarkdownPreview.test.tsx`: interaction coverage for pane and media controls.

## Tasks

### Task 1: Add test tooling and write behavior tests

**Files:** Modify `package.json`, `vite.config.ts`; create `src/test/setup.ts`, `src/App.test.tsx`, `src/markdown/MarkdownPreview.test.tsx`.

- [x] Add Vitest, jsdom, and React Testing Library; set `npm test` to `vitest run`.
- [x] Write interaction tests for 320px pane bounds, persisted ratio normalization, separator keyboard resizing, editor fullscreen fallback, image/code zoom increments, and per-item reset.
- [x] Run `npm test` and confirm failures are due to the not-yet-implemented behavior.

### Task 2: Implement pane sizing and editor expansion

**Files:** Create `src/utils/paneSizing.ts`; modify `src/App.tsx`, `src/styles.css`.

- [x] Implement and export `clampEditorRatio(requestedRatio: number, workspaceWidth: number): number`, honoring the 320px pane minimum and 10px divider.
- [x] Add a focusable vertical `role="separator"` with pointer drag, ArrowLeft/ArrowRight 24px changes, and Home/End bounds.
- [x] Persist the divider ratio in local storage and re-clamp it on workspace resize.
- [x] Add editor fullscreen and fallback expand state, visible close control, Escape handling, and focus restoration.
- [x] Run `npm test -- src/App.test.tsx` and verify the pane component cases pass.

### Task 3: Implement bounded media zoom

**Files:** Create `src/markdown/mediaZoom.ts`; modify `src/markdown/MarkdownPreview.tsx`, `src/markdown/MarkdownPreview.css`.

- [x] Implement and export `clampMediaZoom(value: number): number` for 50–200% values in 25% steps.
- [x] Add reusable labeled zoom controls to each image, code block, and Mermaid diagram; keep state independent per item and reset to 100%.
- [x] Keep media scrollable at larger zoom levels and make fullscreen media fill the available viewport.
- [x] Run `npm test -- src/markdown/MarkdownPreview.test.tsx` and verify all supported media cases.

### Task 4: Verify responsive behavior in Chrome DevTools

**Files:** Modify any implementation files needed to address findings; update this plan's checkboxes.

- [x] Run `npm test` and `npm run build`.
- [x] Start Vite and use Chrome DevTools MCP to inspect desktop drag and keyboard bounds, editor fullscreen, image/code/diagram zoom and reset, ratio persistence, and a 390px mobile viewport.
- [x] Confirm the app has no console errors and the mobile page has no horizontal overflow; record the outcomes below.

**Chrome verification record:** At 1366px, pointer dragging moved the separator from 55% to 69%; pane bounds and keyboard resizing were also checked. An editor fullscreen session entered fullscreen and the close control returned to the workspace. The image, code, and Mermaid zoom controls each reached 125%; reset was independent. A ratio persisted through reload, mobile resize to 390px, and return to desktop. At 390px, Write/Preview tabs appeared, the splitter was hidden, and the page had no horizontal overflow. The Mermaid fullscreen control is present; the DevTools click harness did not trigger the browser Fullscreen API for that control, so its native fullscreen transition was not verified there. No console errors or warnings were present after reload.
