import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** The public address of the site, used for search engines and link previews. */
const SITE_URL = process.env.SITE_URL ?? 'https://bhupinder1151.github.io/markdown-viewer/'
const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  // CodeMirror, KaTeX and Mermaid set styles at run time.
  "style-src 'self' 'unsafe-inline'",
  // Documents may show images from anywhere.
  "img-src 'self' https: http: data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Adds what a release needs: security policy, site address, sitemap and service worker. */
function releaseFiles(): Plugin {
  let isBuild = false
  return {
    name: 'release-files',
    configResolved(config) { isBuild = config.command === 'build' },
    transformIndexHtml(html) {
      // The development server relies on inline scripts, so the policy applies to builds only.
      const policy = isBuild ? `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />` : ''
      return html.replace('<!--security-policy-->', policy).replaceAll('__SITE_URL__', SITE_URL)
    },
    generateBundle() {
      const pages = ['', 'privacy.html', 'terms.html'].map((page) => `  <url><loc>${SITE_URL}${page}</loc></url>`)
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join('\n')}\n</urlset>\n` })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n` })
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync(path('./src/sw.js'), 'utf8').replace('__BUILD_ID__', Date.now().toString(36)) })
    },
  }
}

export default defineConfig(({ mode }) => ({
  base: mode === 'github-pages' ? '/markdown-viewer/' : '/',
  plugins: [react(), releaseFiles()],
  resolve: {
    alias: {
      // The browser builds of these packages need a DOM, which the render worker does not have.
      'decode-named-character-reference': path('./node_modules/decode-named-character-reference/index.js'),
      'hast-util-from-html-isomorphic': path('./node_modules/hast-util-from-html-isomorphic/index.js'),
    },
  },
  worker: { format: 'es' },
  build: {
    // Mermaid ships large files per diagram type. They load only when a document uses them.
    chunkSizeWarningLimit: 1600,
    rollupOptions: { input: ['index.html', 'privacy.html', 'terms.html', '404.html'].map((page) => path(`./${page}`)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
}))
