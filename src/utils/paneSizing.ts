export const MIN_PANE_WIDTH = 320;
export const SPLITTER_WIDTH = 10;

export function getEditorRatioBounds(workspaceWidth: number) {
  const usableWidth = workspaceWidth - SPLITTER_WIDTH;
  if (!Number.isFinite(usableWidth) || usableWidth < MIN_PANE_WIDTH * 2) {
    return { min: 0.5, max: 0.5 };
  }

  const min = MIN_PANE_WIDTH / usableWidth;
  return { min, max: 1 - min };
}

export function clampEditorRatio(requestedRatio: number, workspaceWidth: number): number {
  if (!Number.isFinite(requestedRatio)) return 0.5;
  const { min, max } = getEditorRatioBounds(workspaceWidth);
  return Math.min(max, Math.max(min, requestedRatio));
}
