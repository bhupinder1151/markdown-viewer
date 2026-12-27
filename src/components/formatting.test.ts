import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { formatChange, type Format } from './formatting';

const labels = { linkText: 'link text', column: 'Column' };

/** « and » mark the selection before and after. */
function apply(marked: string, format: Format) {
  const anchor = marked.indexOf('«');
  const head = marked.indexOf('»') - 1;
  const state = EditorState.create({ doc: marked.replace(/[«»]/g, ''), selection: { anchor, head } });
  const next = state.update(formatChange(state, format, labels)).state;
  const { from, to } = next.selection.main;
  return `${next.sliceDoc(0, from)}«${next.sliceDoc(from, to)}»${next.sliceDoc(to)}`;
}

describe('formatChange', () => {
  it('adds inline marks and takes them off again', () => {
    expect(apply('a «word» b', 'bold')).toBe('a **«word»** b');
    expect(apply('a **«word»** b', 'bold')).toBe('a «word» b');
    expect(apply('«»', 'code')).toBe('`«»`');
  });

  it('steps through heading levels', () => {
    expect(apply('Ti«»tle', 'heading')).toBe('# Ti«»tle');
    expect(apply('# Ti«»tle', 'heading')).toBe('## Ti«»tle');
    expect(apply('### Ti«»tle', 'heading')).toBe('Ti«»tle');
  });

  it('numbers every line, skipping blank ones', () => {
    expect(apply('«one\n\ntwo»', 'numbers').replace(/[«»]/g, '')).toBe('1. one\n\n2. two');
  });

  it('changes one kind of list into another and turns lists off', () => {
    expect(apply('«- one\n- two»', 'tasks').replace(/[«»]/g, '')).toBe('- [ ] one\n- [ ] two');
    expect(apply('«- [x] one»', 'bullets').replace(/[«»]/g, '')).toBe('- one');
    expect(apply('«1. one\n2. two»', 'numbers').replace(/[«»]/g, '')).toBe('one\ntwo');
    expect(apply('  - ne«»sted', 'bullets')).toBe('  ne«»sted');
  });

  it('quotes a list without removing it', () => {
    expect(apply('«- one»', 'quote').replace(/[«»]/g, '')).toBe('> - one');
  });

  it('builds links from text and from addresses', () => {
    expect(apply('see «docs»', 'link')).toBe('see [docs](«https://»)');
    expect(apply('«https://a.b/c»', 'link')).toBe('[«link text»](https://a.b/c)');
  });

  it('keeps blocks on their own lines', () => {
    expect(apply('text«»', 'codeBlock')).toBe('text\n\n```\n«»\n```\n');
    expect(apply('«x = 1»', 'codeBlock')).toBe('```\n«x = 1»\n```\n');
    expect(apply('«»', 'table')).toBe('| «Column 1» | Column 2 |\n| --- | --- |\n|  |  |\n');
  });
});
