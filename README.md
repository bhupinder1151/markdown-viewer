# Paper — Markdown workspace

A private, browser-based Markdown editor with a live rich preview. Your draft is saved in this browser; there is no account or server storage.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`, then serve it locally with `npm run preview`.

## Supported content

Paper renders CommonMark and GitHub Flavored Markdown, including tables, task lists, strikethrough, links, and fenced code blocks with syntax highlighting. It also supports Mermaid diagrams and KaTeX math (`$...$` inline and `$$...$$` display). Code blocks have copy controls; code and diagrams can be expanded, and the complete preview can enter fullscreen. The toolbar can open a `.md` file, copy the Markdown source, export a standalone HTML snapshot, or save the preview as a PDF through the browser's print dialog. **Sync scroll** makes the preview follow the editor, and double-clicking the divider restores an even split.

Raw HTML is intentionally not rendered. The preview runs locally in the browser, and the app does not upload the Markdown source. Images referenced by URL are loaded from those URLs by the browser.
