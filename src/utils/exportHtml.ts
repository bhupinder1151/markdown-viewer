/** Returns the rendered preview's markup without the on-screen controls, for a standalone file. */
export function exportableMarkup(preview: HTMLElement): string {
  const copy = preview.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.markdown-preview__block-toolbar, .markdown-preview__image-toolbar').forEach((node) => node.remove())
  // KaTeX emits visual HTML plus MathML. The HTML half needs KaTeX's stylesheet and fonts,
  // so keep only the MathML, which browsers render on their own.
  copy.querySelectorAll('.katex-html').forEach((node) => node.remove())
  copy.querySelectorAll('img[src]').forEach((image) => image.setAttribute('src', (image as HTMLImageElement).src))
  return copy.innerHTML
}
