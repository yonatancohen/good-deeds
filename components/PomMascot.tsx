/** The purple pompom from the app icon: bobs, blinks, and watches the pointer on web. */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '@/lib/colors';

export function PomMascot({ size = 164 }: { size?: number }) {
  const still = useReducedMotion();
  const box = useRef<View>(null);
  // No floating face while the fur is still loading.
  const [ready, setReady] = useState(false);
  const [look, setLook] = useState({ x: 0.2, y: 0.3 });
  const bob = useSharedValue(0);
  const lid = useSharedValue(1);

  useEffect(() => {
    if (still) return;
    bob.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
    lid.value = withRepeat(
      withDelay(3200, withSequence(withTiming(0.1, { duration: 70 }), withTiming(1, { duration: 110 }))),
      -1,
    );
    return () => { cancelAnimation(bob); cancelAnimation(lid); };
  }, [still]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMove = (e: PointerEvent) => {
      const r = (box.current as unknown as HTMLElement | null)?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - r.left - r.width / 2;
      const dy = e.clientY - r.top - r.height / 2;
      const reach = Math.max(90, Math.hypot(dx, dy));
      setLook({ x: dx / reach, y: dy / reach });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const bobStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -7 * bob.value }, { rotate: `${-3 * bob.value}deg` }],
  }));
  const lidStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: lid.value }] }));

  const u = size / 328;
  const circle = (d: number, backgroundColor: string) =>
    ({ width: d * u, height: d * u, borderRadius: (d * u) / 2, backgroundColor }) as const;

  const eye = (cx: number) => (
    <Animated.View
      style={[
        circle(68, '#4A1568'),
        { position: 'absolute', left: (164 + cx - 34) * u, top: (150 - 34) * u, alignItems: 'center', justifyContent: 'center' },
        lidStyle,
      ]}
    >
      <View style={[circle(62, '#fff'), { alignItems: 'center', justifyContent: 'center' }]}>
        <View
          style={[
            circle(38, Colors.brand),
            { alignItems: 'center', justifyContent: 'center', transform: [{ translateX: look.x * 11 * u }, { translateY: look.y * 11 * u }] },
          ]}
        >
          <View style={circle(24, '#1C0629')} />
          <View style={[circle(10, '#fff'), { position: 'absolute', left: 8 * u, top: 7 * u }]} />
        </View>
      </View>
    </Animated.View>
  );

  return (
    <View ref={box} style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Animated.View style={[{ width: size, height: size, direction: 'ltr' }, bobStyle]}>
        <Image source={require('@/assets/pompoms/mascot.webp')} onLoad={() => setReady(true)} style={{ width: size, height: size }} />
        {ready && eye(-40)}
        {ready && eye(40)}
        {ready && <Svg width={size} height={size} viewBox="0 0 328 328" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Path d="M134 201A32 32 0 0 0 194 201" stroke="#4A1568" strokeWidth={7} strokeLinecap="round" fill="none" />
        </Svg>}
      </Animated.View>
    </View>
  );
}
