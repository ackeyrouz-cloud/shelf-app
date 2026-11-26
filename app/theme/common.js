import { StyleSheet } from 'react-native';
import { FONTS } from './fonts';

// Shared style atoms reused across screens — layout shells, the card
// surface, text inputs, chip shape, the primary CTA's shape, the one dark
// "hero" card, and error boxes. Screen- or component-specific styles live
// alongside the component that uses them instead of here.
//
// A factory rather than a static StyleSheet.create export — colors (and
// now isDark, for the hero's dark-mode glow halo) must be read at render
// time via useCommonStyles() so styles pick up the active theme.
export function makeCommonStyles(colors, isDark = false, tabBarInsetBottom = 0) {
  // The floating pill tab bar (MainTabs): paddingTop 10 + paddingBottom 8
  // + each tab's own minHeight 44, plus its own marginBottom 10 lifting
  // it off the screen edge — the real, measured clearance a tab screen's
  // scroll content needs above the safe-area inset, not a guessed flat
  // number. A plain stack-pushed screen (no tab bar at all) uses `wrap`
  // and gets a much smaller, fixed padding instead.
  const TAB_BAR_CLEARANCE = 10 + 8 + 44 + 10 + 20; // + 20px gutter so content doesn't sit flush against it
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    wrap: { paddingHorizontal: 16, paddingBottom: 40 },
    // Only MainTabs' own 3 screens (Shelf, Recipes, Profile) use this —
    // every other screen is stack-pushed with no floating tab bar
    // beneath it and doesn't need this much clearance.
    tabScreenWrap: { paddingHorizontal: 16, paddingBottom: TAB_BAR_CLEARANCE + tabBarInsetBottom },
    header: { paddingTop: 24, paddingBottom: 12 },

    // Screen-identifying label (PROFILE / RECIPES / SHELF / ...) — always
    // inkSecondary, the same across every screen. The small colored icon
    // badge next to it (defined per-screen, tinted to that screen's own
    // accent) is what carries the per-tab color identity, not this text.
    eyebrow: {
      fontFamily: FONTS.bodyBold,
      fontSize: 11,
      letterSpacing: 1.5,
      textTransform: 'uppercase',
      color: colors.inkSecondary,
    },
    h1: { fontFamily: FONTS.displayExtraBold, fontSize: 32, color: colors.ink, marginTop: 10, letterSpacing: -0.8 },
    tagline: { fontFamily: FONTS.bodyRegular, fontSize: 16, color: colors.inkMuted, marginTop: 6, lineHeight: 22 },

    card: {
      backgroundColor: colors.surfaceSoft,
      borderRadius: 18,
      padding: 16,
      borderCurve: 'continuous',
      // Warm-tinted in both themes, never neutral grey/black — dark mode
      // uses the hero's own deep-forest hue instead of plain black so a
      // card's shadow still "belongs" to the kitchen palette.
      boxShadow: `0 8px 22px ${isDark ? 'rgba(5,16,12,0.55)' : 'rgba(61,42,20,0.08)'}`,
      borderWidth: 1,
      borderColor: colors.hairline,
    },
    // A bigger, more generous radius for a card meant to stand out as the
    // single focal point of a screen (used alongside `hero` below, or on
    // its own for a prominent non-hero panel).
    cardFeatured: {
      backgroundColor: colors.surfaceSoft,
      borderRadius: 26,
      padding: 18,
      borderCurve: 'continuous',
      boxShadow: `0 10px 26px ${isDark ? 'rgba(5,16,12,0.6)' : 'rgba(61,42,20,0.10)'}`,
      borderWidth: 1,
      borderColor: colors.hairline,
    },

    // The one dark "hero" card per key screen — deep-forest radial fill,
    // white text, used for today's calorie ring on Profile and the
    // recipe-results header. In light mode it reads as a deliberately
    // darker focal point; in dark mode the page is already this dark, so
    // `heroGlow` (spread on the same wrapping view) lifts it with a warm
    // halo instead, since "darker than the page" isn't available there.
    hero: {
      borderRadius: 26,
      borderCurve: 'continuous',
      padding: 20,
      overflow: 'hidden',
      boxShadow: isDark ? 'none' : '0 18px 40px -12px rgba(11,36,28,0.55)',
      // Solid fallback matching HERO_GRADIENT's first stop — paints
      // underneath the LinearGradient on every render, so the white
      // text inside a hero card is never left on a bare white
      // background on the rare device/frame where the gradient layer
      // itself fails to paint.
      backgroundColor: '#123B2E',
    },
    heroGlow: isDark
      ? {
          shadowColor: '#FF8A4C',
          shadowOffset: { width: 0, height: 0 },
          shadowRadius: 26,
          shadowOpacity: 0.22,
          elevation: 8,
        }
      : null,
    heroLabel: {
      fontFamily: FONTS.bodyBold,
      fontSize: 10.5,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: 'rgba(255,255,255,0.68)',
      textAlign: 'center',
    },

    input: {
      flex: 1,
      fontFamily: FONTS.bodyRegular,
      fontSize: 16,
      paddingVertical: 12,
      paddingHorizontal: 16,
      minHeight: 48,
      borderRadius: 14,
      borderCurve: 'continuous',
      backgroundColor: colors.surfaceAlt,
      color: colors.ink,
    },

    filterTitle: {
      fontFamily: FONTS.bodyBold,
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 1,
      color: colors.inkMuted,
      marginBottom: 10,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    // Shape only — ChipRow renders the active/inactive fill itself
    // (gradient vs. ghost border) since an active chip needs a real
    // gradient component, not an expressible flat StyleSheet color.
    chip: {
      minHeight: 44,
      borderRadius: 999,
      borderCurve: 'continuous',
      paddingVertical: 10,
      paddingHorizontal: 16,
      justifyContent: 'center',
    },
    chipText: { fontFamily: FONTS.bodyBold, fontSize: 13 },

    cta: { marginTop: 24, minHeight: 54, paddingVertical: 17, alignItems: 'center', justifyContent: 'center' },
    ctaText: { fontFamily: FONTS.displayExtraBold, fontSize: 16, letterSpacing: -0.3, color: colors.onGradient },

    ghostButton: {
      backgroundColor: colors.bg,
      borderWidth: 1.5,
      borderColor: colors.hairline,
      borderRadius: 999,
      borderCurve: 'continuous',
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    ghostButtonText: { fontFamily: FONTS.bodyBold, fontSize: 14, color: colors.ink },

    errorBox: {
      marginTop: 16,
      backgroundColor: colors.errorBg,
      borderRadius: 14,
      borderCurve: 'continuous',
      padding: 14,
    },
    errorText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: colors.errorText, lineHeight: 19 },

    expandHint: { fontFamily: FONTS.bodySemiBold, fontSize: 12.5, color: colors.inkMuted, marginTop: 8 },

    footer: {
      fontFamily: FONTS.bodyBold,
      fontSize: 11,
      color: colors.inkMuted,
      textAlign: 'center',
      marginTop: 32,
      letterSpacing: 0.5,
    },
  });
}
