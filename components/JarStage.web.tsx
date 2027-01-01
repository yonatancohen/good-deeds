/**
 * Pompom jar on web: live physics drawn to a canvas.
 * The loop only runs while pompoms are moving.
 */
import React, { useEffect, useRef } from 'react';
import { JarSim, JarView, POM_COLORS, pourInterval, settledJar, stretch, type Ball } from '@/lib/jarSim';
import { furSprite, shadeSprite, SPRITE_SCALE } from '@/lib/furSprite.web';
import { GLASS, type JarStageProps } from '@/components/JarStage.types';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

class Stage {
  private sim: JarSim;
  private view: JarView;
  private g: CanvasRenderingContext2D;
  private paths: Record<'body' | 'rim' | 'side' | 'top' | 'shine', Path2D>;
  private queue = 0;
  private interval = 0;
  private raf = 0;
  private until = 0;
  private count: number;

  constructor(private cv: HTMLCanvasElement, private o: JarStageProps) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = o.width * dpr;
    cv.height = o.height * dpr;
    this.g = cv.getContext('2d')!;
    this.g.scale(dpr, dpr);
    this.view = new JarView(o.width, o.height, o.head);
    this.paths = {
      body: new Path2D(this.view.body()),
      rim: new Path2D(this.view.rim()),
      side: new Path2D(this.view.lidSide()),
      top: new Path2D(this.view.lidTop()),
      shine: new Path2D(this.view.shine()),
    };
    this.count = 0;
    this.sim = settledJar(0, o.capacity);
    this.setCount(o.count);
  }

  setCount(next: number) {
    const added = next - this.count;
    this.count = next;
    if (this.o.lid || reduceMotion()) {
      this.queue = 0;
      this.sim = settledJar(next, this.o.capacity);
    } else if (added > 0) {
      this.queue += added;
      this.interval = pourInterval(this.queue) * 1000;
      this.wake();
    } else if (added < 0) {
      // Cancel pompoms still waiting to fall before taking any out.
      const waiting = Math.min(this.queue, -added);
      this.queue -= waiting;
      this.sim.remove(-added - waiting);
      this.wake();
    }
    this.draw();
  }

  kick(power?: number) {
    if (reduceMotion()) return;
    this.sim.kick(power);
    this.wake();
  }

  tilt(amount: number) {
    if (reduceMotion()) return;
    this.sim.tilt = Math.max(-1, Math.min(1, amount));
    this.wake();
  }

  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  private wake() {
    this.until = performance.now() + 5000;
    if (this.raf) return;
    let last = performance.now();
    let wait = 0;
    const frame = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      for (let i = Math.max(1, Math.round(dt / 8.3)); i > 0; i--) {
        wait -= 8.3;
        if (this.queue && wait <= 0) {
          this.sim.spawn();
          this.queue--;
          wait += this.interval;
          this.until = now + 4000;
        }
        this.sim.step();
      }
      if (!this.queue) wait = 0;
      this.draw();
      this.raf = now < this.until ? requestAnimationFrame(frame) : 0;
    };
    this.raf = requestAnimationFrame(frame);
  }

  private ball(b: Ball) {
    const { g } = this;
    const p = this.view.project(b.x, b.y, b.z);
    const size = SPRITE_SCALE * b.r * p.s * 1.03;
    const big = this.view.k > 0.7;
    g.save();
    // Fade in at the top edge so falling pompoms are never cut off by the canvas.
    g.globalAlpha = Math.max(0, Math.min(1, (318 - b.y) / 40));
    g.translate(p.x, p.y);
    g.scale(stretch(b), 1 - b.q);
    g.save();
    g.rotate(b.a);
    g.drawImage(furSprite(POM_COLORS[b.color], big ? 60 : 30, big ? 1500 : 420), -size / 2, -size / 2, size, size);
    g.restore();
    g.drawImage(shadeSprite(big ? 60 : 30), -size / 2, -size / 2, size, size);
    g.restore();
  }

  private draw() {
    const { g, view, paths, o } = this;
    const { k } = view;
    g.clearRect(0, 0, o.width, o.height);

    const s = view.shadow();
    g.save();
    g.translate(s.cx, s.cy);
    g.scale(1, s.ry / s.rx);
    const soft = g.createRadialGradient(0, 0, s.rx * 0.34, 0, 0, s.rx);
    soft.addColorStop(0, GLASS.shadow);
    soft.addColorStop(1, 'rgba(59,16,84,0)');
    g.fillStyle = soft;
    g.beginPath();
    g.arc(0, 0, s.rx, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.fillStyle = GLASS.back;
    g.fill(paths.body);
    [...this.sim.balls].sort((a, b) => view.depth(b) - view.depth(a)).forEach((b) => this.ball(b));

    const glass = g.createLinearGradient(o.width / 2 - 100 * k, 0, o.width / 2 + 100 * k, 0);
    glass.addColorStop(0, 'rgba(255,255,255,.5)');
    glass.addColorStop(0.16, 'rgba(255,255,255,.08)');
    glass.addColorStop(0.8, 'rgba(255,255,255,0)');
    glass.addColorStop(1, 'rgba(255,255,255,.42)');
    g.fillStyle = glass;
    g.fill(paths.body);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = GLASS.line;
    g.lineWidth = 3.5 * Math.max(k, 0.5);
    g.stroke(paths.body);
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 8 * k;
    g.stroke(paths.shine);

    if (o.lid) {
      g.fillStyle = o.lid;
      g.fill(paths.side);
      g.fillStyle = 'rgba(42,11,61,.18)';
      g.fill(paths.side);
      g.fillStyle = o.lid;
      g.fill(paths.top);
    } else {
      g.strokeStyle = GLASS.line;
      g.lineWidth = 7 * k;
      g.stroke(paths.rim);
    }
  }
}

export function JarStage(props: JarStageProps) {
  const { width, height, count, capacity, lid, head, interactive, shake } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);

  useEffect(() => {
    stage.current = new Stage(canvas.current!, props);
    return () => { stage.current?.stop(); stage.current = null; };
    // Count and shake are applied below without rebuilding the jar.
  }, [width, height, capacity, lid, head]);

  const shown = useRef(count);
  useEffect(() => {
    if (shown.current !== count) stage.current?.setCount(count);
    shown.current = count;
  }, [count]);

  useEffect(() => { if (shake) stage.current?.kick(300); }, [shake]);

  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const release = () => {
    if (!drag.current) return;
    if (drag.current.moved) stage.current?.tilt(0);
    else stage.current?.kick();
    drag.current = null;
  };

  return (
    <canvas
      ref={canvas}
      aria-hidden
      style={{
        display: 'block', width, height,
        ...(interactive ? { cursor: 'grab', touchAction: 'pan-y' } : { pointerEvents: 'none' }),
      }}
      {...(interactive && {
        onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
          drag.current = { x: e.clientX, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x;
          if (Math.abs(dx) > 6) drag.current.moved = true;
          if (drag.current.moved) stage.current?.tilt(dx / 110);
        },
        onPointerUp: release,
        // The browser took the gesture over for scrolling: level out, don't shake.
        onPointerCancel: () => { drag.current = null; stage.current?.tilt(0); },
      })}
    />
  );
}
