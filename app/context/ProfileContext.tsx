import React, { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { ActivityLevel, Sex } from '../lib/targets';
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
  unit_system: 'metric' | 'imperial';
  notifications_enabled: boolean;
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
    } else {
      setProfile(data);
    }
    setProfileLoading(false);
  }, [userId]);

  useEffect(() => {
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
