import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { Annotation, EditorState } from '@codemirror/state';
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { t } from '../i18n';
import { formatChange, type Format } from './formatting';
import './MarkdownEditor.css';

type MarkdownEditorProps = {
  ref?: Ref<EditorHandle>;
  /** Changing this starts a fresh undo history, so undo never crosses between documents. */
  documentId: string;
  value: string;
  onChange: (value: string) => void;
  /** Called with how far the editor is scrolled, from 0 (top) to 1 (bottom). */
  onScrollRatio?: (ratio: number) => void;
};

const externalValueUpdate = Annotation.define<boolean>();

/** Colours come from the shared design tokens, so one theme serves light and dark. */
const editorTheme = EditorView.theme({
  '&': { backgroundColor: 'var(--surface)', color: 'var(--text)' },
  '.cm-content': { caretColor: 'var(--accent)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text)' },
  '.cm-gutters': { backgroundColor: 'var(--surface)', border: '0', color: 'var(--muted)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--editor-selection)' },
});

const highlighting = HighlightStyle.define([
  { tag: tags.heading, color: 'var(--accent)', fontWeight: '600' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: [tags.link, tags.url], color: 'var(--syntax-link)' },
  { tag: [tags.monospace, tags.string], color: 'var(--syntax-code)' },
  { tag: [tags.quote, tags.comment], color: 'var(--muted)' },
  { tag: [tags.keyword, tags.labelName, tags.atom, tags.number], color: 'var(--syntax-link)' },
  { tag: [tags.processingInstruction, tags.contentSeparator, tags.meta], color: 'var(--muted)' },
]);

/** CodeMirror's own search panel looks its words up here. */
const phrases = EditorState.phrases.of({
  Find: t('find.find'), Replace: t('find.replace'), next: t('find.next'), previous: t('find.previous'), all: t('find.all'),
  'match case': t('find.matchCase'), regexp: t('find.regexp'), 'by word': t('find.byWord'), replace: t('find.replaceOne'), 'replace all': t('find.replaceAll'),
  close: t('find.close'), 'current match': t('find.current'), 'on line': t('find.onLine'),
  'replaced match on line $': t('find.replacedMatch'), 'replaced $ matches': t('find.replacedCount'),
});

function applyFormat(view: EditorView, format: Format): boolean {
  view.dispatch(view.state.update(formatChange(view.state, format, { linkText: t('format.linkText'), column: t('format.column') }), { scrollIntoView: true, userEvent: 'input.format' }));
  view.focus();
  return true;
}

export interface EditorHandle {
  format: (format: Format) => void;
  find: () => void;
  goToLine: (line: number) => void;
}

export default function MarkdownEditor({ ref, documentId, value, onChange, onScrollRatio }: MarkdownEditorProps) {
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);

  onChangeRef.current = onChange;
  const onScrollRatioRef = useRef(onScrollRatio);
  onScrollRatioRef.current = onScrollRatio;

  useEffect(() => {
    const host = editorHostRef.current;
    if (host === null) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        syntaxHighlighting(highlighting),
        markdown({ base: markdownLanguage }),
        EditorView.contentAttributes.of({ 'aria-label': t('pane.editor'), 'aria-multiline': 'true', dir: 'auto', spellcheck: 'true', autocapitalize: 'sentences', tabindex: '0' }),
        EditorView.lineWrapping,
        // Each line follows its own language, so right-to-left text reads naturally.
        EditorView.perLineTextDirection.of(true),
        editorTheme,
        search({ top: true }),
        phrases,
        keymap.of([
          { key: 'Mod-b', run: (view) => applyFormat(view, 'bold') },
          { key: 'Mod-i', run: (view) => applyFormat(view, 'italic') },
          { key: 'Mod-`', run: (view) => applyFormat(view, 'code') },
          { key: 'Mod-k', run: (view) => applyFormat(view, 'link') },
          ...searchKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !update.transactions.some((transaction) => transaction.annotation(externalValueUpdate))) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    editorViewRef.current = view;

    const reportScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = view.scrollDOM;
      const range = scrollHeight - clientHeight;
      onScrollRatioRef.current?.(range > 0 ? scrollTop / range : 0);
    };
    view.scrollDOM.addEventListener('scroll', reportScroll);

    return () => {
      view.scrollDOM.removeEventListener('scroll', reportScroll);
      editorViewRef.current = null;
      view.destroy();
    };
    // Created once per document; later prop changes dispatch targeted updates below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  useEffect(() => {
    const view = editorViewRef.current;
    if (view === null || view.state.doc.toString() === value) return;

    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
      annotations: externalValueUpdate.of(true),
    });
  }, [value]);

  useImperativeHandle(ref, () => ({
    format: (format) => { if (editorViewRef.current) applyFormat(editorViewRef.current, format); },
    find: () => { if (editorViewRef.current) openSearchPanel(editorViewRef.current); },
    goToLine: (line) => {
      const view = editorViewRef.current;
      if (!view) return;
      const { from } = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines));
      view.dispatch({ selection: { anchor: from }, effects: EditorView.scrollIntoView(from, { y: 'start', yMargin: 16 }) });
    },
  }), []);

  return <div ref={editorHostRef} className="markdown-editor" />;
}
