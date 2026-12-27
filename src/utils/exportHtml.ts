import exportStyles from '../styles/export.css?inline'

/** Returns the rendered preview's markup without the on-screen controls, for use outside the app. */
export function exportableMarkup(preview: HTMLElement): string {
  const source = preview.querySelector('article') ?? preview
  const copy = source.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.markdown-preview__block-toolbar, .markdown-preview__image-toolbar').forEach((node) => node.remove())
  // KaTeX emits visual HTML plus MathML. The HTML half needs KaTeX's stylesheet and fonts,
  // so keep only the MathML, which browsers render on their own.
  copy.querySelectorAll('.katex-html').forEach((node) => node.remove())
  copy.querySelectorAll('img[src]').forEach((image) => {
    image.setAttribute('src', (image as HTMLImageElement).src)
    image.removeAttribute('loading')
  })
  // Keep diagrams at their own size instead of stretching them across the page.
  copy.querySelectorAll<SVGElement>('.markdown-preview__diagram-svg svg').forEach((drawing) => {
    const width = Number(drawing.getAttribute('viewBox')?.split(/[\s,]+/)[2])
    if (width) drawing.style.maxWidth = `min(100%, ${Math.ceil(width)}px)`
  })
  return copy.innerHTML
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function standaloneHtml(preview: HTMLElement, title: string): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${exportStyles}</style>
</head>
<body>${exportableMarkup(preview)}</body>
</html>
`
}
