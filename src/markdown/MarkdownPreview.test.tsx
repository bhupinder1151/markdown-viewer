import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MarkdownPreview, { type MarkdownPreviewProps } from './MarkdownPreview';

const measuredIn = vi.hoisted(() => [] as { id: string; classes: string; attached: boolean }[]);
vi.mock('mermaid', () => ({
  default: {
    initialize: () => undefined,
    render: async (id: string, _source: string, area?: HTMLElement) => {
      measuredIn.push({ id, classes: area?.className ?? '', attached: area?.parentElement === document.body });
      return { svg: '<svg style="max-width: 300px"></svg>' };
    },
  },
}));

/** Renders the preview and waits until it shows the document. */
async function show(props: MarkdownPreviewProps) {
  const view = render(<MarkdownPreview {...props} />);
  await waitFor(() => expect(view.container.querySelector('article')).toHaveAttribute('data-ready', 'true'));
  return view;
}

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
  it('zooms images and code independently and resets only the selected item', async () => {
    await show({ markdown: '![Sample image](/sample.svg)\n\n```ts\nconst answer = 42\n```', theme: 'light' });

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in code block' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');
    expect(screen.getByLabelText('Code block zoom level')).toHaveTextContent('125%');

    fireEvent.click(screen.getByRole('button', { name: '125% Reset code block zoom' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');
    expect(screen.getByLabelText('Code block zoom level')).toHaveTextContent('100%');
  });

  it('stops media zoom at 200 percent', async () => {
    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
    const zoomIn = screen.getByRole('button', { name: 'Zoom in image' });

    for (let click = 0; click < 6; click += 1) fireEvent.click(zoomIn);

    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('200%');
    expect(zoomIn).toBeDisabled();
  });

  it('stops media zoom at 50 percent', async () => {
    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
    const zoomOut = screen.getByRole('button', { name: 'Zoom out image' });

    for (let click = 0; click < 6; click += 1) fireEvent.click(zoomOut);

    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('50%');
    expect(zoomOut).toBeDisabled();
  });

  it('lets a zoomed image be panned with a pointer drag', async () => {
    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand image fullscreen' }));
    const image = screen.getByRole('img', { name: 'Sample image' });
    const viewer = image.parentElement!;

    fireEvent.pointerDown(image, { button: 0, pointerId: 3, clientX: 120, clientY: 90 });
    fireEvent.pointerMove(image, { pointerId: 3, clientX: 60, clientY: 45 });

    expect(viewer.scrollLeft).toBe(60);
    expect(viewer.scrollTop).toBe(45);
    expect(viewer.parentElement).toHaveClass('markdown-preview__image-viewer--expanded');
  });

  it('keeps the controls outside the part that scrolls', async () => {
    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
    const scroller = screen.getByRole('img', { name: 'Sample image' }).parentElement!;
    expect(scroller).not.toContainElement(screen.getByRole('button', { name: 'Zoom in image' }));
  });

  it('shows the same controls at every zoom level, so none move under a finger', async () => {
    await show({ markdown: '```ts\nconst answer = 42\n```', theme: 'light' });
    const before = screen.getAllByRole('button');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in code block' }));
    expect(screen.getAllByRole('button')).toEqual(before);
  });

  it('leaves touch scrolling of a zoomed image to the browser', async () => {
    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    const image = screen.getByRole('img', { name: 'Sample image' });
    const down = new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 120, clientY: 90 });
    Object.assign(down, { pointerId: 5, pointerType: 'touch' });
    fireEvent(image, down);
    fireEvent.pointerMove(image, { pointerId: 5, clientX: 60, clientY: 45 });
    expect(image.parentElement!.scrollLeft).toBe(0);
  });

  it('lets a zoomed Mermaid diagram be panned with a pointer drag', async () => {
    await show({ markdown: '```mermaid\nflowchart LR\n A --> B\n```', theme: 'light' });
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

    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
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

    await show({ markdown: '![Sample image](/sample.svg)', theme: 'light' });
    fireEvent.click(screen.getByRole('button', { name: 'Expand image fullscreen' }));

    expect(await screen.findByRole('button', { name: 'Close image fullscreen' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in image' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('125%');
    fireEvent.click(screen.getByRole('button', { name: 'Close image fullscreen' }));
    expect(screen.getByLabelText('Image zoom level')).toHaveTextContent('100%');

    vi.restoreAllMocks();
  });

  it('provides independent zoom controls for Mermaid diagrams', async () => {
    await show({ markdown: '```mermaid\nflowchart LR\n A --> B\n```', theme: 'light' });
    const zoomIn = await screen.findByRole('button', { name: 'Zoom in diagram' });

    fireEvent.click(zoomIn);

    expect(screen.getByLabelText('Diagram zoom level')).toHaveTextContent('125%');
  });

  it('measures diagram text with the styles it is shown in, so steps grow to fit their text', async () => {
    measuredIn.length = 0;
    await show({ markdown: '```mermaid\nflowchart LR\n A[handlePaymentConfirmation] --> B\n```', theme: 'light' });
    await waitFor(() => expect(document.querySelector('.markdown-preview__diagram-svg svg')).toBeInTheDocument());

    expect(measuredIn[0].attached).toBe(true);
    expect(measuredIn[0].classes).toContain('markdown-preview__diagram-text');
    expect(document.querySelector('.markdown-preview__diagram-svg')).toHaveClass('markdown-preview__diagram-text');
    await waitFor(() => expect(document.querySelector('.markdown-preview__diagram-measure')).toBeNull());
  });

  it('redraws a diagram under a new id when the theme changes', async () => {
    const markdown = '```mermaid\nflowchart LR\n A --> B\n```';
    measuredIn.length = 0;
    const view = await show({ markdown, theme: 'light' });
    await waitFor(() => expect(measuredIn).toHaveLength(1));
    view.rerender(<MarkdownPreview markdown={markdown} theme="dark" />);
    await waitFor(() => expect(measuredIn).toHaveLength(2));
    expect(measuredIn[1].id).not.toBe(measuredIn[0].id);
  });

  it('removes Mermaid’s initial width cap so zoom can enlarge the diagram', async () => {
    await show({ markdown: '```mermaid\nflowchart LR\n A --> B\n```', theme: 'light' });

    await waitFor(() => expect(document.querySelector('.markdown-preview__diagram-svg svg')?.getAttribute('style')).toBe(''));
  });

  it('keeps expanded diagrams vertically scrollable instead of capping them to the viewport', async () => {
    await show({ markdown: '```mermaid\nflowchart TB\n A --> B\n B --> C\n```', theme: 'light' });
    fireEvent.click(await screen.findByRole('button', { name: 'Zoom in diagram' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand diagram fullscreen' }));
    const viewport = document.querySelector('.markdown-preview__diagram-svg')!;
    const svg = viewport.querySelector('svg')!;

    expect(viewport).toHaveClass('markdown-preview__pan-enabled');
    expect(getComputedStyle(viewport).maxHeight).toBe('none');
    expect(getComputedStyle(svg).maxHeight).toBe('none');
  });
});

describe('document content', () => {
  const text = async (markdown: string) => (await show({ markdown, theme: 'light' })).container.querySelector('article')!;

  it('reads prices as text and formulas as maths', async () => {
    const article = await text('Costs $5 and $10, but $a+b$ is maths.');
    expect(article.querySelectorAll('.katex')).toHaveLength(1);
    expect(article).toHaveTextContent('Costs $5 and $10, but');
  });

  it('shows raw HTML as text instead of rendering or losing it', async () => {
    const article = await text('<img src=x onerror=alert(1)>\n\nA <b>bold</b> word<br>next\n\n<!-- note -->');
    expect(article.querySelector('img, b')).toBeNull();
    expect(article).toHaveTextContent('<img src=x onerror=alert(1)>');
    expect(article).toHaveTextContent('<b>bold</b>');
    expect(article).not.toHaveTextContent('note');
    expect(article.querySelector('br')).not.toBeNull();
  });

  it('hides front matter', async () => {
    const article = await text('---\ntitle: Secret\n---\n\n# Shown');
    expect(article).toHaveTextContent(/^Shown$/);
  });

  it('links to headings, including repeated and non-Latin ones', async () => {
    const article = await text('# Intro\n\n# Intro\n\n## مرحبا بك\n\n[one](#intro) [two](#intro-1) [three](#مرحبا-بك)');
    for (const link of article.querySelectorAll('a')) expect(document.getElementById(decodeURIComponent(link.getAttribute('href')!.slice(1)))).not.toBeNull();
  });

  it('gives task checkboxes a name', async () => {
    await text('- [x] a\n- [ ] b');
    expect(screen.getByRole('checkbox', { name: 'Completed task' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Task to do' })).not.toBeChecked();
  });

  it('says so when an image cannot be loaded', async () => {
    await text('![Team photo](missing.png)');
    fireEvent.error(screen.getByRole('img', { name: 'Team photo' }));
    expect(screen.getByText('Image not available: Team photo')).toBeInTheDocument();
  });
});

describe('links inside a document', () => {
  it('connects footnote references and back links', async () => {
    const { container } = await show({ markdown: 'Text[^1]\n\n[^1]: Note', theme: 'light' });
    const links = [...container.querySelectorAll('a[href^="#"]')];
    expect(links).toHaveLength(2);
    for (const link of links) expect(container.querySelector(link.getAttribute('href')!)).not.toBeNull();
  });

  it('keeps relative addresses and drops unsafe schemes', async () => {
    const { container } = await show({ markdown: '![x](sample.svg) [a](docs/a.md) [b](javascript:alert(1)) [c](data:text/html,x)', theme: 'light' });
    expect(container.querySelector('img')).toHaveAttribute('src', 'sample.svg');
    expect([...container.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['docs/a.md', null, null]);
  });
});
