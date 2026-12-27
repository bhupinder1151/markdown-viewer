import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLanguage, t } from '../i18n';
import { safeFileName } from './download';
import { errorReport, readErrorLog, recordError } from './errorLog';
import { standaloneHtml } from './exportHtml';
import { readTextFile } from './readTextFile';

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

const fakeFile = (name: string, content: string, size = content.length) => ({ name, size, text: async () => content }) as File;

describe('readTextFile', () => {
  it('normalises line endings and removes a byte order mark', async () => {
    expect(await readTextFile(fakeFile('a.md', '\uFEFFone\r\ntwo\rthree'))).toBe('one\ntwo\nthree');
  });

  it('refuses binary and oversized files with a readable reason', async () => {
    await expect(readTextFile(fakeFile('photo.md', 'x\0y'))).rejects.toThrow('photo.md does not look like a text file');
    await expect(readTextFile(fakeFile('big.md', '', 9e6))).rejects.toThrow(/big\.md is larger than 5/);
  });
});

describe('safeFileName', () => {
  it('removes characters that file systems reject and keeps other scripts', () => {
    expect(safeFileName('a/b: c?')).toBe('a b c');
    expect(safeFileName('خطة 2026')).toBe('خطة 2026');
    expect(safeFileName('..')).toBe('document');
  });
});

describe('error log', () => {
  it('keeps the most recent 20 errors on the device', () => {
    for (let index = 0; index < 25; index += 1) recordError('test', new Error(`error ${index}`));
    expect(readErrorLog()).toHaveLength(20);
    expect(readErrorLog().at(-1)?.message).toBe('error 24');
    expect(errorReport()).toContain('error 24');
  });

  it('survives damaged storage', () => {
    localStorage.setItem('markdown-viewer:errors', '{broken');
    expect(readErrorLog()).toEqual([]);
  });
});

describe('language', () => {
  it('fills in values and sets the page language', () => {
    expect(t('image.missingNamed', { alt: 'Map' })).toBe('Image not available: Map');
    const root = document.createElement('html');
    applyLanguage(root);
    expect([root.lang, root.dir]).toEqual(['en', 'ltr']);
  });
});

describe('standaloneHtml', () => {
  it('escapes the title and leaves out on-screen controls', () => {
    const preview = document.createElement('div');
    preview.innerHTML = '<article><h1>Hi</h1><header class="markdown-preview__block-toolbar"><button>Copy</button></header></article>';
    const html = standaloneHtml(preview, '<b>x</b>');
    expect(html).toContain('<title>&lt;b&gt;x&lt;/b&gt;</title>');
    expect(html).toContain('<h1>Hi</h1>');
    expect(html).not.toContain('<button');
  });
});
