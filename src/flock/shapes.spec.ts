import { describe, expect, it } from 'vitest';
import { cloud, fromMask, globe, knot } from './shapes';

/** Repeatable stand-in for Math.random. */
function sequence(): () => number {
  let state = 1;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

describe.each([['cloud', cloud], ['knot', knot], ['globe', globe]] as const)('%s', (_name, create) => {
  it('gives finite points that fit the view', () => {
    const points = create(5_000, sequence());
    expect(points).toHaveLength(15_000);
    expect(points.every((value) => Number.isFinite(value) && Math.abs(value) < 1.7)).toBe(true);
  });
});

describe('fromMask', () => {
  it('puts points only inside the opaque pixels', () => {
    // A 4x2 mask in which only the top right pixel is filled.
    const mask = { width: 4, height: 2, alpha: new Uint8Array([0, 0, 0, 255, 0, 0, 0, 0]) };
    const points = fromMask(mask, 500, sequence(), 4)!;
    for (let index = 0; index < points.length; index += 3) {
      expect(points[index]).toBeGreaterThanOrEqual(1);
      expect(points[index]).toBeLessThanOrEqual(2);
      expect(points[index + 1]).toBeGreaterThanOrEqual(0);
      expect(points[index + 1]).toBeLessThanOrEqual(1);
    }
  });

  it('returns null when there is nothing to draw', () => {
    expect(fromMask({ width: 2, height: 1, alpha: new Uint8Array(2) }, 10, sequence(), 1)).toBeNull();
  });
});
