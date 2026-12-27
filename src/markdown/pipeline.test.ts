import { describe, expect, it } from 'vitest';
import { countWords, renderMarkdown } from './pipeline';

describe('renderMarkdown summary', () => {
  it('lists headings with their level and source line', () => {
    const { outline } = renderMarkdown('# One\n\ntext\n\n## _Two_\n\n```\n# not a heading\n```');
    expect(outline).toEqual([
      { id: 'user-content-one', depth: 1, text: 'One', line: 1 },
      { id: 'user-content-two', depth: 2, text: 'Two', line: 5 },
    ]);
  });

  it('counts words a reader reads, not code or addresses', () => {
    expect(renderMarkdown('# Two words\n\nThen **three** [more](https://example.com/a/b) here.\n\n```js\nconst ignored = 1\n```').words).toBe(6);
    expect(renderMarkdown('').words).toBe(0);
  });

  it('counts languages written without spaces', () => {
    expect(countWords('我喜欢读书')).toBeGreaterThan(1);
  });
});
