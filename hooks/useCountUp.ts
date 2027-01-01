import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/** Counts from the number on screen (zero at first) to `value`, in step with the jar filling. */
export function useCountUp(value: number): number {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  const current = useRef(shown);

  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const set = (n: number) => { current.current = n; setShown(n); };
    if (still || value < from) { set(value); return; }

    const duration = Math.min(2400, (value - from) * 110);
    const start = Date.now();
    let frame = requestAnimationFrame(function tick() {
      const t = Math.min(1, (Date.now() - start) / duration);
      set(Math.round(from + (value - from) * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, still]);

  return shown;
}
