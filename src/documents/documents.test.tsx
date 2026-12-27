import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackup, parseBackup } from './backup';
import { readIndex, readText, titleFromText } from './store';
import { useDocuments } from './useDocuments';

const DRAFT_KEY = 'markdown-viewer:draft';

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('moving from the single draft', () => {
  it('turns the old draft into a document and then removes the old entry', () => {
    localStorage.setItem(DRAFT_KEY, '# My old work');
    const { result } = renderHook(() => useDocuments());
    expect(result.current.current.text).toBe('# My old work');
    expect(result.current.documents[0].title).toBe('My old work');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(renderHook(() => useDocuments()).result.current.documents).toHaveLength(1);
  });

  it('keeps the old draft when there is no room to move it', () => {
    localStorage.setItem(DRAFT_KEY, '# Precious');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    const { result } = renderHook(() => useDocuments());
    expect(result.current.current.text).toBe('# Precious');
    expect(localStorage.getItem(DRAFT_KEY)).toBe('# Precious');
  });
});

describe('useDocuments', () => {
  const start = () => {
    const { result } = renderHook(() => useDocuments());
    act(() => { result.current.createDocument('# One'); });
    act(() => { result.current.createDocument('# Two'); });
    return result;
  };
  const idOf = (title: string) => readIndex().find((info) => info.title === title)!.id;

  it('saves pending edits before switching documents', () => {
    const result = start();
    act(() => result.current.setText('# Two, edited'));
    const id = result.current.current.id;
    act(() => result.current.openDocument(idOf('One')));
    expect(result.current.current.text).toBe('# One');
    expect(readText(id)).toBe('# Two, edited');
    expect(readIndex().find((info) => info.id === id)?.title).toBe('Two, edited');
  });

  it('restores a deleted document exactly', () => {
    const result = start();
    const id = idOf('Two');
    let deleted: ReturnType<typeof result.current.deleteDocument> = null;
    act(() => { deleted = result.current.deleteDocument(id); });
    expect(readText(id)).toBeNull();
    expect(result.current.current.id).not.toBe(id);
    act(() => result.current.restoreDocument(deleted!));
    expect(result.current.current).toEqual({ id, text: '# Two' });
  });

  it('always leaves a document open', () => {
    const result = start();
    for (const { id } of readIndex()) act(() => { result.current.deleteDocument(id); });
    expect(result.current.documents).toHaveLength(1);
    expect(result.current.current.text).toBe('');
  });

  it('keeps a chosen name until it is cleared', () => {
    const result = start();
    const { id } = result.current.current;
    act(() => result.current.renameDocument(id, 'Plan'));
    act(() => result.current.setText('# Something else'));
    act(() => result.current.openDocument(idOf('One')));
    expect(readIndex().find((info) => info.id === id)?.title).toBe('Plan');
    act(() => result.current.renameDocument(id, ' '));
    expect(readIndex().find((info) => info.id === id)?.title).toBe('Something else');
  });

  it('does not lose documents created in another tab', () => {
    const first = start();
    const second = renderHook(() => useDocuments()).result;
    act(() => { second.current.createDocument('# From second tab'); });
    act(() => { first.current.createDocument('# From first tab'); });
    expect(readIndex().map(({ title }) => title)).toEqual(expect.arrayContaining(['From second tab', 'From first tab', 'One', 'Two']));
  });
});

describe('titles and backups', () => {
  it('reads a title from Markdown', () => {
    expect(titleFromText('intro\n\n## **Big** [plan](x) ##')).toBe('Big plan');
    expect(titleFromText('---\ntitle: x\n---\n- first *item*')).toBe('first item');
    expect(titleFromText('\n---\n')).toBe('');
  });

  it('restores what it backed up and rejects other JSON', () => {
    renderHook(() => useDocuments()).result.current.createDocument('# مرحبا');
    expect(parseBackup(createBackup())).toContainEqual({ title: 'مرحبا', text: '# مرحبا' });
    expect(parseBackup('{"a":1}')).toBeNull();
    expect(parseBackup('not json')).toBeNull();
  });
});
