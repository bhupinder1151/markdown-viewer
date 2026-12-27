import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import {
  bracketMatching,
  defaultHighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { Annotation, Compartment, EditorSelection, EditorState } from '@codemirror/state';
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
import { useEffect, useRef } from 'react';
import './MarkdownEditor.css';

type MarkdownEditorProps = {
  value: string;
  onChange: (value: string) => void;
  theme: 'light' | 'dark';
  /** Called with how far the editor is scrolled, from 0 (top) to 1 (bottom). */
  onScrollRatio?: (ratio: number) => void;
};

const externalValueUpdate = Annotation.define<boolean>();

const lightTheme = EditorView.theme({
  '&': {
    backgroundColor: 'var(--editor-background, #fbfbfa)',
    color: 'var(--editor-foreground, #20211f)',
  },
  '.cm-content': { caretColor: 'var(--editor-caret, #1f6f5b)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--editor-caret, #1f6f5b)' },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active-line, #f0f3ee)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--editor-active-gutter, #e8eee8)' },
  '.cm-gutters': {
    backgroundColor: 'var(--editor-gutter, #f6f7f4)',
    borderRight: '1px solid var(--editor-gutter-border, #e2e5df)',
    color: 'var(--editor-line-number, #7a8178)',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--editor-selection, #cde3da)',
  },
});

const darkTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'var(--editor-background, #1e2421)',
      color: 'var(--editor-foreground, #e7ebe5)',
    },
    '.cm-content': { caretColor: 'var(--editor-caret, #9ed7bd)' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--editor-caret, #9ed7bd)' },
    '.cm-activeLine': { backgroundColor: 'var(--editor-active-line, #28312c)' },
    '.cm-activeLineGutter': { backgroundColor: 'var(--editor-active-gutter, #303b35)' },
    '.cm-gutters': {
      backgroundColor: 'var(--editor-gutter, #202722)',
      borderRight: '1px solid var(--editor-gutter-border, #374139)',
      color: 'var(--editor-line-number, #9ca69e)',
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'var(--editor-selection, #3d6655)',
    },
  },
  { dark: true },
);

function editorTheme(theme: MarkdownEditorProps['theme']) {
  return theme === 'dark' ? darkTheme : lightTheme;
}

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

export default function MarkdownEditor({ value, onChange, theme, onScrollRatio }: MarkdownEditorProps) {
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const themeCompartmentRef = useRef<Compartment | null>(null);

  if (themeCompartmentRef.current === null) {
    themeCompartmentRef.current = new Compartment();
  }

  onChangeRef.current = onChange;
  const onScrollRatioRef = useRef(onScrollRatio);
  onScrollRatioRef.current = onScrollRatio;

  useEffect(() => {
    const host = editorHostRef.current;
    if (host === null) return;

    const themeCompartment = themeCompartmentRef.current!;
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
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        markdown(),
        EditorView.contentAttributes.of({ 'aria-label': 'Markdown editor', 'aria-multiline': 'true' }),
        EditorView.lineWrapping,
        themeCompartment.of(editorTheme(theme)),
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
    // The view is deliberately created only once; later prop changes dispatch targeted updates below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = editorViewRef.current;
    if (view === null || view.state.doc.toString() === value) return;

    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
      annotations: externalValueUpdate.of(true),
    });
  }, [value]);

  useEffect(() => {
    const view = editorViewRef.current;
    const themeCompartment = themeCompartmentRef.current;
    if (view === null || themeCompartment === null) return;

    view.dispatch({ effects: themeCompartment.reconfigure(editorTheme(theme)) });
  }, [theme]);

  return (
    <div
      ref={editorHostRef}
      className={`markdown-editor markdown-editor--${theme}`}
      aria-label="Markdown editor"
    />
  );
}
