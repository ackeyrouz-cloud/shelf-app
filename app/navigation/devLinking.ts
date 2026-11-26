import type { LinkingOptions, NavigatorScreenParams } from '@react-navigation/native';

// Only the routes reachable by a dev link.
type TabParams = { Shelf: undefined; Recipes: undefined; Profile: undefined };
type MainParams = {
  Tabs: NavigatorScreenParams<TabParams>;
  Training: undefined;
  Settings: undefined;
  WeekPlan: undefined;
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
        },
      },
    },
  },
};
