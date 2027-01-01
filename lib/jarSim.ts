/**
 * The pompom jar: a small 3D ball simulation inside a glass jar, plus the
 * projection that turns it into 2D. No React and no platform APIs, so the web
 * canvas and the native view renderer share it.
 *
 * World units: the jar stands on y = 0, is 255 tall and 100 in radius.
 * +z points away from the viewer.
 */

export const POM_COLORS = ['#A44BD3', '#FFB81C', '#1FB593', '#FF6F91', '#3C9BE8'] as const;

export const JAR_TOP = 255;
const RIM = 82;
const FLOOR_R = 76;
const TICK = 1 / 120;
const GRAVITY = 1500;
/** Balls that fill the jar at the base radius. */
const BASE_COUNT = 50;
const BASE_R = 23;
/** Bigger balls than this leave too much air to fit a full jar below the rim. */
const MAX_R = 28;
/** How far the fur reaches, relative to the ball radius. Fur may mingle, but must stay inside the glass. */
export const FUR = 1.22;

const CP = Math.cos(0.2);
const SP = Math.sin(0.2);
const CAMERA = 900;

/** Inner radius of the jar at height y: rounded foot, straight wall, shoulder, neck. */
function profile(y: number): number {
  if (y < 24) return FLOOR_R + Math.sqrt(Math.max(0, 576 - (24 - Math.max(0, y)) ** 2));
  if (y < 200) return 100;
  if (y < 235) return 100 - (18 * (1 - Math.cos(((y - 200) / 35) * Math.PI))) / 2;
  return RIM;
}

const reaches = new Map<number, Float64Array>();

/** For each height, how far from the axis the centre of a ball of radius `r` can go without its fur crossing the glass. */
function reach(r: number): Float64Array {
  let table = reaches.get(r);
  if (!table) {
    const R = r * FUR;
    table = Float64Array.from({ length: JAR_TOP + 1 }, (_, y) => {
      let limit = Infinity;
      for (let dy = -R; dy <= R; dy += R / 16) {
        if (y + dy >= 0) limit = Math.min(limit, profile(y + dy) - Math.sqrt(Math.max(0, R * R - dy * dy)));
      }
      return Math.max(0, limit);
    });
    reaches.set(r, table);
  }
  return table;
}

function reachAt(b: Ball): number {
  return reach(b.r)[Math.max(0, Math.min(JAR_TOP, Math.round(b.y)))];
}

/** Sideways stretch of a squashed ball, held back where the glass is in the way. */
export function stretch(b: Ball): number {
  const room = reachAt(b) + b.r * FUR - Math.hypot(b.x, b.z);
  return Math.max(1, Math.min(1 + b.q, room / (b.r * FUR)));
}

/** Seconds between pompoms when `count` are poured in, so a full jar takes about as long as a few. */
export function pourInterval(count: number): number {
  return Math.max(0.028, Math.min(0.11, 2.4 / Math.max(count, 1)));
}

export interface Ball {
  id: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  r: number;
  /** Roll angle, radians */
  a: number;
  /** Squash on landing, 0–0.26 */
  q: number;
  color: number;
}

export class JarSim {
  balls: Ball[] = [];
  /** Sideways gravity, -1…1, while the jar is being tilted */
  tilt = 0;
  private next = 0;
  private baseR: number;

  constructor(capacity: number) {
    this.baseR = Math.min(MAX_R, BASE_R * Math.cbrt(BASE_COUNT / Math.max(capacity, 1)));
  }

  clone(): JarSim {
    const c = new JarSim(1);
    c.baseR = this.baseR;
    c.next = this.next;
    c.balls = this.balls.map((b) => ({ ...b }));
    return c;
  }

  /** Drop one pompom in through the neck, or place it at height `y` when filling. */
  spawn(y?: number): void {
    const i = this.next++;
    const angle = i * 2.4;
    const dist = y === undefined ? (i * 19) % 46 : 18 + (i % 7) * 8;
    this.balls.push({
      id: i,
      x: Math.cos(angle) * dist, y: y ?? JAR_TOP + 85, z: Math.sin(angle) * dist,
      vx: 0, vy: y === undefined ? -220 : 0, vz: 0,
      r: this.baseR * (1 + ((i * 7) % 5) / BASE_R),
      a: angle, q: 0,
      color: (i * 3 + (i >> 2)) % POM_COLORS.length,
    });
  }

  /** Take out the `count` pompoms added last. */
  remove(count: number): void {
    this.balls.splice(Math.max(0, this.balls.length - count));
  }

  /** Fill with `count` pompoms and let them come to rest, without animating. */
  settle(count: number): void {
    this.balls = [];
    this.next = 0;
    for (let i = 0; i < count; i++) this.spawn(40 + Math.floor(i / 7) * this.baseR * 1.95);
    for (let i = 0; i < 260; i++) this.step();
    for (const b of this.balls) { b.vx = b.vy = b.vz = b.q = 0; }
  }

  kick(power = 420): void {
    for (const b of this.balls) {
      b.vy += power * (0.5 + Math.random() * 0.7);
      b.vx += (Math.random() - 0.5) * power;
      b.vz += (Math.random() - 0.5) * power;
    }
  }

  step(): void {
    const B = this.balls;
    const n = B.length;
    const px = new Float64Array(n), py = new Float64Array(n), pz = new Float64Array(n), fall = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const b = B[i];
      b.vy -= GRAVITY * TICK;
      b.vx += this.tilt * GRAVITY * TICK;
      px[i] = b.x; py[i] = b.y; pz[i] = b.z; fall[i] = b.vy;
      b.x += b.vx * TICK; b.y += b.vy * TICK; b.z += b.vz * TICK;
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < n; i++) {
        const p = B[i];
        for (let j = i + 1; j < n; j++) {
          const o = B[j];
          const dy = o.y - p.y;
          const m = (p.r + o.r) * 0.95;
          if (dy > m || dy < -m) continue;
          const dx = o.x - p.x, dz = o.z - p.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= m * m || d2 < 0.01) continue;
          const d = Math.sqrt(d2);
          const s = ((m - d) / d) * 0.5;
          p.x -= dx * s; p.y -= dy * s; p.z -= dz * s;
          o.x += dx * s; o.y += dy * s; o.z += dz * s;
        }
      }
      for (const b of B) {
        if (b.y < b.r * FUR) b.y = b.r * FUR;
        const limit = reachAt(b);
        const r = Math.hypot(b.x, b.z);
        if (r > limit) { b.x *= limit / r; b.z *= limit / r; }
      }
    }
    for (let i = 0; i < n; i++) {
      const b = B[i];
      b.vx = clampV((b.x - px[i]) / TICK) * 0.985;
      b.vy = clampV((b.y - py[i]) / TICK) * 0.99;
      b.vz = clampV((b.z - pz[i]) / TICK) * 0.985;
      if (fall[i] < -260 && b.vy > fall[i] * 0.4) {
        b.q = Math.min(0.26, -fall[i] / 2600);
        b.vy = -fall[i] * 0.28;
      }
      if (Math.abs(b.vx) < 5) b.vx = 0;
      b.a += (b.vx * TICK) / b.r;
      b.q *= 0.94;
    }
  }
}

function clampV(v: number): number {
  return Math.max(-900, Math.min(900, v));
}

const settled = new Map<string, JarSim>();

/** A jar already at rest. Cached, because class grids show many of them. */
export function settledJar(count: number, capacity: number): JarSim {
  const key = `${count}/${capacity}`;
  let sim = settled.get(key);
  if (!sim) {
    sim = new JarSim(capacity);
    sim.settle(count);
    settled.set(key, sim);
  }
  return sim.clone();
}

/** Pompoms to show: one per point while the goal fits, otherwise a proportion. */
export function pompomCount(value: number, goal: number, capacity: number): number {
  if (goal <= 0 || value <= 0) return 0;
  if (goal <= capacity) return Math.min(Math.round(value), goal);
  return Math.max(1, Math.min(capacity, Math.round((value / goal) * capacity)));
}

// ── Projection and outline ───────────────────────────────────────────────────

export class JarView {
  readonly k: number;
  /** `head` is extra world-space room above the lid for pompoms falling in. */
  constructor(readonly w: number, readonly h: number, head = 0) {
    this.k = Math.min(w / 244, h / (330 + head));
  }

  project(x: number, y: number, z: number): { x: number; y: number; s: number } {
    const s = (this.k * CAMERA) / (CAMERA + z * CP - y * SP);
    return { x: this.w / 2 + x * s, y: this.h - 28 * this.k - (y * CP + z * SP) * s, s };
  }

  depth(b: Ball): number {
    return b.z * CP - b.y * SP;
  }

  private pt(x: number, y: number, z: number): string {
    const p = this.project(x, y, z);
    return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }

  private arc(y: number, r: number, from: number, to: number): string[] {
    return Array.from({ length: 29 }, (_, i) => {
      const t = from + ((to - from) * i) / 28;
      return this.pt(Math.cos(t) * r, y, Math.sin(t) * r);
    });
  }

  private closed(points: string[]): string {
    return `M${points.join('L')}Z`;
  }

  body(): string {
    const left: string[] = [];
    const right: string[] = [];
    for (let y = 205; y <= JAR_TOP; y += 5) {
      left.unshift(this.pt(-profile(y), y, 0));
      right.push(this.pt(profile(y), y, 0));
    }
    return this.closed([...left, ...this.base(), ...right, ...this.arc(JAR_TOP, RIM, 0, Math.PI)]);
  }

  /**
   * Walls and foot, left to right. Seen from above, the front of the rounded
   * foot bulges below the floor, so this is the outline of all its rings together.
   */
  private base(): string[] {
    const points: { x: number; y: number }[] = [];
    for (let y = 0; y <= 200; y += y < 24 ? 2 : 22) {
      for (let i = 0; i <= 64; i++) {
        const t = Math.PI + (i / 64) * Math.PI;
        points.push(this.project(Math.cos(t) * profile(y), y, Math.sin(t) * profile(y)));
      }
    }
    points.sort((a, b) => a.x - b.x || b.y - a.y);
    const hull: { x: number; y: number }[] = [];
    for (const p of points) {
      while (hull.length > 1) {
        const a = hull[hull.length - 2], b = hull[hull.length - 1];
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) < 0) break;
        hull.pop();
      }
      hull.push(p);
    }
    return hull.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }

  rim(): string {
    return this.closed(this.arc(JAR_TOP, RIM + 2, 0, Math.PI * 2));
  }

  lidSide(): string {
    return this.closed([
      ...this.arc(JAR_TOP - 6, 90, Math.PI, Math.PI * 2),
      ...this.arc(JAR_TOP + 20, 90, 0, -Math.PI),
    ]);
  }

  lidTop(): string {
    return this.closed(this.arc(JAR_TOP + 20, 90, 0, Math.PI * 2));
  }

  shine(): string {
    return `M${this.pt(-80, 190, -40)}L${this.pt(-80, 90, -40)}M${this.pt(-80, 70, -40)}L${this.pt(-80, 58, -40)}`;
  }

  /** Centre and radii of the soft shadow under the jar. */
  shadow(): { cx: number; cy: number; rx: number; ry: number } {
    const p = this.project(0, 0, 0);
    return { cx: p.x, cy: p.y + 5 * this.k, rx: 118 * this.k, ry: 24 * this.k };
  }
}
