import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FUR, JAR_TOP, JarSim, JarView, pompomCount, pourInterval, settledJar, stretch } from './jarSim';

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
  it('keeps a full jar below the rim for every goal it shows one-to-one', () => {
    for (let capacity = 12; capacity <= 100; capacity++) {
      const { balls } = settledJar(capacity, capacity);
      assert.equal(balls.length, capacity);
      for (const b of balls) assert.ok(b.y + b.r < JAR_TOP + 10, `goal ${capacity}: ball ${b.id} at y=${b.y}`);
    }
  });
  it('hands out independent copies', () => {
    const a = settledJar(5, 50);
    a.balls[0].x = 999;
    assert.notEqual(settledJar(5, 50).balls[0].x, 999);
  });
});

describe('fur stays inside the drawn jar', () => {
  const view = new JarView(300, 380, 60);
  const outline = view.body().slice(1, -1).split('L').map((p) => p.split(' ').map(Number));

  /** How far outside the outline a point is; 0 inside. */
  function outside(x: number, y: number): number {
    let inside = false;
    let nearest = Infinity;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, ay] = outline[i], [bx, by] = outline[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      const len = (bx - ax) ** 2 + (by - ay) ** 2;
      const t = len ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len)) : 0;
      nearest = Math.min(nearest, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    }
    return inside ? 0 : nearest;
  }

  function worst(sim: JarSim): number {
    let max = 0;
    for (const b of sim.balls) {
      if (b.y + b.r * FUR > JAR_TOP - 15) continue; // passing through the open neck
      const p = view.project(b.x, b.y, b.z);
      for (let a = 0; a < 6.28; a += 0.2) {
        max = Math.max(max, outside(
          p.x + Math.cos(a) * b.r * FUR * p.s * stretch(b),
          p.y + Math.sin(a) * b.r * FUR * p.s * (1 - b.q),
        ));
      }
    }
    return max;
  }

  for (const capacity of [12, 24, 50, 100]) {
    it(`while ${capacity} pour in, settle and are shaken`, () => {
      const sim = new JarSim(capacity);
      const every = Math.round(pourInterval(capacity) * 120);
      let max = 0;
      for (let i = 0; i < every * capacity + 500; i++) {
        if (i % every === 0 && sim.balls.length < capacity) sim.spawn();
        if (i === every * capacity + 250) sim.kick();
        sim.step();
        if (i % 5 === 0) max = Math.max(max, worst(sim));
      }
      assert.equal(sim.balls.length, capacity);
      // The glass line itself is 1.75px to each side.
      assert.ok(max < 1.75, `fur reaches ${max.toFixed(1)}px outside`);
    });
  }
});
