import { describe, expect, it } from 'vitest';
import { reconcileBlocks } from './reconcileBlocks';

describe('reconcileBlocks', () => {
  const start = reconcileBlocks([], ['a', 'b', 'c']);

  it('keeps every other block when one changes', () => {
    const next = reconcileBlocks(start, ['a', 'B', 'c']);
    expect(next.map(({ id }) => id)).toEqual(start.map(({ id }) => id));
    expect(next[0]).toBe(start[0]);
    expect(next[2]).toBe(start[2]);
  });

  it('keeps the blocks around an insertion or a removal', () => {
    const added = reconcileBlocks(start, ['a', 'new', 'b', 'c']);
    expect([added[0], added[2], added[3]]).toEqual(start);
    expect(reconcileBlocks(start, ['a', 'c'])).toEqual([start[0], start[2]]);
  });

  it('gives repeated blocks unique ids', () => {
    const next = reconcileBlocks(start, ['a', 'a', 'a', 'c', 'c']);
    expect(new Set(next.map(({ id }) => id)).size).toBe(5);
  });
});
