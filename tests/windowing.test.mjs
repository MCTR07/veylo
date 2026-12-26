import test from "node:test";
import assert from "node:assert/strict";
import { rowOffsets, visibleRows } from "../src/windowing.ts";
test("mixed row heights produce exact offsets and a bounded visible range", () => {
  const offsets = rowOffsets([40, 80, 160, 60, 40]);
  assert.deepEqual(offsets, [0, 40, 120, 280, 340, 380]);
  assert.deepEqual(visibleRows(offsets, 40, 80, [], 0), [1]);
  assert.deepEqual(visibleRows(offsets, 119, 2, [], 0), [1, 2]);
  assert.deepEqual(visibleRows(offsets, 280, 100, [1, 3, 5, -1], 0), [1, 3, 4]);
  assert.deepEqual(visibleRows([0], 0, 40), []);
  assert.throws(() => rowOffsets([80, 0, 60]));
  assert.throws(() => rowOffsets([NaN]));
});
test("all scroll positions cover the viewport, pin focus and retain the same total height", () => {
  const sizes = Array.from({ length: 1900 }, (_, i) => 40 + (i % 5) * 9);
  const offsets = rowOffsets(sizes);
  for (let y = 0; y < offsets.at(-1); y += 371) {
    const indices = visibleRows(offsets, y, 800, [0, 1899]);
    assert.ok(indices.length < 50);
    assert.equal(indices[0], 0);
    assert.equal(indices.at(-1), 1899);
    let last = 0,
      height = 0;
    for (const i of indices) {
      assert.ok(i >= last);
      height += offsets[i] - offsets[last] + sizes[i];
      last = i + 1;
    }
    assert.equal(height, offsets.at(-1));
    assert.ok(
      sizes.every(
        (size, i) =>
          offsets[i] >= y + 800 ||
          offsets[i] + size <= y ||
          indices.includes(i),
      ),
    );
  }
});

import { datePage } from "../src/windowing.ts";
test("day paging clamps after deletion and uses global row positions", () => {
  assert.deepEqual(datePage(0, 1), { first: 0, end: 0, page: 0, pages: 1 });
  assert.deepEqual(datePage(100, 1), { first: 0, end: 100, page: 0, pages: 1 });
  assert.deepEqual(datePage(101, 3), {
    first: 80,
    end: 101,
    page: 2,
    pages: 3,
  });
  assert.deepEqual(datePage(1900, 47), {
    first: 1880,
    end: 1900,
    page: 47,
    pages: 48,
  });
  assert.deepEqual(datePage(1900, -5), {
    first: 0,
    end: 40,
    page: 0,
    pages: 48,
  });
});
