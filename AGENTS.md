# Repository Guidelines

## Project Structure & Module Organization

The Vite entry point is `src/main.tsx`. The workspace lives in `src/App.tsx` and `src/styles.css`; CodeMirror is in `src/components/`, and Markdown parsing and rendering are in `src/markdown/`. Put static assets in `public/`. Keep future tests in `tests/` or beside the modules they cover.

## Build, Test, and Development Commands

- `npm install` installs dependencies.
- `npm run dev` starts the local Vite development server.
- `npm run build` runs the TypeScript project build and creates the production bundle in `dist/`.
- `npm test` runs the Vitest and React Testing Library suite once.
- `npm run preview` serves the production bundle locally.

Run `npm test` and `npm run build` before submitting changes. No lint script is configured.

## Coding Style & Naming Conventions

Use TypeScript and React function components. Keep two-space indentation, descriptive PascalCase component names, and focused files by responsibility. Use CSS custom properties for shared theme and layout values. Follow existing module boundaries; add formatter or linter commands here if they are configured.

## Testing Guidelines

Tests use Vitest with jsdom and React Testing Library. Keep interaction tests beside the code they cover (for example, `src/App.test.tsx` and `src/markdown/MarkdownPreview.test.tsx`) and name them `*.test.ts` or `*.test.tsx`. Cover rendering, persistence, responsive controls, and fullscreen or zoom interactions when changing those features. Run `npm test` for the complete suite.

## Commit & Pull Request Guidelines

There is no Git history yet from which to infer commit conventions. Write concise commit subjects describing the change (for example, `Add Markdown preview pane`). Pull requests should explain the user-facing change, note relevant checks, link related issues when applicable, and include screenshots for visual changes.

## Security & Configuration

Keep credentials and machine-specific configuration out of version control. The editor stores drafts in browser local storage; do not add server uploads or analytics without an explicit product decision. Raw HTML is disabled in Markdown, and any renderer or diagram change must preserve sanitization and strict Mermaid security settings.
