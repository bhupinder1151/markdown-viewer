# Pane and Media Controls Design

## Intent

Make the writing and preview panes easier to focus and size, and make large rendered content easier to inspect. The existing responsive split view and mobile tabs remain the workspace foundation.

## Approaches

1. **Accessible grid splitter with local zoom controls (chosen):** use a keyboard and pointer operable separator, native fullscreen for the editor with an in-app expand fallback, and independent bounded zoom for diagrams, code blocks, and images. This fits the existing CSS grid and keeps controls local to the content they affect.
2. **Native CSS `resize`:** less code, but inconsistent handles, weak keyboard support, and no clear persisted split ratio.
3. **Page-wide zoom or transforms:** simpler controls, but scales unrelated UI and can push the whole workspace out of view.

## Behavior

- Desktop split panes use a draggable separator with keyboard support. Keep each pane at least 320 CSS pixels wide; persist the user's divider ratio and clamp it after viewport changes. Use Arrow keys for 24-pixel adjustments and Home/End for the minimum/maximum positions.
- The editor header gains an expand/fullscreen control. Fullscreen hides the preview and browser Escape restores focus. If the Fullscreen API is unavailable or rejected, use an in-app editor-only expanded layout with a visible close control and Escape support.
- Images, Mermaid diagrams, and code blocks each get their own zoom controls. Zoom starts at 100%, ranges from 50% through 200% in 25% steps, and includes reset. Zooming one item must not resize other content.
- On mobile, retain the existing Write/Preview tabs and hide the desktop splitter. Keep media zoom controls available in the preview tab.

## Non-goals and Constraints

Do not add workspace-wide browser zoom, new editor dependencies, backend state, or changes to Markdown parsing/security. Keep raw HTML disabled and preserve Mermaid strict security. No minimum pane width may be violated by pointer or keyboard input.

## Acceptance

- Pointer drag and keyboard input resize the divider within both minimum widths; the ratio restores after reload and is clamped on resize.
- Editor expand hides the preview; close and Escape return to the split view and restore focus.
- Diagram, image, and code zoom each changes only the targeted item, stays in the 50–200% range, and returns to 100% with Reset.
- Mobile tabs remain usable with no page-level horizontal overflow.
