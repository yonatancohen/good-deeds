/**
 * Design-system color tokens — single source of truth.
 *
 * Palette: "Plush" — taken from the purple pompom in the app icon.
 *
 * Import everywhere as:
 *   import { Colors } from '@/lib/colors';
 * (also re-exported from '@/components/ui' for backward compatibility)
 *
 *   Brand     orchid    #8A35BA  public ground, links, active nav, secondary actions
 *   Primary   marigold  #FFB81C  main buttons, selected pills — always with plum text
 *   Lilac     lilac     #E3CBF3  headers and the jar band
 *   Success   mint      #35CFAB  goal reached
 *   Text      plum      #2A0B3D
 */

export const Colors = {
  // ── Brand: orchid ─────────────────────────────────────────────────────────
  /** Public page ground, links, spinners, icons on light surfaces */
  brand:        '#8A35BA',
  /** 3D lip under orchid surfaces, shadow tint */
  brandDeep:    '#571A7C',
  /** Header bars and the jar band */
  lilac:        '#E3CBF3',

  // ── Primary: marigold ─────────────────────────────────────────────────────
  /** Main CTA buttons and selected states. Never use as text on a light surface. */
  primary:       '#FFB81C',
  /** Plum — text/icons sitting on marigold or lilac */
  primaryDark:   '#3B1054',
  /** Soft lilac — chips, icon buttons, avatars */
  primaryLight:  '#EBD9F7',
  /** Softest lilac — page background */
  primarySurface: '#F6EEFB',
  /** Disabled marigold button */
  primaryDisabled: '#FFE3A3',

  // ── Secondary: orchid tints ───────────────────────────────────────────────
  secondary:       '#8A35BA',
  secondaryLight:  '#D3ABEA',
  secondarySurface: '#EBD9F7',

  // ── Accent trio (pompom colours) ──────────────────────────────────────────
  accent:      '#FF6F91',
  salmon:      '#FF9DB3',
  peach:       '#FFD36B',
  /** Alias kept for backward compatibility */
  accentLight: '#FFD36B',

  // ── Success / positive ────────────────────────────────────────────────────
  success:       '#0B6B56',
  /** Goal-reached surfaces — pair with plum text */
  mint:          '#35CFAB',
  successLight:  '#A8EBD9',
  successSurface: '#DDF7F0',

  // ── Warning ───────────────────────────────────────────────────────────────
  warning:        '#7A4A00',
  warningSurface: '#FFEBB8',

  // ── Danger / error ────────────────────────────────────────────────────────
  danger:       '#C2203F',
  dangerLight:  '#FFE1E7',
  dangerBorder: '#F5B5C2',

  // ── Surfaces & layout ─────────────────────────────────────────────────────
  bg:          '#F6EEFB',
  jarBand:     '#E3CBF3',
  card:        '#ffffff',
  /** Tinted container surface (inputs, inset panels) */
  surface:     '#F3E9FA',
  /** Dividers, progress tracks, inactive zones */
  surfaceDim:  '#E6D7F1',

  // ── Text ──────────────────────────────────────────────────────────────────
  text:        '#2A0B3D',
  muted:       '#5C4070',

  // ── Borders & outlines ────────────────────────────────────────────────────
  border:      '#D9C2E8',
  /** Hints, placeholders, stronger outlines */
  outline:     '#755A87',
};

export type ColorKey = keyof typeof Colors;
