import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import type { ElementContent } from 'hast';
import { type ComponentPropsWithoutRef, memo, useEffect, useMemo } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import { t } from '../i18n';
import ErrorBoundary from '../components/ErrorBoundary';
import { ImagePreview, Pre, PreviewContext, type PreviewSettings } from './MediaBlocks';
import type { OutlineItem } from './pipeline';
import { useRenderedMarkdown } from './useRenderedMarkdown';
import './MarkdownPreview.css';

export interface DocumentSummary { outline: OutlineItem[]; words: number }

export interface MarkdownPreviewProps extends PreviewSettings {
  markdown: string;
  onSummary?: (summary: DocumentSummary) => void;
}

function Link({ href, children, ...props }: ComponentPropsWithoutRef<'a'>) {
  return <a {...props} href={href || undefined} rel="noreferrer noopener" target={href && !href.startsWith('#') ? '_blank' : undefined}>{children}</a>;
}

function Image({ src, alt, title, ...props }: ComponentPropsWithoutRef<'img'> & { 'data-plain'?: string }) {
  if (props['data-plain']) return <img className="markdown-preview__plain-image" src={src} alt={alt ?? ''} title={title} loading="lazy" />;
  return <ImagePreview src={src ?? ''} alt={alt ?? ''} title={title} />;
}

function Input(props: ComponentPropsWithoutRef<'input'>) {
  return <input {...props} aria-label={t(props.checked ? 'task.done' : 'task.todo')} />;
}

function Table(props: ComponentPropsWithoutRef<'table'>) {
  // Focusable so a wide table can be scrolled with the keyboard.
  return <div className="markdown-preview__table" role="region" aria-label={t('table.label')} tabIndex={0}><table {...props} /></div>;
}

const components = { a: Link, img: Image, input: Input, pre: Pre, table: Table };

const Block = memo(function Block({ json }: { json: string }) {
  return toJsxRuntime(JSON.parse(json) as ElementContent, { Fragment, jsx, jsxs, components, ignoreInvalidStyle: true });
});

function MarkdownPreview({ markdown, theme, onFullscreen, onSummary }: MarkdownPreviewProps) {
  const { blocks, outline, words, failed, isCurrent } = useRenderedMarkdown(markdown);
  const settings = useMemo(() => ({ theme, onFullscreen }), [theme, onFullscreen]);

  useEffect(() => onSummary?.({ outline, words }), [outline, words, onSummary]);

  return (
    <PreviewContext.Provider value={settings}>
      <article className={`markdown-preview markdown-preview--${theme}`} aria-label={t('preview.label')} data-ready={isCurrent}>
        {failed && <p className="markdown-preview__failure" role="alert">{t('preview.failed')}</p>}
        {markdown.trim()
          ? blocks.map(({ id, json }) => (
            <ErrorBoundary key={id} resetKey={json} fallback={<p className="markdown-preview__failure" role="alert">{t('preview.blockFailed')}</p>}>
              <Block json={json} />
            </ErrorBoundary>
          ))
          : <p className="markdown-preview__empty">{t('preview.empty')}</p>}
      </article>
    </PreviewContext.Provider>
  );
}

export default memo(MarkdownPreview);
