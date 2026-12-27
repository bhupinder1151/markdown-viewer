import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { Annotation, EditorSelection, EditorState } from '@codemirror/state';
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
import { useEffect, useRef } from 'react';
import { t } from '../i18n';
import './MarkdownEditor.css';

type MarkdownEditorProps = {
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

function wrapSelection(view: EditorView, marker: string) {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  const cursorStart = from + marker.length;
  view.dispatch({
    changes: { from, to, insert: `${marker}${selected}${marker}` },
    selection: EditorSelection.range(cursorStart, cursorStart + selected.length),
  });
  return true;
}

export default function MarkdownEditor({ documentId, value, onChange, onScrollRatio }: MarkdownEditorProps) {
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
        keymap.of([
          { key: 'Mod-b', run: (view) => wrapSelection(view, '**') },
          { key: 'Mod-i', run: (view) => wrapSelection(view, '_') },
          { key: 'Mod-`', run: (view) => wrapSelection(view, '`') },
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

  return <div ref={editorHostRef} className="markdown-editor" />;
}
