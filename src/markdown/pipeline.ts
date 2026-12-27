import type { Element, ElementContent, Root as HastRoot } from 'hast'
import type { Heading, Html, InlineMath, Nodes, Parent, PhrasingContent, Root as MdastRoot } from './mdastTypes'
import { toString } from 'mdast-util-to-string'
import rehypeHighlight from 'rehype-highlight'
import rehypeKatex from 'rehype-katex'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { SKIP, visit } from 'unist-util-visit'

export interface OutlineItem { id: string; depth: number; text: string; /** Line in the Markdown source, counted from 1. */ line: number }

export interface RenderedMarkdown {
  /** Each top-level block of the document as a serialised, sanitised HTML tree. */
  blocks: string[]
  outline: OutlineItem[]
  words: number
}

/** Every id taken from the document gets this prefix so it cannot collide with the app's own ids. */
export const ID_PREFIX = 'user-content-'

const SAFE_PROTOCOL = /^(https?:|mailto:|tel:)/i

export function safeUrl(url: string): string {
  const value = url.trim()
  // A URL is relative when no colon comes before its path, query or fragment, so it has no scheme.
  if (!/^[^/?#]*:/.test(value)) return value
  return SAFE_PROTOCOL.test(value) ? value : ''
}

export function slugify(text: string): string {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
}

/**
 * Leaves prices alone: "$5 and $10" is not maths. Single dollars count as maths only when the
 * content touches both dollars and no digit follows the closing one (the rule Pandoc uses).
 */
function remarkCurrency() {
  return (tree: MdastRoot, file: { value: unknown }) => {
    const source = String(file.value)
    visit(tree, 'inlineMath', (node: InlineMath, index, parent: Parent | undefined) => {
      const start = node.position?.start.offset
      const end = node.position?.end.offset
      if (start === undefined || end === undefined || index === undefined || !parent) return
      const raw = source.slice(start, end)
      if (raw.startsWith('$$')) return
      if (/^\$\S(?:[\s\S]*\S)?\$$/.test(raw) && !/\d/.test(source[end] ?? '')) return
      parent.children[index] = { type: 'text', value: raw }
    })
  }
}

/** Raw HTML is never rendered. Show it as text so nothing the author wrote silently disappears. */
function remarkLiteralHtml() {
  return (tree: MdastRoot) => {
    visit(tree, 'html', (node: Html, index, parent: Parent | undefined) => {
      if (index === undefined || !parent) return
      if (/^\s*(<!--[\s\S]*?-->\s*)+$/.test(node.value)) {
        parent.children.splice(index, 1)
        return [SKIP, index]
      }
      const inline: PhrasingContent = /^<br\s*\/?>$/i.test(node.value.trim()) ? { type: 'break' } : { type: 'text', value: node.value }
      const isBlock = ['root', 'blockquote', 'listItem', 'footnoteDefinition'].includes(parent.type)
      parent.children[index] = isBlock ? { type: 'paragraph', children: [inline] } : inline
      return SKIP
    })
  }
}

function remarkOutline() {
  return (tree: MdastRoot, file: { data: Record<string, unknown> }) => {
    const used = new Map<string, number>()
    const outline: OutlineItem[] = []
    visit(tree, 'heading', (node: Heading) => {
      const text = toString(node as Nodes).trim()
      const slug = slugify(text) || 'section'
      const seen = used.get(slug) ?? 0
      used.set(slug, seen + 1)
      const id = ID_PREFIX + (seen ? `${slug}-${seen}` : slug)
      node.data = { ...node.data, hProperties: { id } }
      outline.push({ id, depth: node.depth, text: text || slug, line: node.position?.start.line ?? 1 })
    })
    file.data.outline = outline
  }
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null

/** Counts words in any language, including ones written without spaces, such as Chinese and Thai. */
export function countWords(text: string): number {
  if (!segmenter) return text.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu)?.length ?? 0
  let count = 0
  for (const { isWordLike } of segmenter.segment(text)) if (isWordLike) count += 1
  return count
}

/** Counts what a reader reads: paragraphs, headings and tables, but not code, maths or diagrams. */
function remarkWordCount() {
  return (tree: MdastRoot, file: { data: Record<string, unknown> }) => {
    let words = 0
    visit(tree, ['paragraph', 'heading', 'tableCell'], (node) => { words += countWords(toString(node as Nodes)) })
    file.data.words = words
  }
}

const AUTO_DIRECTION = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'blockquote', 'table'])

function rehypeDocument() {
  return (tree: HastRoot) => {
    visit(tree, 'element', (node: Element) => {
      // Lets each paragraph follow its own language, so Arabic and English can share a document.
      if (AUTO_DIRECTION.has(node.tagName)) node.properties.dir = 'auto'
      if (typeof node.properties.src === 'string') node.properties.src = safeUrl(node.properties.src)
      if (node.tagName === 'a' && typeof node.properties.href === 'string') {
        const href = safeUrl(node.properties.href)
        if (href) node.properties.href = documentFragment(href)
        else delete node.properties.href
        // Buttons cannot sit inside a link, so linked images such as badges get no zoom controls.
        visit(node, 'element', (child: Element) => { if (child.tagName === 'img') child.properties.dataPlain = 'true' })
      }
    })
  }
}

function documentFragment(href: string) {
  if (!href.startsWith('#') || href === '#') return href
  let name = href.slice(1)
  try { name = decodeURIComponent(name) } catch { /* Keep a malformed fragment as written. */ }
  return `#${name.startsWith(ID_PREFIX) ? name : ID_PREFIX + name}`
}

// Ids are already prefixed above and by remark-rehype. A second prefix would break footnote links,
// and raw HTML is disabled, so authors have no other way to set an id.
const SANITIZE_SCHEMA = { ...defaultSchema, clobberPrefix: '' }

const processor = unified()
  .use(remarkParse)
  .use(remarkFrontmatter, ['yaml', 'toml'])
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkCurrency)
  .use(remarkLiteralHtml)
  .use(remarkOutline)
  .use(remarkWordCount)
  .use(remarkRehype)
  // Sanitise first: everything after this line is markup generated here, not by the author.
  .use(rehypeSanitize, SANITIZE_SCHEMA)
  .use(rehypeDocument)
  .use(rehypeKatex)
  .use(rehypeHighlight)

function withoutPositions<T extends { position?: unknown; children?: unknown }>(node: T): T {
  delete node.position
  if (Array.isArray(node.children)) node.children.forEach((child) => withoutPositions(child as T))
  return node
}

export function renderMarkdown(markdown: string): RenderedMarkdown {
  const file = { value: markdown, data: {} as Record<string, unknown> }
  const tree = processor.runSync(processor.parse(markdown), file as never) as HastRoot
  const blocks = tree.children
    .filter((child): child is ElementContent => child.type === 'element')
    .map((child) => JSON.stringify(withoutPositions(child)))
  return { blocks, outline: (file.data.outline as OutlineItem[] | undefined) ?? [], words: (file.data.words as number | undefined) ?? 0 }
}
