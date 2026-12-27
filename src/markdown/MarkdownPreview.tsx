import { memo, type ComponentPropsWithoutRef, type CSSProperties, type Dispatch, type PointerEvent as ReactPointerEvent, type PointerEventHandler, type ReactElement, type ReactNode, type SetStateAction, isValidElement, useEffect, useId, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { clampMediaZoom, DEFAULT_MEDIA_ZOOM, MAX_MEDIA_ZOOM, MEDIA_ZOOM_STEP, MIN_MEDIA_ZOOM } from './mediaZoom';
import './MarkdownPreview.css';

type Theme = 'light' | 'dark';

export interface MarkdownPreviewProps {
  markdown: string;
  theme: Theme;
  onFullscreen?: (target: HTMLElement) => void;
}

const SAFE_PROTOCOL = /^(https?:|mailto:|tel:)/i;

// remark-rehype already prefixes footnote ids with `user-content-`. Prefixing them a second time
// here would break the footnote links, and raw HTML is disabled so authors cannot set their own ids.
const SANITIZE_SCHEMA = { ...defaultSchema, clobberPrefix: '' };

function safeUrl(url: string): string {
  const value = url.trim();
  // A URL is relative when no colon comes before its path, query or fragment, so it has no scheme.
  if (!/^[^/?#]*:/.test(value)) return value;
  return SAFE_PROTOCOL.test(value) ? value : '';
}

function languageFromClassName(className?: string) {
  const language = className?.match(/(?:^|\s)language-([^\s]+)/)?.[1];
  return language?.replace(/[-_]/g, ' ') || 'text';
}

function useMediaFullscreen<T extends HTMLElement>(rootRef: { current: T | null }, setZoom: Dispatch<SetStateAction<number>>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const wasFullscreen = useRef(false);

  useEffect(() => {
    const updateFullscreenState = () => {
      const active = document.fullscreenElement === rootRef.current;
      if (wasFullscreen.current && !active) setZoom(DEFAULT_MEDIA_ZOOM);
      wasFullscreen.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener('fullscreenchange', updateFullscreenState);
    return () => document.removeEventListener('fullscreenchange', updateFullscreenState);
  }, [rootRef, setZoom]);

  useEffect(() => {
    if (!isExpanded) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false);
        setZoom(DEFAULT_MEDIA_ZOOM);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isExpanded, setZoom]);

  const toggle = async (onFullscreen?: (target: HTMLElement) => void | Promise<void>) => {
    const target = rootRef.current;
    if (!target) return;
    if (document.fullscreenElement === target) {
      await document.exitFullscreen?.();
      return;
    }
    if (isExpanded) {
      setIsExpanded(false);
      setZoom(DEFAULT_MEDIA_ZOOM);
      return;
    }
    try {
      if (onFullscreen) await onFullscreen(target);
      else if (target.requestFullscreen) await target.requestFullscreen();
      else { setIsExpanded(true); return; }
      if (document.fullscreenElement !== target) setIsExpanded(true);
    } catch {
      setIsExpanded(true);
    }
  };

  return { active: isFullscreen || isExpanded, expanded: isExpanded, toggle };
}

function useMediaPan<T extends HTMLElement>(scrollRef: { current: T | null }, zoom: number) {
  const drag = useRef<{ pointerId: number; x: number; y: number; left: number; top: number; active: boolean } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const onPointerDown: PointerEventHandler<HTMLElement> = (event) => {
    if (zoom <= DEFAULT_MEDIA_ZOOM || event.button !== 0) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: scroller.scrollLeft, top: scroller.scrollTop, active: false };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture may be unavailable in a test or embedded browser. */ }
  };
  const onPointerMove: PointerEventHandler<HTMLElement> = (event) => {
    const start = drag.current;
    const scroller = scrollRef.current;
    if (!start || !scroller || start.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (!start.active && Math.hypot(deltaX, deltaY) < 3) return;
    if (!start.active) { start.active = true; setIsPanning(true); }
    event.preventDefault();
    scroller.scrollLeft = start.left - deltaX;
    scroller.scrollTop = start.top - deltaY;
  };
  const finishPan = (event: ReactPointerEvent<HTMLElement>) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    drag.current = null;
    setIsPanning(false);
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Pointer capture may have been released by the browser. */ }
  };
  const className = zoom > DEFAULT_MEDIA_ZOOM
    ? `markdown-preview__pan-enabled${isPanning ? ' markdown-preview__pan-active' : ''}`
    : '';

  return { className, onPointerDown, onPointerMove, onPointerUp: finishPan, onPointerCancel: finishPan };
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button className="markdown-preview__block-button" type="button" onClick={copy}>
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function ZoomControls({ label, zoom, onChange }: { label: string; zoom: number; onChange: (zoom: number) => void }) {
  const title = label[0].toUpperCase() + label.slice(1);
  return (
    <span className="markdown-preview__zoom-controls" aria-label={`${title} zoom controls`}>
      <button className="markdown-preview__block-button" type="button" aria-label={`Zoom out ${label}`} disabled={zoom <= MIN_MEDIA_ZOOM} onClick={() => onChange(clampMediaZoom(zoom - MEDIA_ZOOM_STEP))}>−</button>
      <output aria-label={`${title} zoom level`}>{zoom}%</output>
      <button className="markdown-preview__block-button" type="button" aria-label={`Zoom in ${label}`} disabled={zoom >= MAX_MEDIA_ZOOM} onClick={() => onChange(clampMediaZoom(zoom + MEDIA_ZOOM_STEP))}>+</button>
      <button className="markdown-preview__block-button" type="button" aria-label={`Reset ${label} zoom`} disabled={zoom === DEFAULT_MEDIA_ZOOM} onClick={() => onChange(DEFAULT_MEDIA_ZOOM)}>Reset</button>
    </span>
  );
}

function ImagePreview({ src, alt, title, onFullscreen }: { src: string; alt: string; title?: string; onFullscreen?: (target: HTMLElement) => void }) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const pan = useMediaPan(rootRef, zoom);

  return (
    <span ref={rootRef} className={`markdown-preview__image-viewer${mediaFullscreen.expanded ? ' markdown-preview__image-viewer--expanded' : ''}`} style={{ '--image-zoom': `${zoom}%` } as CSSProperties}>
      <span className="markdown-preview__image-toolbar">
        <ZoomControls label="image" zoom={zoom} onChange={setZoom} />
        <button className="markdown-preview__block-button" type="button" aria-label={mediaFullscreen.active ? 'Close image fullscreen' : 'Expand image fullscreen'} onClick={() => void mediaFullscreen.toggle(onFullscreen)}>{mediaFullscreen.active ? 'Close' : 'Expand'}</button>
      </span>
      <img {...pan} src={src} alt={alt} title={title} loading="lazy" draggable={false} />
    </span>
  );
}

function MermaidDiagram({ source, theme, onFullscreen }: { source: string; theme: Theme; onFullscreen?: (target: HTMLElement) => void }) {
  const rootRef = useRef<HTMLElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const pan = useMediaPan(svgRef, zoom);
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  useEffect(() => {
    let cancelled = false;
    setError(null);
    if (svgRef.current) svgRef.current.replaceChildren();

    const renderDiagram = async () => {
      try {
        const { default: mermaid } = await import('mermaid');
        if (cancelled) return;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: theme === 'dark' ? 'dark' : 'default',
          suppressErrorRendering: true,
        });
        const { svg } = await mermaid.render(`markdown-mermaid-${instanceId}`, source);
        if (!cancelled && svgRef.current) {
          svgRef.current.innerHTML = svg;
          // Mermaid caps the SVG at its initial render width; removing it lets the zoom CSS scale naturally.
          svgRef.current.querySelector('svg')?.style.removeProperty('max-width');
        }
      } catch {
        if (!cancelled) setError('This Mermaid diagram could not be rendered. Check the source block and try again.');
      }
    };

    void renderDiagram();
    return () => { cancelled = true; };
  }, [instanceId, source, theme]);

  return (
    <section ref={rootRef} className={`markdown-preview__diagram${mediaFullscreen.expanded ? ' markdown-preview__diagram--expanded' : ''}`} aria-label="Mermaid diagram" style={{ '--diagram-zoom': `${zoom}%` } as CSSProperties}>
      <header className="markdown-preview__block-toolbar">
        <span>Mermaid</span>
        <span className="markdown-preview__block-actions">
          <ZoomControls label="diagram" zoom={zoom} onChange={setZoom} />
          <button className="markdown-preview__block-button" type="button" aria-label={mediaFullscreen.active ? 'Close diagram fullscreen' : 'Expand diagram fullscreen'} onClick={() => void mediaFullscreen.toggle(onFullscreen)}>{mediaFullscreen.active ? 'Close' : 'Expand'}</button>
        </span>
      </header>
      {error ? <p className="markdown-preview__diagram-error" role="alert">{error}</p> : <div ref={svgRef} {...pan} className={`markdown-preview__diagram-svg ${pan.className}`} />}
    </section>
  );
}

function CodeBlock({ className, value, content, theme, onFullscreen }: { className?: string; value: string; content: ReactNode; theme: Theme; onFullscreen?: (target: HTMLElement) => void }) {
  const rootRef = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const language = languageFromClassName(className);

  if (language.toLowerCase() === 'mermaid') {
    return <MermaidDiagram source={value} theme={theme} onFullscreen={onFullscreen} />;
  }

  return (
    <section ref={rootRef} className={`markdown-preview__code-block${mediaFullscreen.expanded ? ' markdown-preview__code-block--expanded' : ''}`} style={{ '--code-zoom': zoom / 100 } as CSSProperties}>
      <header className="markdown-preview__block-toolbar">
        <span>{language}</span>
        <span className="markdown-preview__block-actions">
          <ZoomControls label="code block" zoom={zoom} onChange={setZoom} />
          <CopyButton value={value} />
          <button
            className="markdown-preview__block-button"
            type="button"
            aria-label={mediaFullscreen.active ? 'Close code fullscreen' : `Expand ${language} code fullscreen`}
            onClick={() => void mediaFullscreen.toggle(onFullscreen)}
          >
            {mediaFullscreen.active ? 'Close' : 'Expand'}
          </button>
        </span>
      </header>
      <pre><code className={className}>{content}</code></pre>
    </section>
  );
}

function textContent(value: ReactNode): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textContent).join('');
  if (isValidElement(value)) return textContent((value as ReactElement<{ children?: ReactNode }>).props.children);
  return '';
}

function Pre({ children, theme, onFullscreen }: ComponentPropsWithoutRef<'pre'> & Pick<MarkdownPreviewProps, 'theme' | 'onFullscreen'>) {
  const code = isValidElement(children) ? children as ReactElement<{ className?: string; children?: unknown }> : null;
  if (!code) return <pre>{children}</pre>;
  const content = code.props.children as ReactNode;
  const value = textContent(content).replace(/\n$/, '');
  return <CodeBlock className={code.props.className} value={value} content={content} theme={theme} onFullscreen={onFullscreen} />;
}

function MarkdownPreview({ markdown, theme, onFullscreen }: MarkdownPreviewProps) {
  return (
    <article className={`markdown-preview markdown-preview--${theme}`} aria-label="Rendered Markdown preview">
      {markdown.trim() ? (
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          /* Sanitize before render-only KaTeX/highlight output; raw HTML is not enabled. */
          rehypePlugins={[[rehypeSanitize, SANITIZE_SCHEMA], rehypeKatex, rehypeHighlight]}
          urlTransform={(url) => safeUrl(url)}
          components={{
            a: ({ href, children, ...props }) => <a {...props} href={href || undefined} rel="noreferrer noopener" target={href?.startsWith('http') ? '_blank' : undefined}>{children}</a>,
            img: ({ src, alt, title }) => <ImagePreview src={src || ''} alt={alt || ''} title={title || undefined} onFullscreen={onFullscreen} />,
            pre: (props) => <Pre {...props} theme={theme} onFullscreen={onFullscreen} />,
          }}
        >
          {markdown}
        </ReactMarkdown>
      ) : (
        <p className="markdown-preview__empty">Start writing Markdown to see its preview.</p>
      )}
    </article>
  );
}

export default memo(MarkdownPreview);
