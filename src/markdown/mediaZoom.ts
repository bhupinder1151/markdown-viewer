export const MIN_MEDIA_ZOOM = 50;
export const MAX_MEDIA_ZOOM = 200;
export const MEDIA_ZOOM_STEP = 25;
export const DEFAULT_MEDIA_ZOOM = 100;

export function clampMediaZoom(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MEDIA_ZOOM;
  const snapped = Math.round(value / MEDIA_ZOOM_STEP) * MEDIA_ZOOM_STEP;
  return Math.min(MAX_MEDIA_ZOOM, Math.max(MIN_MEDIA_ZOOM, snapped));
}
