/** Longest edge for a field photo before it is uploaded. */
export const PHOTO_MAX_EDGE = 1600;
/** JPEG quality used after the resize. */
export const PHOTO_JPEG_QUALITY = 0.7;

export function fittedSize(width: number, height: number, maxEdge = PHOTO_MAX_EDGE) {
  const longest = Math.max(width, height);
  if (longest <= maxEdge || longest === 0) return { width: Math.max(1, width), height: Math.max(1, height) };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
