import { StyleSheet } from 'react-native';
import { FONTS } from './fonts';
import { HARVEST_GRADIENT } from './gradients';
import { TYPE, tabContentPadding } from './layout';

// Shared style atoms reused across screens — layout shells, the card
// surface, text inputs, chip shape, the primary CTA's shape, the one dark
// "hero" card, and error boxes. Screen- or component-specific styles live
// alongside the component that uses them instead of here.
//
// A factory rather than a static StyleSheet.create export — colors (and
// now isDark, for the hero's dark-mode glow halo) must be read at render
// time via useCommonStyles() so styles pick up the active theme.
export function makeCommonStyles(colors, isDark = false, tabBarInsetBottom = 0) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    wrap: { paddingHorizontal: 16, paddingBottom: 40 },
    // Only MainTabs' own screens use this: the tab bar floats over their
    // content, so the last row needs room to scroll clear of it. Their
    // SafeAreaView must leave the bottom edge to this padding.
    tabScreenWrap: { paddingHorizontal: 16, paddingBottom: tabContentPadding(tabBarInsetBottom) },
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
    h1: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.heading, color: colors.ink, marginTop: 10, letterSpacing: -0.8 },
    tagline: { fontFamily: FONTS.bodyRegular, fontSize: 16, color: colors.inkMuted, marginTop: 6, lineHeight: 22 },

    card: {
      backgroundColor: colors.surfaceSoft,
      borderRadius: 18,
      padding: 16,
      borderCurve: 'continuous',
      // Warm-tinted in both themes, never neutral grey/black — dark mode
      // uses the hero's own dark warm hue instead of plain black so a
      // card's shadow still "belongs" to the kitchen palette.
      boxShadow: colors.cardShadow,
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
      boxShadow: colors.cardShadowFeatured,
      borderWidth: 1,
      borderColor: colors.hairline,
    },

    // The one dark "hero" card per key screen — dark warm fill,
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
      boxShadow: colors.heroShadow,
      // Solid fallback matching HERO_GRADIENT's first stop — paints
      // underneath the LinearGradient on every render, so the white
      // text inside a hero card is never left on a bare white
      // background on the rare device/frame where the gradient layer
      // itself fails to paint.
      backgroundColor: colors.heroFallback,
    },
    heroGlow: isDark
      ? {
          shadowColor: HARVEST_GRADIENT[1],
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
      color: colors.onHeroMuted,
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
    ctaText: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, letterSpacing: -0.3, color: colors.onGradient },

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
