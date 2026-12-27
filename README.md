# Markdown Workspace

A free, private Markdown editor with a live preview. It runs entirely in the browser: there are no accounts, no server storage and no analytics.

**Use it:** <https://bhupinder1151.github.io/markdown-viewer/>

## Run it locally

You need Node.js 22 or later.

```sh
npm install
npm run dev
```

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Starts the development server |
| `npm test` | Runs the test suite once |
| `npm run build` | Type-checks and builds into `dist/` |
| `npm run preview` | Serves the built site. Offline support and the security policy only apply here |

## What it does

- Live preview beside the editor, with optional scroll syncing. On phones, Write and Preview are tabs.
- Several documents, saved as you type in browser storage, with undo for deletions and a one-file backup of everything.
- Opens Markdown files from the file picker or by dropping them on the page.
- Formatting toolbar, keyboard shortcuts, and find and replace.
- Outline that jumps to any heading, plus word count and reading time in any language.
- Exports Markdown, a standalone HTML file or a PDF, and copies formatted text for Word, Google Docs or email.
- Zoom and fullscreen for code, images and diagrams.
- Light and dark themes, and works offline after the first visit. A type of diagram works offline once you have used it online.

## What it renders

CommonMark and GitHub Flavored Markdown (tables, task lists, footnotes, strikethrough), highlighted code, Mermaid diagrams, and KaTeX maths with `$...$` and `$$...$$`. Prices such as "$5 and $10" stay as text. YAML and TOML front matter is hidden.

Raw HTML is shown as text, never rendered. All output is sanitised, and links may only use `http`, `https`, `mailto` and `tel`.

## Publish it

Every push to `master` runs the tests, then deploys to GitHub Pages through `.github/workflows/deploy.yml`.

To use your own domain, build with `SITE_URL=https://your-domain.example/ npm run build` and serve `dist/`. `SITE_URL` sets the canonical address, link previews and sitemap. If your host lets you set response headers, also send `Content-Security-Policy: frame-ancestors 'none'` and `X-Content-Type-Options: nosniff`, which a page cannot set for itself.

## Add a language

Copy `src/i18n/en.ts`, translate the values, and register the file in `src/i18n/index.ts`. Right-to-left languages switch the layout automatically. The privacy and terms pages and the starter document are separate and in English.

## When something goes wrong

Errors are kept on the reader's own device and never sent. If there are any, Help shows **Copy error details**, which they can paste into an [issue](https://github.com/bhupinder1151/markdown-viewer/issues).
