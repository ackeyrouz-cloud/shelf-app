/**
 * The one wellbeing line: shown once when a new plan is set (end of
 * onboarding) and always in Settings › About. Never during logging.
 *
 * SUPPORT_URL is for the owner to fill in with a verified Canadian support
 * resource. Until then it holds the release marker, so an EAS build fails
 * (scripts/check-markers.mjs) and the app shows the line without a link.
 */
export const SUPPORT_URL = 'LINK PLACEHOLDER';

export const WELLBEING_NOTE =
  "If tracking food ever starts to feel stressful, it's okay to take a break. You can hide streaks and rewards in " +
  'Settings at any time.';

export const SUPPORT_LABEL = 'Support in Canada';

/** True once SUPPORT_URL is a real https link. */
export function hasSupportLink(url: string = SUPPORT_URL): boolean {
  return /^https:\/\/\S+$/.test(url);
}
