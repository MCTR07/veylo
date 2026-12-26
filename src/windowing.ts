// Prefix offsets permit variable-height rows and a binary search on each scroll.
export function rowOffsets(sizes: number[]) {
  const cumulative = [0];
  for (const height of sizes) {
    if (!Number.isFinite(height) || height <= 0)
      throw Error("Invalid row height");
    cumulative.push(cumulative[cumulative.length - 1] + height);
  }
  return cumulative;
}
export function visibleRows(
  offsets: number[],
  top: number,
  height: number,
  pinned: number[] = [],
  buffer = 6,
) {
  const count = offsets.length - 1;
  if (count <= 0) return [];
  function firstAtOrAfter(y: number) {
    let a = 0,
      b = count;
    while (a < b) {
      const i = (a + b) >>> 1;
      if (offsets[i] < y) a = i + 1;
      else b = i;
    }
    return a;
  }
  const start = firstAtOrAfter(Math.max(0, top));
  const low = Math.max(0, start - (offsets[start] === top ? 0 : 1) - buffer);
  const high = Math.min(count, firstAtOrAfter(top + height) + buffer);
  const result = new Set(
    pinned.filter((i) => Number.isInteger(i) && i >= 0 && i < count),
  );
  for (let i = low; i < high; i++) result.add(i);
  return [...result].sort((a, b) => a - b);
}

// Page per date, keeping position numbers relative to the complete day.
export const daySize = 40;
export function datePage(total: number, requested: number) {
  const pages = total > 100 ? Math.ceil(total / daySize) : 1;
  const page = Math.min(Math.max(requested, 0), pages - 1);
  const first = page * daySize;
  const end = pages === 1 ? total : Math.min(total, first + daySize);
  return { first, end, page, pages };
}
