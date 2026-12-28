import { type ComponentPropsWithoutRef, type CSSProperties, type Dispatch, type PointerEvent as ReactPointerEvent, type PointerEventHandler, type ReactElement, type ReactNode, type SetStateAction, createContext, isValidElement, useContext, useEffect, useId, useRef, useState } from 'react';
import { formatNumber, t } from '../i18n';
import { recordError } from '../utils/errorLog';
import { copyText } from '../utils/clipboard';
import { clampMediaZoom, DEFAULT_MEDIA_ZOOM, MAX_MEDIA_ZOOM, MEDIA_ZOOM_STEP, MIN_MEDIA_ZOOM } from './mediaZoom';

export type Theme = 'light' | 'dark';

export interface PreviewSettings {
  theme: Theme;
  onFullscreen?: (target: HTMLElement) => void;
}

/** Mermaid computes shades itself, so it needs plain colours rather than CSS variables. */
const DIAGRAM_COLOURS = {
  light: {
    useGradient: false, dropShadow: 'none', darkMode: false, background: '#fbfcfa', fontFamily: "'DM Sans Variable', system-ui, sans-serif",
    primaryColor: '#dcebe4', primaryTextColor: '#1c2925', primaryBorderColor: '#176b58', lineColor: '#55635c', textColor: '#1c2925',
    secondaryColor: '#f6e6d2', secondaryBorderColor: '#b45f06', tertiaryColor: '#f0f3ed', tertiaryBorderColor: '#7d8b83',
  },
  dark: {
    useGradient: false, dropShadow: 'none', darkMode: true, background: '#1b2421', fontFamily: "'DM Sans Variable', system-ui, sans-serif",
    primaryColor: '#24433a', primaryTextColor: '#e9f0ea', primaryBorderColor: '#7ad5b1', lineColor: '#a9b7ae', textColor: '#e9f0ea',
    edgeLabelBackground: '#25312d', secondaryColor: '#463722', secondaryBorderColor: '#ffc56e', tertiaryColor: '#25312d', tertiaryBorderColor: '#7f9087',
  },
};

/** Text in a step wraps at this width, in pixels. The step grows taller to hold every line. */
const STEP_TEXT_WIDTH = 200;
const FONT_WAIT_MS = 3000;

/** Steps are sized to their text, so the font has to be there before the text is measured. */
async function loadDiagramFont(text: string) {
  if (!document.fonts?.load) return;
  const fonts = ['400', '700'].map((weight) => document.fonts.load(`${weight} 16px 'DM Sans Variable'`, text));
  await Promise.race([Promise.allSettled(fonts), new Promise((resolve) => window.setTimeout(resolve, FONT_WAIT_MS))]);
}

/**
 * A place outside the preview, which may be hidden on phones, where Mermaid can measure text.
 * It shares its text styles with the finished diagram, so the text takes the same space in both.
 */
function createMeasuringArea() {
  const area = document.createElement('div');
  area.className = 'markdown-preview__diagram-text markdown-preview__diagram-measure';
  document.body.append(area);
  return area;
}

export const PreviewContext = createContext<PreviewSettings>({ theme: 'light' });

function languageFromClassName(className?: string) {
  const language = className?.match(/(?:^|\s)language-([^\s]+)/)?.[1];
  return language?.replace(/[-_]/g, ' ') || t('block.plainText');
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
    // Touch screens scroll the zoomed content themselves, and can still scroll the page past it.
    if (zoom <= DEFAULT_MEDIA_ZOOM || event.button !== 0 || event.pointerType === 'touch') return;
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
    setCopied(await copyText(value));
    window.setTimeout(() => setCopied(false), 1800);
  };

  return <button className="markdown-preview__block-button" type="button" onClick={() => void copy()}>{t(copied ? 'block.copied' : 'block.copy')}</button>;
}

type MediaKind = 'image' | 'diagram' | 'code';

/** The level doubles as the reset button, so no control appears or moves under a finger while zooming. */
function ZoomControls({ kind, zoom, onChange }: { kind: MediaKind; zoom: number; onChange: (zoom: number) => void }) {
  const level = formatNumber(zoom / 100, { style: 'percent' });
  return (
    <span className="markdown-preview__zoom-controls" role="group" aria-label={t(`zoom.${kind}.group`)}>
      <button className="markdown-preview__block-button" type="button" aria-label={t(`zoom.${kind}.out`)} disabled={zoom <= MIN_MEDIA_ZOOM} onClick={() => onChange(clampMediaZoom(zoom - MEDIA_ZOOM_STEP))}>−</button>
      <button className="markdown-preview__block-button markdown-preview__zoom-level" type="button" aria-label={`${level} ${t(`zoom.${kind}.reset`)}`} title={t(`zoom.${kind}.reset`)} disabled={zoom === DEFAULT_MEDIA_ZOOM} onClick={() => onChange(DEFAULT_MEDIA_ZOOM)}>{level}</button>
      <output className="sr-only" aria-label={t(`zoom.${kind}.level`)}>{level}</output>
      <button className="markdown-preview__block-button" type="button" aria-label={t(`zoom.${kind}.in`)} disabled={zoom >= MAX_MEDIA_ZOOM} onClick={() => onChange(clampMediaZoom(zoom + MEDIA_ZOOM_STEP))}>+</button>
    </span>
  );
}

function ExpandButton({ kind, isOpen, onClick }: { kind: MediaKind; isOpen: boolean; onClick: () => void }) {
  return <button className="markdown-preview__block-button" type="button" aria-label={t(isOpen ? `expand.${kind}.close` : `expand.${kind}.open`)} onClick={onClick}>{t(isOpen ? 'expand.close' : 'expand.open')}</button>;
}

/** Images and diagrams start at their own size, or the pane's width if they are larger. */
function mediaStyle(zoom: number, naturalWidth: number | null) {
  return { '--media-zoom': zoom / 100, '--media-width': naturalWidth ? `${naturalWidth}px` : undefined } as CSSProperties;
}

const SMALL_IMAGE_WIDTH = 160;

export function ImagePreview({ src, alt, title }: { src: string; alt: string; title?: string }) {
  const { onFullscreen } = useContext(PreviewContext);
  const rootRef = useRef<HTMLSpanElement>(null);
  const scrollRef = useRef<HTMLSpanElement>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const pan = useMediaPan(scrollRef, zoom);

  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return <span className="markdown-preview__image-missing" role="img" aria-label={alt || t('image.untitled')}>{alt ? t('image.missingNamed', { alt }) : t('image.missing')}</span>;
  }

  const image = <img {...pan} src={src} alt={alt} title={title} loading="lazy" draggable={false} onLoad={(event) => setNaturalWidth(event.currentTarget.naturalWidth || null)} onError={() => setFailed(true)} />;
  const isSmall = naturalWidth !== null && naturalWidth < SMALL_IMAGE_WIDTH;

  return (
    <span ref={rootRef} className={`markdown-preview__image-viewer${isSmall ? ' markdown-preview__image-viewer--small' : ''}${mediaFullscreen.expanded ? ' markdown-preview__image-viewer--expanded' : ''}`} style={mediaStyle(zoom, naturalWidth)}>
      {!isSmall && (
        <span className="markdown-preview__image-toolbar">
          <ZoomControls kind="image" zoom={zoom} onChange={setZoom} />
          <ExpandButton kind="image" isOpen={mediaFullscreen.active} onClick={() => void mediaFullscreen.toggle(onFullscreen)} />
        </span>
      )}
      <span ref={scrollRef} className="markdown-preview__image-scroll">{image}</span>
    </span>
  );
}

function MermaidDiagram({ source }: { source: string }) {
  const { theme, onFullscreen } = useContext(PreviewContext);
  const rootRef = useRef<HTMLElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<{ message: string; isOffline: boolean } | null>(null);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);
  const [zoom, setZoom] = useState(DEFAULT_MEDIA_ZOOM);
  const mediaFullscreen = useMediaFullscreen(rootRef, setZoom);
  const pan = useMediaPan(svgRef, zoom);
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const drawingCount = useRef(0);

  useEffect(() => {
    let cancelled = false;
    // The previous drawing stays up while the next one is prepared, so typing does not flicker.
    rootRef.current?.setAttribute('data-pending', 'true');

    const renderDiagram = async () => {
      let isLoaded = false;
      let measuringArea: HTMLElement | null = null;
      try {
        const { default: mermaid } = await import('mermaid');
        isLoaded = true;
        await loadDiagramFont(source);
        if (cancelled) return;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: DIAGRAM_COLOURS[theme],
          suppressErrorRendering: true,
          flowchart: { wrappingWidth: STEP_TEXT_WIDTH },
          state: { wrappingWidth: STEP_TEXT_WIDTH },
        });
        measuringArea = createMeasuringArea();
        // Mermaid finds its work by id, so a new drawing must not share one with the drawing still on screen.
        drawingCount.current += 1;
        const { svg } = await mermaid.render(`markdown-mermaid-${instanceId}-${drawingCount.current}`, source, measuringArea);
        if (!cancelled && svgRef.current) {
          svgRef.current.innerHTML = svg;
          // Mermaid caps the SVG at its initial render width; removing it lets the zoom CSS scale naturally.
          const drawing = svgRef.current.querySelector('svg');
          drawing?.style.removeProperty('max-width');
          setNaturalWidth(Number(drawing?.getAttribute('viewBox')?.split(/[\s,]+/)[2]) || null);
          setError(null);
        }
      } catch (reason) {
        if (cancelled) return;
        const message = reason instanceof Error ? reason.message : String(reason);
        // Mermaid also loads a file per diagram type, so a failed download can surface after `isLoaded`.
        const isOffline = !isLoaded || /dynamically imported module|importing a module/i.test(message);
        if (isOffline) recordError('diagram', reason);
        setError({ message, isOffline });
      } finally {
        measuringArea?.remove();
      }
      if (!cancelled) rootRef.current?.removeAttribute('data-pending');
    };

    void renderDiagram();
    return () => { cancelled = true; };
  }, [instanceId, source, theme]);

  return (
    <section ref={rootRef} className={`markdown-preview__diagram${mediaFullscreen.expanded ? ' markdown-preview__diagram--expanded' : ''}`} aria-label={t('diagram.label')} style={mediaStyle(zoom, naturalWidth)}>
      <header className="markdown-preview__block-toolbar">
        <span className="markdown-preview__block-name">Mermaid</span>
        <span className="markdown-preview__block-actions">
          <ZoomControls kind="diagram" zoom={zoom} onChange={setZoom} />
          <ExpandButton kind="diagram" isOpen={mediaFullscreen.active} onClick={() => void mediaFullscreen.toggle(onFullscreen)} />
        </span>
      </header>
      {error !== null && (
        <div className="markdown-preview__diagram-error" role="alert">
          <p>{t(error.isOffline ? 'diagram.notLoaded' : 'diagram.failed')}</p>
          {!error.isOffline && <pre dir="ltr">{error.message}</pre>}
        </div>
      )}
      <div ref={svgRef} {...pan} hidden={error !== null} className={`markdown-preview__diagram-svg markdown-preview__diagram-text ${pan.className}`} />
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
        <span className="markdown-preview__block-name">{language}</span>
        <span className="markdown-preview__block-actions">
          <ZoomControls kind="code" zoom={zoom} onChange={setZoom} />
          <CopyButton value={value} />
          <ExpandButton kind="code" isOpen={mediaFullscreen.active} onClick={() => void mediaFullscreen.toggle(onFullscreen)} />
        </span>
      </header>
      <pre dir="ltr" tabIndex={0} aria-label={t('block.codeLabel', { language })}><code className={className}>{content}</code></pre>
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
