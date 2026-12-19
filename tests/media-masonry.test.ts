import assert from "node:assert/strict";
import test from "node:test";
import { computeTwoColumnMasonry } from "../src/scripts/layout-runtime/media-masonry.ts";

test("computeTwoColumnMasonry places mixed landscape and portrait items into the shorter column", () => {
  const result = computeTwoColumnMasonry(
    [260, 260, 260, 460, 260, 260],
    345,
    14,
  );

  assert.deepEqual(result.positions, [
    { left: 0, top: 0, column: 0 },
    { left: 359, top: 0, column: 1 },
    { left: 0, top: 274, column: 0 },
    { left: 359, top: 274, column: 1 },
    { left: 0, top: 548, column: 0 },
    { left: 359, top: 748, column: 1 },
  ]);
  // Column 0 ends at 548 + 260 = 808; column 1 ends at 748 + 260 = 1008.
  assert.equal(result.totalHeight, 1008);
});

test("computeTwoColumnMasonry handles equal heights, odd counts, and zero-height items", () => {
  const equalOdd = computeTwoColumnMasonry([200, 200, 200], 300, 12);
  assert.deepEqual(equalOdd.positions, [
    { left: 0, top: 0, column: 0 },
    { left: 312, top: 0, column: 1 },
    { left: 0, top: 212, column: 0 },
  ]);
  assert.equal(equalOdd.totalHeight, 412);

  const zeroItems = computeTwoColumnMasonry([0, 150, -20, 150], 300, 12);
  assert.deepEqual(zeroItems.positions, [
    { left: 0, top: 0, column: 0 },
    { left: 0, top: 0, column: 0 },
    { left: 312, top: 0, column: 1 },
    { left: 312, top: 0, column: 1 },
  ]);
  assert.equal(zeroItems.totalHeight, 150);

  const empty = computeTwoColumnMasonry([], 300, 12);
  assert.deepEqual(empty.positions, []);
  assert.equal(empty.totalHeight, 0);
});
