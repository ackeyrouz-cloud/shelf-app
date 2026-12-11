// "Kitchen", Oat & Tomato (owner's pick, 2026-11-30): warm oat paper and
// charcoal-brown ink in light mode, a cast-iron brown in dark mode, and one
// yellow-orange-coral harvest gradient for the hero and primary action
// (theme/gradients.ts). Every color in the app comes from this file.
//
// Contrast (WCAG, checked by script; normal text needs 4.5:1):
//   light  ink 14.3-15.9, inkSecondary 8.5-10.4, inkMuted 5.6-6.8 on
//          bg/canvas/card/chip; ink on every gradient stop >= 6.2;
//          white on solid ink 15.9; error/destructive text 4.9-5.6 on
//          canvas, chip and the error tint; accentText 4.85-5.9.
//   dark   ink 13.2-17.1, inkSecondary 9.4-11.7, inkMuted 7.0-8.3 on
//          canvas/card/chip; destructive 7.6 on card.
//
// Macro colors are dots, bars and rings only, never text. They sit on four
// separate lightness steps (at least 1.42:1 apart in both themes) so they
// stay distinct without relying on hue, and protein is a berry well away
// from the gradient's coral end. Destructive red is its own token, used
// only for real delete confirmations, never as a plain button color.
export const LIGHT_COLORS = {
  bg: '#FFFFFF',
  surface: '#FFFFFF', // alias for bg (navigation theme)
  surfaceSoft: '#F7F2EA', // oat: most cards
  surfaceAlt: '#EFE8DC', // one step deeper: inputs, tags, nested rows
  hairline: '#E6DED1',

  ink: '#26211C', // charcoal brown, never pure black
  inkSecondary: '#463F37',
  inkMuted: '#625A51',

  // Flat accent from the gradient's mid stop: icon tints, borders, tints.
  // Never text: on light surfaces it is about 2:1.
  primary: '#FF9A57',
  // The accent when it is text (links): AA on every light surface.
  accentText: '#A8461A',
  // The toast's action, on the toast's inverted (ink) background.
  toastAction: '#FF9A57',

  // Text/icons on the gradient or on a flat primary/success fill.
  onGradient: '#26211C',
  onFill: '#26211C',

  success: '#2FA164',
  protein: '#901B5A', // berry
  carbs: '#FFA201', // amber
  fat: '#764CEB', // violet
  fiber: '#2FA164', // green

  destructive: '#B0333A', // only for real delete confirmations
  water: '#2E8BC9', // decorative only
  premium: '#D4920A', // streak flame, decorative only

  // Text on the one solid-destructive button (Delete Account).
  onDestructive: '#FFFFFF',

  errorBg: 'rgba(176,51,58,0.08)',
  errorText: '#B0333A',

  canvas: '#F7F2EA',
  card: '#FFFFFF',
  chip: '#EFE8DC',
  solid: '#26211C',
  onSolid: '#FFFFFF',
  track: '#E6DED1',
  scrim: 'rgba(38,33,28,0.32)',
  sheetShadow: '0 -12px 32px -8px rgba(60,40,20,0.25)',
  thumb: '#FFFFFF',
  sliderTrack: '#E6DED1',
  thumbShadow: '0 4px 12px rgba(0,0,0,0.24)',
  shadow: '0 8px 24px rgba(60,40,20,0.08)',
  cardShadow: '0 8px 22px rgba(60,40,20,0.08)',
  cardShadowFeatured: '0 10px 26px rgba(60,40,20,0.10)',
  heroShadow: '0 18px 40px -12px rgba(26,22,19,0.55)',
  toastShadow: '0 10px 24px -6px rgba(0,0,0,0.35)',
  // Frosted pill over a recipe photo.
  frost: 'rgba(255,255,255,0.55)',
  // The warm halo behind the calorie ring, centre to edge.
  glowInner: 'rgba(255,154,87,0.12)',
  glowMid: 'rgba(255,196,107,0.08)',
  glowOuter: 'rgba(255,196,107,0)',
  // Warm tint behind a just-added row.
  highlight: 'rgba(255,154,87,0.14)',

  // Text and icons on the dark hero card (same in both themes).
  onHero: '#FFFFFF',
  onHeroSecondary: 'rgba(255,255,255,0.82)',
  onHeroMuted: 'rgba(255,255,255,0.68)',
  onHeroTint: 'rgba(255,255,255,0.14)',
  heroFallback: '#2E2620', // HERO_GRADIENT's first stop, painted under it

  // The shelf's glass jars and earned objects (components/shelf/JarShelf).
  // One light source, top left. No gradients: softness is blur and alpha.
  jarGlass: '#FBF6EF',
  jarWall: '#DDD2C2',
  jarLid: '#8C6B4F',
  jarLidShade: '#6E523C',
  jarBandShade: '#D9652A',
  jarBandGloss: 'rgba(255,255,255,0.35)',
  jarInnerShade: 'rgba(60,40,20,0.10)',
  jarSpecular: 'rgba(255,255,255,0.85)',
  jarContactShadow: 'rgba(60,40,20,0.18)',
  // Jar, the mascot (components/jar/Jar): three liquid layers, bottom to top,
  // the face where it sits on glass or on liquid, and the cheeks.
  jarLayer1: '#FF7A59',
  jarLayer2: '#FF9A57',
  jarLayer3: '#FFC46B',
  jarLayerGloss: 'rgba(255,255,255,0.4)',
  jarFaceOnGlass: '#26211C',
  jarFaceOnLiquid: '#26211C',
  // Catchlights: only ever on ink eyes (cream eyes in dark mode get none).
  jarGlint: 'rgba(255,255,255,0.85)',
  // Jar's own glass highlight (the shelf jars keep jarSpecular), and a soft
  // sheen at the top of each band fading to nothing: Jar's only gradients.
  jarHighlight: 'rgba(255,255,255,0.5)',
  jarSheen: 'rgba(255,255,255,0.22)',
  jarSheenClear: 'rgba(255,255,255,0)',
  jarBlush: 'rgba(255,122,89,0.35)',
  // Cheeks over the liquid: rosier, so they still read on the orange band.
  jarBlushOnLiquid: 'rgba(214,58,74,0.32)',
  // Hairline round the hero's bubble and calories card: none in light mode
  // (the shadow carries them), visible in dark mode where shadows vanish.
  heroEdge: 'rgba(230,222,209,0)',
  // Screen backgrounds fading to clear, for the fade behind the floating tab bar.
  canvasClear: 'rgba(247,242,234,0)',
  bgClear: 'rgba(255,255,255,0)',
  plank: '#E6DED1',
  plankEdge: '#CFC3B1',
  oak: '#C9A27A',
  oakEdge: '#A47E58',
  copper: '#B8693A',
  copperShade: '#8F4F29',
  terracotta: '#C0704F',
  herbLeaf: '#5E8C4A',

  // The camera screen is always dark, whatever the theme.
  cameraBg: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: 'rgba(0,0,0,0.5)',
};

export type ThemeColors = Record<keyof typeof LIGHT_COLORS, string>;

export const DARK_COLORS: ThemeColors = {
  bg: '#1A1613',
  surface: '#1A1613',
  surfaceSoft: '#26201B',
  surfaceAlt: '#332B24',
  hairline: 'rgba(255,248,240,0.10)',

  ink: '#FFF8F0',
  inkSecondary: 'rgba(255,248,240,0.82)',
  inkMuted: 'rgba(255,248,240,0.68)',

  primary: '#FFA46A',
  accentText: '#FFA46A',
  toastAction: '#A8461A', // the dark-mode toast is cream

  onGradient: '#26211C', // gradient stops are the same in dark mode
  onFill: '#26211C',

  success: '#38C279',
  protein: '#CD2780',
  carbs: '#FFC156',
  fat: '#997AF0',
  fiber: '#38C279',

  destructive: '#FF9494', // lighter: the light-mode red fails on dark cards
  water: '#5FBBEE',
  premium: '#FFCB66',

  onDestructive: '#26211C', // ink passes on the light dark-mode red (7.5:1)

  errorBg: 'rgba(255,148,148,0.12)',
  errorText: '#FF9494',

  canvas: '#1A1613',
  card: '#26201B',
  chip: '#332B24',
  solid: '#FFF8F0',
  onSolid: '#26211C',
  track: 'rgba(255,248,240,0.12)',
  scrim: 'rgba(0,0,0,0.48)',
  sheetShadow: '0 -12px 32px -8px rgba(0,0,0,0.48)',
  thumb: '#FFFFFF',
  sliderTrack: 'rgba(255,248,240,0.24)',
  thumbShadow: '0 4px 12px rgba(0,0,0,0.24)',
  shadow: '0 8px 24px rgba(0,0,0,0.32)',
  cardShadow: '0 8px 22px rgba(10,8,6,0.55)',
  cardShadowFeatured: '0 10px 26px rgba(10,8,6,0.6)',
  heroShadow: 'none',
  toastShadow: '0 10px 24px -6px rgba(0,0,0,0.5)',
  frost: 'rgba(255,255,255,0.55)',
  glowInner: 'rgba(255,154,87,0.12)',
  glowMid: 'rgba(255,196,107,0.08)',
  glowOuter: 'rgba(255,196,107,0)',
  highlight: 'rgba(255,164,106,0.18)',

  onHero: '#FFFFFF',
  onHeroSecondary: 'rgba(255,255,255,0.82)',
  onHeroMuted: 'rgba(255,255,255,0.68)',
  onHeroTint: 'rgba(255,255,255,0.14)',
  heroFallback: '#2E2620',

  jarGlass: 'rgba(255,248,240,0.06)',
  jarWall: 'rgba(255,248,240,0.26)',
  jarLid: '#A8836A',
  jarLidShade: '#7E604B',
  jarBandShade: '#D97A3F',
  jarBandGloss: 'rgba(255,255,255,0.35)',
  jarInnerShade: 'rgba(0,0,0,0.35)',
  jarSpecular: 'rgba(255,248,240,0.22)',
  jarContactShadow: 'rgba(0,0,0,0.45)',
  jarLayer1: '#FF7A59',
  jarLayer2: '#FF9A57',
  jarLayer3: '#FFC46B',
  jarLayerGloss: 'rgba(255,255,255,0.4)',
  jarFaceOnGlass: '#FFF8F0',
  jarFaceOnLiquid: '#26211C',
  jarGlint: 'rgba(255,255,255,0.9)',
  jarHighlight: 'rgba(255,248,240,0.22)',
  jarSheen: 'rgba(255,255,255,0.18)',
  jarSheenClear: 'rgba(255,255,255,0)',
  jarBlush: 'rgba(255,122,89,0.35)',
  jarBlushOnLiquid: 'rgba(214,58,74,0.32)',
  heroEdge: 'rgba(255,248,240,0.10)',
  canvasClear: 'rgba(26,22,19,0)',
  bgClear: 'rgba(26,22,19,0)',
  plank: 'rgba(255,248,240,0.12)',
  plankEdge: 'rgba(255,248,240,0.2)',
  oak: '#8A6D52',
  oakEdge: '#54412F',
  copper: '#C77A4A',
  copperShade: '#9A5A33',
  terracotta: '#D08262',
  herbLeaf: '#7FAF68',

  cameraBg: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: 'rgba(0,0,0,0.5)',
};
