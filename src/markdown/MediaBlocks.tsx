import { type ComponentPropsWithoutRef, type CSSProperties, type Dispatch, type PointerEvent as ReactPointerEvent, type PointerEventHandler, type ReactElement, type ReactNode, type SetStateAction, createContext, isValidElement, useContext, useEffect, useId, useRef, useState } from 'react';
import { clampMediaZoom, DEFAULT_MEDIA_ZOOM, MAX_MEDIA_ZOOM, MEDIA_ZOOM_STEP, MIN_MEDIA_ZOOM } from './mediaZoom';

export type Theme = 'light' | 'dark';

export interface PreviewSettings {
  theme: Theme;
  onFullscreen?: (target: HTMLElement) => void;
}

export const PreviewContext = createContext<PreviewSettings>({ theme: 'light' });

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

/** Images and diagrams start at their own size, or the pane's width if they are larger. */
function mediaStyle(zoom: number, naturalWidth: number | null) {
  return { '--media-zoom': zoom / 100, '--media-width': naturalWidth ? `${naturalWidth}px` : undefined } as CSSProperties;
}

const SMALL_IMAGE_WIDTH = 160;

export function ImagePreview({ src, alt, title }: { src: string; alt: string; title?: string }) {
  const { onFullscreen } = useContext(PreviewContext);
  const rootRef = useRef<HTMLSpanElement>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const pan = useMediaPan(rootRef, zoom);

  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return <span className="markdown-preview__image-missing" role="img" aria-label={alt || 'Image'}>{alt ? `Image not available: ${alt}` : 'Image not available'}</span>;
  }

  const image = <img {...pan} src={src} alt={alt} title={title} loading="lazy" draggable={false} onLoad={(event) => setNaturalWidth(event.currentTarget.naturalWidth || null)} onError={() => setFailed(true)} />;
  const isSmall = naturalWidth !== null && naturalWidth < SMALL_IMAGE_WIDTH;

  return (
    <span ref={rootRef} className={`markdown-preview__image-viewer${isSmall ? ' markdown-preview__image-viewer--small' : ''}${mediaFullscreen.expanded ? ' markdown-preview__image-viewer--expanded' : ''}`} style={mediaStyle(zoom, naturalWidth)}>
      {!isSmall && (
        <span className="markdown-preview__image-toolbar">
          <ZoomControls label="image" zoom={zoom} onChange={setZoom} />
          <button className="markdown-preview__block-button" type="button" aria-label={mediaFullscreen.active ? 'Close image fullscreen' : 'Expand image fullscreen'} onClick={() => void mediaFullscreen.toggle(onFullscreen)}>{mediaFullscreen.active ? 'Close' : 'Expand'}</button>
        </span>
      )}
      {image}
    </span>
  );
}

function MermaidDiagram({ source }: { source: string }) {
  const { theme, onFullscreen } = useContext(PreviewContext);
  const rootRef = useRef<HTMLElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const pan = useMediaPan(svgRef, zoom);
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  useEffect(() => {
    let cancelled = false;
    // The previous drawing stays up while the next one is prepared, so typing does not flicker.
    rootRef.current?.setAttribute('data-pending', 'true');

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
          const drawing = svgRef.current.querySelector('svg');
          drawing?.style.removeProperty('max-width');
          setNaturalWidth(Number(drawing?.getAttribute('viewBox')?.split(/[\s,]+/)[2]) || null);
          setError(null);
        }
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason));
      }
      if (!cancelled) rootRef.current?.removeAttribute('data-pending');
    };

    void renderDiagram();
    return () => { cancelled = true; };
  }, [instanceId, source, theme]);

  return (
    <section ref={rootRef} className={`markdown-preview__diagram${mediaFullscreen.expanded ? ' markdown-preview__diagram--expanded' : ''}`} aria-label="Mermaid diagram" style={mediaStyle(zoom, naturalWidth)}>
      <header className="markdown-preview__block-toolbar">
        <span>Mermaid</span>
        <span className="markdown-preview__block-actions">
          <ZoomControls label="diagram" zoom={zoom} onChange={setZoom} />
          <button className="markdown-preview__block-button" type="button" aria-label={mediaFullscreen.active ? 'Close diagram fullscreen' : 'Expand diagram fullscreen'} onClick={() => void mediaFullscreen.toggle(onFullscreen)}>{mediaFullscreen.active ? 'Close' : 'Expand'}</button>
        </span>
      </header>
      {error !== null && (
        <div className="markdown-preview__diagram-error" role="alert">
          <p>This diagram could not be drawn. Check its source in the editor.</p>
          <pre>{error}</pre>
        </div>
      )}
      <div ref={svgRef} {...pan} hidden={error !== null} className={`markdown-preview__diagram-svg ${pan.className}`} />
    </section>
  );
}

function CodeBlock({ className, value, content }: { className?: string; value: string; content: ReactNode }) {
  const { onFullscreen } = useContext(PreviewContext);
  const rootRef = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const language = languageFromClassName(className);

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
      <pre dir="ltr" tabIndex={0} aria-label={`${language} code`}><code className={className}>{content}</code></pre>
    </section>
  );
}

function textContent(value: ReactNode): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textContent).join('');
  if (isValidElement(value)) return textContent((value as ReactElement<{ children?: ReactNode }>).props.children);
  return '';
}

export function Pre({ children }: ComponentPropsWithoutRef<'pre'>) {
  const code = isValidElement(children) ? children as ReactElement<{ className?: string; children?: unknown }> : null;
  if (!code) return <pre>{children}</pre>;
  const content = code.props.children as ReactNode;
  const value = textContent(content).replace(/\n$/, '');
  if (languageFromClassName(code.props.className).toLowerCase() === 'mermaid') return <MermaidDiagram source={value} />;
  return <CodeBlock className={code.props.className} value={value} content={content} />;
}
