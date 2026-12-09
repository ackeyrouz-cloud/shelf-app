import React, { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { refreshedTargets, type ActivityLevel, type Sex } from '../lib/targets';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

/** A row of public.profiles (see supabase/migrations). */
export interface Profile {
  id: string;
  weight: number | null;
  height: number | null;
  age: number | null;
  sex: Sex | null;
  activity_level: ActivityLevel | null;
  goal: 'lose' | 'maintain' | 'gain' | 'healthier' | null;
  diet_tags: string[];
  allergies: string[];
  weekly_goal_rate: number | null;
  target_weight: number | null;
  target_timeframe_weeks: number | null;
  target_calories: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
  target_fiber_g: number | null;
  target_water_ml: number;
  /** Formula version the stored targets were made with (0 = before versioning). */
  targets_version?: number | null;
  /** The user typed their own targets: never recomputed automatically. */
  targets_custom?: boolean | null;
  /** The user's own macro split (percent of calories); refresh never overwrites it. */
  macro_split_custom?: boolean | null;
  macro_protein_pct?: number | null;
  macro_carbs_pct?: number | null;
  macro_fat_pct?: number | null;
  unit_system: 'metric' | 'imperial';
  notifications_enabled: boolean;
  /** Hides the streak, jars, milestones, day-logged and recap. Logging is unchanged. */
  hide_rewards?: boolean | null;
  /** In-app Sunday recap. */
  recap_enabled?: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileValue {
  /** undefined = not fetched yet, null = no row yet */
  profile: Profile | null | undefined;
  profileLoading: boolean;
  profileError: string;
  needsOnboarding: boolean;
  loadProfile: () => Promise<void>;
  setProfile: (profile: Profile | null | undefined) => void;
}

const ProfileContext = createContext<ProfileValue | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  // undefined = not fetched yet, null = no profile row exists yet, object = profile data
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    setProfile(undefined);
    setProfileLoading(true);
    setProfileError('');
    const { data, error: fetchError } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (fetchError) {
      setProfileError("Couldn't load your profile. Check your connection and try again.");
      setProfileLoading(false);
      return;
    }
    // Targets saved by an older formula are recomputed here, so a formula
    // fix reaches existing accounts on their next app start. The fresh
    // numbers show at once; the save is checked, and a failed save just
    // means the same refresh runs again next launch.
    const update = refreshedTargets(data);
    if (!update) {
      setProfile(data);
      setProfileLoading(false);
      return;
    }
    setProfile({ ...data, ...update });
    setProfileLoading(false);
    let { error: saveError } = await supabase.from('profiles').update(update).eq('id', userId);
    // Before the targets_version migration runs, save the numbers without it.
    if (saveError?.code === '42703' || /targets_version/.test(saveError?.message ?? '')) {
      const { targets_version: _version, ...withoutVersion } = update;
      ({ error: saveError } = await supabase.from('profiles').update(withoutVersion).eq('id', userId));
    }
    if (saveError && __DEV__) console.error('[profile] could not save refreshed targets', saveError);
  }, [userId]);

  // Loads once per signed-in user; loadProfile resets to loading first, one
  // render per sign-in.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadProfile();
  }, [loadProfile]);

  const needsOnboarding = !profile || profile.weight == null || profile.height == null || profile.age == null;

  const value: ProfileValue = {
    profile,
    profileLoading,
    profileError,
    needsOnboarding,
    loadProfile,
    setProfile,
  };

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileValue {
  const ctx = useContext(ProfileContext);
  if (ctx === undefined) throw new Error('useProfile must be used within a ProfileProvider');
  return ctx;
}
