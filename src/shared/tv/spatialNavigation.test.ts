import { describe, expect, it } from 'vitest';

import { findBestCandidate, scoreCandidate, type Rect } from './spatialNavigation';

function box(left: number, top: number, width = 100, height = 100): Rect {
  return { left, top, right: left + width, bottom: top + height };
}

describe('scoreCandidate', () => {
  const origin = box(100, 100);

  it('rejects candidates in the opposite direction', () => {
    expect(scoreCandidate(origin, box(0, 100), 'right')).toBeNull();
    expect(scoreCandidate(origin, box(300, 100), 'left')).toBeNull();
    expect(scoreCandidate(origin, box(100, 0), 'down')).toBeNull();
    expect(scoreCandidate(origin, box(100, 300), 'up')).toBeNull();
  });

  it('accepts candidates in the requested direction', () => {
    expect(scoreCandidate(origin, box(250, 100), 'right')).not.toBeNull();
    expect(scoreCandidate(origin, box(-100, 100), 'left')).not.toBeNull();
    expect(scoreCandidate(origin, box(100, 250), 'down')).not.toBeNull();
    expect(scoreCandidate(origin, box(100, -100), 'up')).not.toBeNull();
  });
});

describe('findBestCandidate', () => {
  it('moves to the adjacent card of the same row', () => {
    const row = [box(0, 0), box(120, 0), box(240, 0), box(360, 0)];
    const candidates = row.map((rect, index) => ({ item: index, rect }));
    expect(findBestCandidate(row[1], candidates, 'right')).toBe(2);
    expect(findBestCandidate(row[1], candidates, 'left')).toBe(0);
  });

  it('goes down to the most aligned card of the next row, not the nearest corner', () => {
    const origin = box(240, 0);
    const nextRow = [box(0, 200), box(120, 200), box(250, 200), box(370, 200)];
    const candidates = nextRow.map((rect, index) => ({ item: index, rect }));
    expect(findBestCandidate(origin, candidates, 'down')).toBe(2);
  });

  it('prefers an overlapping element far away over a closer misaligned one', () => {
    // Sidebar item on the left, content far on the right at the same height,
    // and a small element slightly closer but much lower.
    const origin = box(0, 300, 60, 60);
    const aligned = { item: 'aligned', rect: box(400, 310, 200, 40) };
    const misaligned = { item: 'misaligned', rect: box(100, 700, 40, 40) };
    expect(findBestCandidate(origin, [misaligned, aligned], 'right')).toBe('aligned');
  });

  it('returns null at the edge', () => {
    const origin = box(0, 0);
    expect(findBestCandidate(origin, [{ item: 1, rect: box(200, 0) }], 'left')).toBeNull();
  });
});
