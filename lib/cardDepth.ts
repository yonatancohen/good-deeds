import { Platform, type ColorValue } from 'react-native';
import { Colors } from '@/lib/colors';

/** Lip under white cards sitting on the light lilac page. */
export const CARD_DEPTH = '#CDB0E0';

const LIPS: Record<string, string> = {
  [Colors.primary]: '#C98600',
  [Colors.mint]: '#0E8A6E',
  [Colors.brand]: Colors.brandDeep,
  [Colors.primaryLight]: '#BF9AD8',
  [Colors.surface]: '#CDB0E0',
  [Colors.successSurface]: '#9AD6C6',
  [Colors.dangerLight]: '#EBA5B4',
  [Colors.secondaryLight]: '#A673C6',
};

/** The darker lip colour that belongs under a given face colour. */
export function lipColor(face?: ColorValue): string {
  return (typeof face === 'string' && LIPS[face]) || CARD_DEPTH;
}

/** Overshoots slightly, so faces spring back when released. */
const SPRING = '0.16s cubic-bezier(.3,1.6,.5,1)';

/** Web-only hard shadow — native uses {@link DepthShell} lip layer instead. */
export function cardDepthStyle(
  pressed: boolean,
  hovered: boolean,
  depth = 5,
  color: string = CARD_DEPTH,
): object {
  if (Platform.OS !== 'web') return {};
  const lip = pressed ? 1 : hovered ? depth + 3 : depth;
  return {
    transition: `box-shadow ${SPRING}, transform ${SPRING}`,
    boxShadow: `0 ${lip}px 0 ${color}`,
  };
}
