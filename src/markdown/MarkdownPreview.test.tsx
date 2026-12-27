import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MarkdownPreview from './MarkdownPreview';

vi.mock('mermaid', () => ({ default: { initialize: () => undefined, render: async () => ({ svg: '<svg style="max-width: 300px"></svg>' }) } }));

const originalRequestFullscreen = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'requestFullscreen');
const originalExitFullscreen = Object.getOwnPropertyDescriptor(document, 'exitFullscreen');

afterEach(() => {
  if (originalRequestFullscreen) Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', originalRequestFullscreen);
  else Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen');
  if (originalExitFullscreen) Object.defineProperty(document, 'exitFullscreen', originalExitFullscreen);
  else Reflect.deleteProperty(document, 'exitFullscreen');
  vi.restoreAllMocks();
});

describe('preview media zoom', () => {
  it('zooms images and code independently and resets only the selected item', () => {
    render(
      <MarkdownPreview
        markdown={'![Sample image](/sample.svg)\n\n```ts\nconst answer = 42\n```'}
        theme="light"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in code block' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');
    expect(screen.getByLabelText('Code block zoom level')).toHaveTextContent('125%');

    fireEvent.click(screen.getByRole('button', { name: 'Reset code block zoom' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');
    expect(screen.getByLabelText('Code block zoom level')).toHaveTextContent('100%');
  });

  it('stops media zoom at 200 percent', () => {
    render(<MarkdownPreview markdown={'![Sample image](/sample.svg)'} theme="light" />);
    const zoomIn = screen.getByRole('button', { name: 'Zoom in image' });

    for (let click = 0; click < 6; click += 1) fireEvent.click(zoomIn);

    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('200%');
    expect(zoomIn).toBeDisabled();
  });

  it('stops media zoom at 50 percent', () => {
    render(<MarkdownPreview markdown={'![Sample image](/sample.svg)'} theme="light" />);
    const zoomOut = screen.getByRole('button', { name: 'Zoom out image' });

    for (let click = 0; click < 6; click += 1) fireEvent.click(zoomOut);

    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('50%');
    expect(zoomOut).toBeDisabled();
  });

  it('lets a zoomed image be panned with a pointer drag', () => {
    render(<MarkdownPreview markdown={'![Sample image](/sample.svg)'} theme="light" />);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand image fullscreen' }));
    const image = screen.getByRole('img', { name: 'Sample image' });
    const viewer = image.parentElement!;

    fireEvent.pointerDown(image, { button: 0, pointerId: 3, clientX: 120, clientY: 90 });
    fireEvent.pointerMove(image, { pointerId: 3, clientX: 60, clientY: 45 });

    expect(viewer.scrollLeft).toBe(60);
    expect(viewer.scrollTop).toBe(45);
    expect(viewer).toHaveClass('markdown-preview__image-viewer--expanded');
  });

  it('lets a zoomed Mermaid diagram be panned with a pointer drag', async () => {
    render(<MarkdownPreview markdown={'```mermaid\nflowchart LR\n A --> B\n```'} theme="light" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Zoom in diagram' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand diagram fullscreen' }));
    await screen.findByRole('button', { name: 'Close diagram fullscreen' });
    const viewport = document.querySelector('.markdown-preview__diagram-svg')!;

    fireEvent.pointerDown(viewport, { button: 0, pointerId: 4, clientX: 160, clientY: 100 });
    fireEvent.pointerMove(viewport, { pointerId: 4, clientX: 80, clientY: 55 });

    expect(viewport.scrollLeft).toBe(80);
    expect(viewport.scrollTop).toBe(45);
    expect(document.querySelector('.markdown-preview__diagram')).toHaveClass('markdown-preview__diagram--expanded');
  });

  it('keeps zoom controls available in fullscreen and resets zoom when fullscreen closes', async () => {
    let fullscreenElement: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenElement,
    });
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: vi.fn(async function (this: HTMLElement) {
      fullscreenElement = this;
      document.dispatchEvent(new Event('fullscreenchange'));
      }),
    });
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: vi.fn(async () => {
      fullscreenElement = null;
      document.dispatchEvent(new Event('fullscreenchange'));
      }),
    });

    render(<MarkdownPreview markdown={'![Sample image](/sample.svg)'} theme="light" />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand image fullscreen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));

    expect(screen.getByRole('button', { name: 'Zoom in image' })).toBeInTheDocument();
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');

    fireEvent.click(screen.getByRole('button', { name: 'Close image fullscreen' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('100%');

    vi.restoreAllMocks();
  });

  it('opens an in-app expanded view when the browser denies fullscreen', async () => {
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: vi.fn(async () => { throw new Error('fullscreen unavailable'); }),
    });

    render(<MarkdownPreview markdown={'![Sample image](/sample.svg)'} theme="light" />);
    fireEvent.click(screen.getByRole('button', { name: 'Expand image fullscreen' }));

    expect(await screen.findByRole('button', { name: 'Close image fullscreen' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');
    fireEvent.click(screen.getByRole('button', { name: 'Close image fullscreen' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('100%');

    vi.restoreAllMocks();
  });

  it('provides independent zoom controls for Mermaid diagrams', async () => {
    render(<MarkdownPreview markdown={'```mermaid\nflowchart LR\n A --> B\n```'} theme="light" />);
    const zoomIn = await screen.findByRole('button', { name: 'Zoom in diagram' });

    fireEvent.click(zoomIn);

    expect(screen.getByLabelText('Diagram zoom level')).toHaveTextContent('125%');
  });

  it('removes Mermaid’s initial width cap so zoom can enlarge the diagram', async () => {
    render(<MarkdownPreview markdown={'```mermaid\nflowchart LR\n A --> B\n```'} theme="light" />);

    await waitFor(() => expect(document.querySelector('.markdown-preview__diagram-svg svg')?.getAttribute('style')).toBe(''));
  });

  it('keeps expanded diagrams vertically scrollable instead of capping them to the viewport', async () => {
    render(<MarkdownPreview markdown={'```mermaid\nflowchart TB\n A --> B\n B --> C\n```'} theme="light" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Zoom in diagram' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand diagram fullscreen' }));
    const viewport = document.querySelector('.markdown-preview__diagram-svg')!;
    const svg = viewport.querySelector('svg')!;

    expect(viewport).toHaveClass('markdown-preview__pan-enabled');
    expect(getComputedStyle(viewport).maxHeight).toBe('none');
    expect(getComputedStyle(svg).maxHeight).toBe('none');
  });
});

describe('links inside a document', () => {
  it('connects footnote references and back links', () => {
    const { container } = render(<MarkdownPreview markdown={'Text[^1]\n\n[^1]: Note'} theme="light" />);
    const links = [...container.querySelectorAll('a[href^="#"]')];
    expect(links).toHaveLength(2);
    for (const link of links) expect(container.querySelector(link.getAttribute('href')!)).not.toBeNull();
  });

  it('keeps relative addresses and drops unsafe schemes', () => {
    const { container } = render(<MarkdownPreview markdown={'![x](sample.svg) [a](docs/a.md) [b](javascript:alert(1)) [c](data:text/html,x)'} theme="light" />);
    expect(container.querySelector('img')).toHaveAttribute('src', 'sample.svg');
    expect([...container.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['docs/a.md', null, null]);
  });
});
