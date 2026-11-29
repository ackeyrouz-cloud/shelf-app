// "Kitchen" — Shelf's own warm, food-first identity. One signature harvest
// gradient carries every action/progress signal; ink is tinted deep herb
// green instead of pure black so every other color feels related to it;
// surfaces are soft cream, never flat grey. See theme/gradients.js for the
// gradient stop arrays themselves.
//
// Two WCAG-AA fixes against the originally-briefed hex values, both kept
// in sync with the approved mockup: inkMuted was darkened (#6E8179 ->
// #55695F — the original failed 4.5:1 for normal-size text on both bg and
// surfaceSoft) and destructive was darkened for the same reason
// (#E5484D -> #C23B40 in light mode; dark mode gets its own lighter
// #FF9494 since the same deepened value fails against dark surfaces).
//
// Hard rule carried from the contrast pass: protein/carbs/fat/fiber are
// used only as dots, bar fills, and ring strokes — never as literal text
// color or as a solid fill sitting behind text — because several of those
// pairings fail AA either with ink or white on top. Small stat/status
// pills instead pair a colored dot with ink/inkSecondary text on a tinted
// surface. The one deliberate exception is the harvest gradient itself,
// which keeps ink-colored text at every stop (worst case, the rose end,
// is still 5.21:1) — confirmed, so gradient buttons never need to switch
// to white text.
export const LIGHT_COLORS = {
  bg: '#FFFFFF',
  surface: '#FFFFFF', // alias for bg — used where a plain screen-level surface is wanted (e.g. navigation theme)
  surfaceSoft: '#FBF7EF', // cream — most cards
  surfaceAlt: '#F5F1E8', // one step deeper — inputs, tags, nested rows
  hairline: '#ECE6DA',

  ink: '#0E2A22', // deep herb green, never pure black
  inkSecondary: '#3F5A50',
  inkMuted: '#55695F',

  // Flat single-hue accent — used wherever a literal color (not the
  // gradient) is needed: icon tints, `${color}NN` opacity tints, borders.
  // Picked from the harvest gradient's own mid-stop so it still reads as
  // "the same brand color," just not rendered as a gradient.
  primary: '#FF8A4C',

  // Text/icon color for anything sitting on the harvest gradient OR on a
  // flat `primary`/`success` fill — ink passes AA on all of those.
  onGradient: '#0E2A22',
  onFill: '#0E2A22',

  success: '#3DBE7A',
  protein: '#FF5E7E',
  carbs: '#FFB020',
  fat: '#8B6CF0',
  fiber: '#3DBE7A',

  destructive: '#C23B40', // deepened from the #E5484D brief for AA — see note above
  water: '#2E8BC9', // not in the brief's palette; added to cover the existing `water` token, decorative use only (dot/icon/fill, never text)
  premium: '#D4920A', // not in the brief's palette; added to cover the existing `premium` token (streak flame), decorative use only

  // Text for the one deliberate solid-destructive-fill button (Delete
  // Account) — ink-on-destructive fails AA in light mode (2.91:1) even
  // though it's the right call in dark mode (destructive is much lighter
  // there), so this needs its own per-theme value rather than reusing onFill.
  onDestructive: '#FFFFFF',

  errorBg: 'rgba(194,59,64,0.08)',
  errorText: '#C23B40',

  // Redesign surfaces: a cream page, white cards, and solid ink for every
  // action that isn't the screen's one gradient element.
  canvas: '#FBF7EF',
  card: '#FFFFFF',
  chip: '#F5F1E8',
  solid: '#0E2A22',
  onSolid: '#FFFFFF',
  track: '#ECE6DA',
  scrim: 'rgba(14,42,34,0.32)',
  sheetShadow: '0 -12px 32px -8px rgba(61,42,20,0.25)',
  // The slider's white knob and its unfilled track.
  thumb: '#FFFFFF',
  sliderTrack: '#ECE6DA',
  thumbShadow: '0 4px 12px rgba(0,0,0,0.24)',
  shadow: '0 8px 24px rgba(61,42,20,0.08)',
  // The warm halo behind the calorie ring, centre to edge.
  glowInner: 'rgba(255,138,76,0.12)',
  glowMid: 'rgba(255,201,77,0.08)',
  glowOuter: 'rgba(255,201,77,0)',
  // Warm tint behind a just-added row.
  highlight: 'rgba(255,138,76,0.14)',
};

export type ThemeColors = Record<keyof typeof LIGHT_COLORS, string>;

export const DARK_COLORS: ThemeColors = {
  bg: '#0B241C',
  surface: '#0B241C',
  surfaceSoft: '#123B2E',
  surfaceAlt: '#1A4A3A',
  hairline: 'rgba(255,255,255,0.10)',

  ink: '#FFFFFF',
  inkSecondary: 'rgba(255,255,255,0.82)',
  inkMuted: 'rgba(255,255,255,0.68)',

  primary: '#FF9D66',

  onGradient: '#0E2A22', // the gradient's own stops are unchanged in dark mode, so ink-on-gradient still passes the same way
  onFill: '#0E2A22',

  success: '#3DBE7A',
  protein: '#FF5E7E',
  carbs: '#FFB020',
  fat: '#8B6CF0',
  fiber: '#3DBE7A',

  destructive: '#FF9494', // dark mode needs its own lighter value — the light-mode #C23B40 fails AA against these dark surfaces
  water: '#5FBBEE',
  premium: '#FFCB66',

  onDestructive: '#0E2A22', // ink, not white — dark mode's destructive is light enough that ink passes here (7.22:1) while white would not

  errorBg: 'rgba(255,148,148,0.12)',
  errorText: '#FF9494',

  canvas: '#0B241C',
  card: '#123B2E',
  chip: '#1A4A3A',
  solid: '#FFFFFF',
  onSolid: '#0E2A22',
  track: 'rgba(255,255,255,0.12)',
  scrim: 'rgba(0,0,0,0.48)',
  sheetShadow: '0 -12px 32px -8px rgba(0,0,0,0.48)',
  thumb: '#FFFFFF',
  sliderTrack: 'rgba(255,255,255,0.24)',
  thumbShadow: '0 4px 12px rgba(0,0,0,0.24)',
  shadow: '0 8px 24px rgba(0,0,0,0.32)',
  glowInner: 'rgba(255,138,76,0.12)',
  glowMid: 'rgba(255,201,77,0.08)',
  glowOuter: 'rgba(255,201,77,0)',
  highlight: 'rgba(255,157,102,0.18)',
};
