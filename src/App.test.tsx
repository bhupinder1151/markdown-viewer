import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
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
