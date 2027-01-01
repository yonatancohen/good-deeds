export interface JarStageProps {
  width: number;
  height: number;
  /** Pompoms in the jar right now */
  count: number;
  /** Pompoms that fill it */
  capacity: number;
  /** Lid colour. Without a lid the jar is open and new pompoms drop in. */
  lid?: string;
  /** Extra room above the jar for falling pompoms */
  head?: number;
  /** Tap to shake, and on web drag to tilt */
  interactive?: boolean;
  /** Shakes once each time this turns true (e.g. card hover) */
  shake?: boolean;
}

export const GLASS = {
  back: 'rgba(164,75,211,0.12)',
  line: 'rgba(110,50,150,0.5)',
  shadow: 'rgba(59,16,84,0.36)',
} as const;

/** How many pompoms may fall at once; the rest are already in place. */
export const MAX_DROP = 8;
