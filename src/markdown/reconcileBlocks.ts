export interface Block { id: number; json: string }

let nextId = 1

/**
 * Matches new blocks to the ones on screen so an edit re-renders only what changed. Unchanged blocks
 * at the start and end keep their identity; blocks in between are paired in order, which preserves
 * state such as zoom while the block being edited changes.
 */
export function reconcileBlocks(previous: Block[], next: string[]): Block[] {
  let start = 0
  while (start < previous.length && start < next.length && previous[start].json === next[start]) start += 1
  let end = 0
  while (
    end < previous.length - start && end < next.length - start
    && previous[previous.length - 1 - end].json === next[next.length - 1 - end]
  ) end += 1

  const middle = previous.slice(start, previous.length - end)
  return next.map((json, index) => {
    if (index < start) return previous[index]
    if (index >= next.length - end) return previous[previous.length - (next.length - index)]
    return { id: middle[index - start]?.id ?? nextId++, json }
  })
}
