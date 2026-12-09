import { AccessibilityInfo, LogBox } from 'react-native';
import {
  createNavigationContainerRef,
  type LinkingOptions,
  type NavigatorScreenParams,
} from '@react-navigation/native';

// Only the routes reachable by a dev link.
type TabParams = { Shelf: undefined; Recipes: undefined; Profile: undefined };
type MainParams = {
  Tabs: NavigatorScreenParams<TabParams>;
  Training: undefined;
  Settings: undefined;
  WeekPlan: undefined;
  EditTargets: NavigatorScreenParams<{
    Goal: undefined;
    Weight: undefined;
    Height: undefined;
    Pace: undefined;
    Review: undefined;
  }>;
};
type RootParams = { Main: NavigatorScreenParams<MainParams> };

// Dev builds only: lets scripts/snap.sh open a screen with
// `xcrun simctl openurl booted shelf://dev/profile`. The `dev` prefix keeps
// these apart from auth links (shelf://reset-password?code=…), which
// AuthContext handles itself. Release builds pass no linking config at all.
export const DEV_LINKING: LinkingOptions<RootParams> = {
  prefixes: ['shelf://dev'],
  config: {
    screens: {
      Main: {
        screens: {
          Tabs: { screens: { Shelf: 'shelf', Recipes: 'recipes', Profile: 'profile' } },
          Training: 'training',
          Settings: 'settings',
          WeekPlan: 'week-plan',
          EditTargets: {
            path: 'edit-targets',
            screens: { Goal: '', Weight: 'weight', Height: 'height', Pace: 'pace', Review: 'review' },
          },
        },
      },
    },
  },
};

// Dev builds only: a handle a simulator script can drive over Metro's
// debugger (no taps, no "Open in Shelf?" prompt): navigate anywhere, and
// switch the theme for a screenshot without saving it. Never set in a
// release build.
export const devNavigationRef = createNavigationContainerRef();
type DevHandle = {
  nav: typeof devNavigationRef;
  setTheme?: (mode: 'light' | 'dark') => void;
  hideLogs: () => void;
  /** What the app sees for the system Reduce Motion setting. */
  reduceMotion: () => Promise<boolean>;
  /** Screens register screenshot previews here: on-screen state only, no writes. */
  preview: Record<string, (...args: never[]) => void>;
};
export const devHandle: DevHandle | null = __DEV__
  ? {
      nav: devNavigationRef,
      hideLogs: () => LogBox.ignoreAllLogs(true),
      reduceMotion: () => AccessibilityInfo.isReduceMotionEnabled(),
      preview: {},
    }
  : null;
if (devHandle) (globalThis as { __shelfDev?: DevHandle }).__shelfDev = devHandle;
