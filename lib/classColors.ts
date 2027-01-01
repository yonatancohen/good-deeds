/**
 * Per-grade class colours — shared by teacher class cards and admin class list.
 * Keyed by the first Hebrew letter in the class name / grade.
 */
import { Colors } from '@/lib/colors';

const PLUM_ON_COLOR = {
  text: Colors.text,
  sub: 'rgba(42,11,61,0.72)',
  track: 'rgba(42,11,61,0.16)',
  fill: 'rgba(42,11,61,0.7)',
} as const;

/** Pompom colours, one per grade. All are light enough for plum text. */
export const CLASS_COLORS = [
  { bg: '#FF8BA6', ...PLUM_ON_COLOR }, // א
  { bg: '#6DB6F0', ...PLUM_ON_COLOR }, // ב
  { bg: '#4FD3B3', ...PLUM_ON_COLOR }, // ג
  { bg: '#FFC542', ...PLUM_ON_COLOR }, // ד
  { bg: '#C795E8', ...PLUM_ON_COLOR }, // ה
  { bg: '#FFA36E', ...PLUM_ON_COLOR }, // ו
] as const;

export type ClassColorScheme = (typeof CLASS_COLORS)[number];

const HEB_ALPHA = 'אבגדהוזחטיכלמנסעפצקרשת';

/** First Hebrew letter found → stable index into CLASS_COLORS */
export function hebrewColorIndex(name: string): number {
  for (const ch of name) {
    const i = HEB_ALPHA.indexOf(ch);
    if (i >= 0) return i % CLASS_COLORS.length;
  }
  return 0;
}

export function getClassColorScheme(nameOrGrade: string): ClassColorScheme {
  return CLASS_COLORS[hebrewColorIndex(nameOrGrade)];
}
