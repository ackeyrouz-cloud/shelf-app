import React, { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from '../theme/colors';
import { makeCommonStyles } from '../theme/common';
import { devHandle } from '../navigation/devLinking';

const STORAGE_KEY = 'shelf.themeMode';

type ThemeMode = 'light' | 'dark';

export interface ThemeValue {
  mode: ThemeMode;
  colors: ThemeColors;
  isDark: boolean;
  setThemeMode: (next: ThemeMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Starts on the default for new users (light) and swaps in the stored
  // preference once AsyncStorage resolves, rather than blocking the first
  // render on it — a brief light->dark swap for dark-mode users is less
  // disruptive than a blank screen for everyone on every launch.
  const [mode, setMode] = useState<ThemeMode>('light');

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') setMode(stored);
    })();
  }, []);

  // Dev builds only: lets a simulator script switch the theme for a
  // screenshot without saving it (see navigation/devLinking.ts).
  useEffect(() => {
    if (devHandle) devHandle.setTheme = setMode;
  }, []);

  // Ties native chrome (keyboard appearance, alerts/action sheets, date
  // pickers) to the app's own toggle rather than the device's system
  // setting — app.json's userInterfaceStyle is left as "automatic" so this
  // runtime override isn't fighting a hardcoded native declaration.
  useEffect(() => {
    // react-native-web's Appearance shim doesn't implement this — guard
    // rather than crash the whole app on web; native (iOS/Android) always
    // has it, so this is a no-op difference there.
    if (typeof Appearance.setColorScheme === 'function') {
      Appearance.setColorScheme(mode);
    }
  }, [mode]);

  const setThemeMode = (next: ThemeMode) => {
    setMode(next);
    AsyncStorage.setItem(STORAGE_KEY, next);
  };

  const toggleMode = () => setThemeMode(mode === 'dark' ? 'light' : 'dark');

  const value = useMemo<ThemeValue>(
    () => ({
      mode,
      colors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS,
      isDark: mode === 'dark',
      setThemeMode,
      toggleMode,
    }),
    [mode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (ctx === undefined) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}

export function useCommonStyles() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  return useMemo(() => makeCommonStyles(colors, isDark, insets.bottom), [colors, isDark, insets.bottom]);
}
