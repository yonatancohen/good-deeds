/**
 * Pompom jar on iOS/Android. The physics run up front and are recorded; the
 * native driver then plays them back, so the JS thread stays free.
 * Web uses JarStage.web.tsx.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { JarSim, JarView, pourInterval, settledJar, stretch, type Ball } from '@/lib/jarSim';
import { GLASS, type JarStageProps } from '@/components/JarStage.types';

/** Same order as POM_COLORS. */
const SPRITES = [
  require('@/assets/pompoms/orchid.png'),
  require('@/assets/pompoms/marigold.png'),
  require('@/assets/pompoms/mint.png'),
  require('@/assets/pompoms/pink.png'),
  require('@/assets/pompoms/sky.png'),
];
const SPRITE_SCALE = 2.7;

const STEPS_PER_FRAME = 4; // 120 Hz physics, 30 recorded frames a second
const REST_STEPS = 220; // time for the last one to come to rest

interface Track { ball: Ball; size: number; x: number[]; y: number[]; sx: number[]; sy: number[]; o: number[] }
interface Scene { tracks: Track[]; frames: number }

/** Run the jar for `steps`, dropping `drops` pompoms in, and keep every 4th step. */
function record(sim: JarSim, view: JarView, steps: number, drops: number): Scene {
  const tracks = new Map<number, Track>();
  const dropEvery = Math.round(pourInterval(drops) * 120);
  let frames = 0;
  const capture = () => {
    for (const b of sim.balls) {
      const p = view.project(b.x, b.y, b.z);
      let t = tracks.get(b.id);
      if (!t) {
        t = { ball: b, size: SPRITE_SCALE * b.r * view.k, x: [], y: [], sx: [], sy: [], o: [] };
        // Not in the jar yet: hold it, invisible, where it will appear.
        for (let i = 0; i < frames; i++) { t.x.push(p.x); t.y.push(p.y); t.sx.push(1); t.sy.push(1); t.o.push(0); }
        tracks.set(b.id, t);
      }
      const s = p.s / view.k;
      t.x.push(p.x); t.y.push(p.y);
      t.sx.push(s * stretch(b)); t.sy.push(s * (1 - b.q));
      t.o.push(Math.max(0, Math.min(1, (318 - b.y) / 40)));
    }
    frames++;
  };
  capture();
  for (let i = 0; i < steps; i++) {
    if (drops > 0 && i % dropEvery === 0) { sim.spawn(); drops--; }
    sim.step();
    if (i % STEPS_PER_FRAME === STEPS_PER_FRAME - 1) capture();
  }
  return {
    tracks: [...tracks.values()].sort((a, b) => view.depth(b.ball) - view.depth(a.ball)),
    frames,
  };
}

const Pompoms = React.memo(function Pompoms({ scene, time }: { scene: Scene; time: Animated.Value }) {
  const { tracks, frames } = scene;
  const inputRange = Array.from({ length: frames }, (_, i) => i / (frames - 1 || 1));
  const at = (values: number[]) =>
    frames > 1 ? time.interpolate({ inputRange, outputRange: values, extrapolate: 'clamp' }) : values[0];
  return (
    <>
      {tracks.map(({ ball, size, x, y, sx, sy, o }) => (
        <Animated.View
          key={ball.id}
          style={{
            position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size,
            opacity: at(o),
            transform: [{ translateX: at(x) }, { translateY: at(y) }, { scaleX: at(sx) }, { scaleY: at(sy) }],
          }}
        >
          <Image
            source={SPRITES[ball.color]}
            fadeDuration={0}
            style={{ width: size, height: size, transform: [{ rotate: `${((ball.id * 37) % 50) - 25}deg` }] }}
          />
        </Animated.View>
      ))}
    </>
  );
});

export function JarStage({ width, height, count, capacity, lid, head, interactive, shake }: JarStageProps) {
  const [view] = useState(() => new JarView(width, height, head));
  const time = useRef(new Animated.Value(1)).current;
  const sim = useRef<JarSim | null>(null);
  const shown = useRef(lid ? count : 0);
  const target = useRef(count);
  const playing = useRef(false);
  const still = useRef(useReducedMotion());
  const [scene, setScene] = useState<Scene>(() => {
    sim.current = settledJar(lid ? count : 0, capacity);
    return record(sim.current, view, 0, 0);
  });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { still.current = on; }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => { still.current = on; });
    return () => sub.remove();
  }, []);

  function play(next: Scene) {
    time.stopAnimation();
    time.setValue(0);
    playing.current = true;
    setScene(next);
    Animated.timing(time, {
      toValue: 1,
      duration: ((next.frames - 1) * STEPS_PER_FRAME * 1000) / 120,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      playing.current = false;
      sync();
    });
  }

  /** Bring the jar to the latest count. Waits for a running scene, so nothing skips ahead. */
  function sync() {
    if (playing.current) return;
    const added = target.current - shown.current;
    shown.current = target.current;
    if (added === 0) return;
    if (lid || still.current || !sim.current) {
      sim.current = settledJar(target.current, capacity);
      setScene(record(sim.current, view, 0, 0));
    } else if (added > 0) {
      const steps = Math.ceil(added * pourInterval(added) * 120) + REST_STEPS;
      play(record(sim.current, view, steps, added));
    } else {
      sim.current.remove(-added);
      play(record(sim.current, view, REST_STEPS, 0));
    }
  }

  useEffect(() => {
    target.current = count;
    sync();
  }, [count]);

  function kick(power?: number) {
    if (still.current || playing.current || !sim.current) return;
    sim.current.kick(power);
    play(record(sim.current, view, REST_STEPS, 0));
  }
  useEffect(() => { if (shake) kick(300); }, [shake]);

  const { k } = view;
  const shadow = view.shadow();
  const body = view.body();
  const jar = (
    <>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="ground" cx="50%" cy="50%" r="50%">
            <Stop offset="0.34" stopColor="#3B1054" stopOpacity={0.36} />
            <Stop offset="1" stopColor="#3B1054" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse {...shadow} fill="url(#ground)" />
        <Path d={body} fill={GLASS.back} />
      </Svg>
      <Pompoms scene={scene} time={time} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.5} />
            <Stop offset="0.16" stopColor="#fff" stopOpacity={0.08} />
            <Stop offset="0.8" stopColor="#fff" stopOpacity={0} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0.42} />
          </LinearGradient>
        </Defs>
        <Path d={body} fill="url(#glass)" stroke={GLASS.line} strokeWidth={3.5 * Math.max(k, 0.5)} strokeLinejoin="round" />
        <Path d={view.shine()} stroke="#fff" strokeOpacity={0.8} strokeWidth={8 * k} strokeLinecap="round" fill="none" />
        {lid ? (
          <>
            <Path d={view.lidSide()} fill={lid} />
            <Path d={view.lidSide()} fill="#2A0B3D" fillOpacity={0.18} />
            <Path d={view.lidTop()} fill={lid} />
          </>
        ) : (
          <Path d={view.rim()} fill="none" stroke={GLASS.line} strokeWidth={7 * k} />
        )}
      </Svg>
    </>
  );

  if (!interactive) return <View style={{ width, height }} pointerEvents="none">{jar}</View>;
  return (
    <Pressable style={{ width, height }} onPress={() => kick()} accessible={false} importantForAccessibility="no">
      {jar}
    </Pressable>
  );
}
