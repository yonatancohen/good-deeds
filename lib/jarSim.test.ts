import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JAR_TOP, pompomCount, settledJar } from './jarSim';

describe('pompomCount', () => {
  it('shows one pompom per point when the goal fits', () => {
    assert.equal(pompomCount(34, 50, 50), 34);
    assert.equal(pompomCount(60, 50, 50), 50);
  });
  it('scales down larger goals, but never hides a first point', () => {
    assert.equal(pompomCount(100, 200, 50), 25);
    assert.equal(pompomCount(1, 1000, 50), 1);
    assert.equal(pompomCount(1000, 1000, 50), 50);
  });
  it('is empty with no points or no goal', () => {
    assert.equal(pompomCount(0, 50, 50), 0);
    assert.equal(pompomCount(10, 0, 50), 0);
  });
});

describe('settledJar', () => {
  for (const capacity of [50, 100]) {
    it(`keeps a full jar of ${capacity} below the rim and inside the glass`, () => {
      const { balls } = settledJar(capacity, capacity);
      assert.equal(balls.length, capacity);
      for (const b of balls) {
        assert.ok(b.y + b.r < JAR_TOP + 10, `ball ${b.id} at y=${b.y}`);
        assert.ok(b.y >= b.r - 1);
        assert.ok(Math.hypot(b.x, b.z) + b.r <= 101);
      }
    });
  }
  it('hands out independent copies', () => {
    const a = settledJar(5, 50);
    a.balls[0].x = 999;
    assert.notEqual(settledJar(5, 50).balls[0].x, 999);
  });
});
