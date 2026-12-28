export function reorderWindow(count: number, rowHeight: number, offset: number, viewport: number) {
  const start = Math.max(0, Math.min(count, Math.floor(offset / rowHeight) - 2));
  const end = Math.min(count, Math.ceil((offset + (viewport || rowHeight * 8)) / rowHeight) + 2);
  return { start, end };
}
