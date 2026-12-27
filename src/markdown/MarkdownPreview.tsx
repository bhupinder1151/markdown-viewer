import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import type { ElementContent } from 'hast';
import { type ComponentPropsWithoutRef, memo, useEffect, useMemo } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import ErrorBoundary from '../components/ErrorBoundary';
import { ImagePreview, Pre, PreviewContext, type PreviewSettings } from './MediaBlocks';
import type { OutlineItem } from './pipeline';
import { useRenderedMarkdown } from './useRenderedMarkdown';
import './MarkdownPreview.css';

export interface MarkdownPreviewProps extends PreviewSettings {
  markdown: string;
  onOutline?: (outline: OutlineItem[]) => void;
}

function Link({ href, children, ...props }: ComponentPropsWithoutRef<'a'>) {
  return <a {...props} href={href || undefined} rel="noreferrer noopener" target={href && !href.startsWith('#') ? '_blank' : undefined}>{children}</a>;
}

function Image({ src, alt, title, ...props }: ComponentPropsWithoutRef<'img'> & { 'data-plain'?: string }) {
  if (props['data-plain']) return <img className="markdown-preview__plain-image" src={src} alt={alt ?? ''} title={title} loading="lazy" />;
  return <ImagePreview src={src ?? ''} alt={alt ?? ''} title={title} />;
}

function Input(props: ComponentPropsWithoutRef<'input'>) {
  return <input {...props} aria-label={props.checked ? 'Completed task' : 'Task to do'} />;
}

function Table(props: ComponentPropsWithoutRef<'table'>) {
  // Focusable so a wide table can be scrolled with the keyboard.
  return <div className="markdown-preview__table" role="region" aria-label="Table" tabIndex={0}><table {...props} /></div>;
}

const components = { a: Link, img: Image, input: Input, pre: Pre, table: Table };

const Block = memo(function Block({ json }: { json: string }) {
  return toJsxRuntime(JSON.parse(json) as ElementContent, { Fragment, jsx, jsxs, components, ignoreInvalidStyle: true });
});

function MarkdownPreview({ markdown, theme, onFullscreen, onOutline }: MarkdownPreviewProps) {
  const { blocks, outline, failed, isCurrent } = useRenderedMarkdown(markdown);
  const settings = useMemo(() => ({ theme, onFullscreen }), [theme, onFullscreen]);

  useEffect(() => onOutline?.(outline), [outline, onOutline]);

  return (
    <PreviewContext.Provider value={settings}>
      <article className={`markdown-preview markdown-preview--${theme}`} aria-label="Rendered Markdown preview" data-ready={isCurrent}>
        {failed && <p className="markdown-preview__failure" role="alert">The preview could not be updated. Your text is safe in the editor.</p>}
        {markdown.trim()
          ? blocks.map(({ id, json }) => (
            <ErrorBoundary key={id} resetKey={json} fallback={<p className="markdown-preview__failure" role="alert">This part of the document could not be shown.</p>}>
              <Block json={json} />
            </ErrorBoundary>
          ))
          : <p className="markdown-preview__empty">Start writing Markdown to see its preview.</p>}
      </article>
    </PreviewContext.Provider>
  );
}

export default memo(MarkdownPreview);
