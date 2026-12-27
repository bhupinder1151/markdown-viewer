import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('workspace pane controls', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('markdown-viewer:draft', '# Test document');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
  });

  it('resizes the panes from the keyboard without crossing their minimum widths', () => {
    render(<App />);
    const splitter = screen.getByRole('separator', { name: /resize editor and preview/i });
    const minRatio = Math.round((320 / (1280 - 10)) * 100);
    expect(Number(splitter.getAttribute('aria-valuemin'))).toBe(minRatio);
    expect(Number(splitter.getAttribute('aria-valuemax'))).toBe(100 - minRatio);

    fireEvent.keyDown(splitter, { key: 'ArrowRight' });
    expect(Number(splitter.getAttribute('aria-valuenow'))).toBeGreaterThan(50);

    fireEvent.keyDown(splitter, { key: 'Home' });
    expect(splitter.getAttribute('aria-valuenow')).toBe(splitter.getAttribute('aria-valuemin'));
    fireEvent.keyDown(splitter, { key: 'End' });
    expect(splitter.getAttribute('aria-valuenow')).toBe(splitter.getAttribute('aria-valuemax'));
  });

  it('clamps a saved divider ratio to both minimum widths', () => {
    localStorage.setItem('markdown-viewer:split-ratio', '0.99');
    render(<App />);
    const splitter = screen.getByRole('separator', { name: /resize editor and preview/i });

    expect(splitter.getAttribute('aria-valuenow')).toBe(splitter.getAttribute('aria-valuemax'));
  });

  it('allocates all workspace width when either pane reaches its minimum', () => {
    localStorage.setItem('markdown-viewer:split-ratio', '0.99');
    render(<App />);
    const columns = document.querySelector('.workspace')?.getAttribute('style') ?? '';

    expect(columns).toContain('calc(');
    expect(columns).not.toContain('fr');
  });

  it('keeps the desktop divider preference while mobile tabs hide the splitter', () => {
    localStorage.setItem('markdown-viewer:split-ratio', '0.62');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    render(<App />);

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    fireEvent(window, new Event('resize'));

    expect(screen.getByRole('separator', { name: /resize editor and preview/i })).toHaveAttribute('aria-valuenow', '62');
  });

  it('expands the editor and restores the split view with Escape', () => {
    render(<App />);
    const expand = screen.getByRole('button', { name: /expand editor/i });
    expand.focus();
    fireEvent.click(expand);

    expect(document.querySelector('.workspace')).toHaveClass('workspace--editor-expanded');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.querySelector('.workspace')).not.toHaveClass('workspace--editor-expanded');
    expect(expand).toHaveFocus();
  });
});

describe('files, printing and scrolling', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  const chooseFile = (content: string) =>
    fireEvent.change(screen.getByLabelText('Markdown file'), { target: { files: [{ name: 'notes.md', text: async () => content }] } });

  const savedTexts = () => Object.keys(localStorage).filter((key) => key.startsWith('markdown-viewer:document:')).map((key) => localStorage.getItem(key));

  it('opens a file as a new document and keeps the existing one', async () => {
    localStorage.setItem('markdown-viewer:draft', '# Mine');
    render(<App />);
    chooseFile('# From disk');
    expect(await screen.findByRole('heading', { name: 'From disk' })).toBeInTheDocument();
    expect(savedTexts().sort()).toEqual(['# From disk', '# Mine']);
    expect(screen.getByRole('button', { name: 'Documents. Current: notes' })).toBeInTheDocument();
  });

  it('prints in the light theme and then restores the chosen theme', async () => {
    localStorage.setItem('markdown-viewer:theme', 'dark');
    localStorage.setItem('markdown-viewer:draft', '# Print me');
    const print = vi.fn(() => {
      expect(screen.getByLabelText('Rendered Markdown preview')).toHaveClass('markdown-preview--light');
    });
    window.print = print;
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    fireEvent.click(screen.getByRole('button', { name: /export pdf/i }));
    await waitFor(() => expect(print).toHaveBeenCalledOnce());
    fireEvent(window, new Event('afterprint'));
    expect(screen.getByLabelText('Rendered Markdown preview')).toHaveClass('markdown-preview--dark');
  });

  it('says so when the browser has no room, and keeps the open document', async () => {
    localStorage.setItem('markdown-viewer:draft', '# Mine');
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    render(<App />);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    chooseFile('# From disk');
    await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringMatching(/no room/i)));
    expect(await screen.findByRole('heading', { name: 'Mine' })).toBeInTheDocument();
  });

  it('follows changes saved by another tab', async () => {
    render(<App />);
    const key = `markdown-viewer:document:${localStorage.getItem('markdown-viewer:current-document')}`;
    fireEvent(window, new StorageEvent('storage', { key, newValue: '# Other tab' }));
    expect(await screen.findByRole('heading', { name: 'Other tab' })).toBeInTheDocument();
  });

  it('remembers the sync scroll setting', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('checkbox', { name: /sync scroll/i }));
    expect(localStorage.getItem('markdown-viewer:sync-scroll')).toBe('true');
  });

  it('restores an even split when the divider is double-clicked', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    localStorage.setItem('markdown-viewer:split-ratio', '0.62');
    render(<App />);
    const splitter = screen.getByRole('separator', { name: /resize editor and preview/i });
    fireEvent.doubleClick(splitter);
    expect(splitter).toHaveAttribute('aria-valuenow', '50');
  });
});

describe('menus, help and theme', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('markdown-viewer:draft', '# Doc'); });

  it('closes the export menu with Escape and returns focus to its button', () => {
    render(<App />);
    const button = screen.getByRole('button', { name: 'Export' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('remembers the chosen theme', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('markdown-viewer:theme')).toBe('dark');
  });

  it('gives every button an accessible name', () => {
    render(<App />);
    for (const button of screen.getAllByRole('button')) expect(button).toHaveAccessibleName();
  });
});
