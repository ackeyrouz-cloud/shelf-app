import React, { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { supabase, getAuthHeaders } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { dedupeNewItems } from '../lib/dedupe';
import { API_BASE_URL, REQUEST_TIMEOUT_MS, TIMEOUT_MESSAGE, OVERLOADED_MESSAGE } from '../lib/config';

export interface PantryItem {
  id: string;
  name: string;
}

export interface PantryValue {
  pantry: PantryItem[];
  pantryLoading: boolean;
  pantryBusy: boolean;
  pantryError: string;
  photoLoading: boolean;
  photoError: string;
  lastAddedIds: string[];
  addFromText: (inputText: string) => Promise<void>;
  /** Resolves false when nothing was removed. */
  removeItem: (id: string) => Promise<boolean>;
  clearAll: () => Promise<void>;
  /** Cooked it: takes these items off the shelf in one delete. */
  takeItems: (ids: string[]) => Promise<{ error: unknown }>;
  /** Undo for takeItems: puts items back by name (new rows). */
  putBack: (names: string[]) => Promise<{ error: unknown }>;
  pickPhoto: () => Promise<void>;
  reloadPantry: () => Promise<void>;
}

const PantryContext = createContext<PantryValue | undefined>(undefined);

export function PantryProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  // pantry items are { id, name } — id is the pantry_items row id, needed for delete
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [pantryLoading, setPantryLoading] = useState(true);
  const [pantryBusy, setPantryBusy] = useState(false);
  const [pantryError, setPantryError] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  // Ids from the most recent add (photo scan or typed text), in the order
  // they were inserted — read by ShelfScreen to decide which PantryTags
  // play the spring "drop" entrance and in what stagger order. Never
  // auto-cleared: a stale id just means no component mounts for it again,
  // so there's nothing left to animate — harmless to leave as-is.
  const [lastAddedIds, setLastAddedIds] = useState<string[]>([]);

  const fetchPantry = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('pantry_items')
      .select('id, name')
      .order('created_at', { ascending: true });
    return { data, fetchError };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    // A new user (or sign-in) starts from an empty, loading pantry: one
    // render per sign-in, never per screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPantry([]);
    setPantryError('');
    setPantryLoading(true);
    (async () => {
      const { data, fetchError } = await fetchPantry();
      if (cancelled) return;
      if (fetchError) {
        setPantryError("Couldn't load your pantry. Check your connection and try again.");
      } else {
        setPantry(data || []);
      }
      setPantryLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, fetchPantry]);

  // For pull-to-refresh — deliberately doesn't touch pantryLoading (that's
  // the full-screen initial-load spinner); RefreshControl already shows its
  // own indicator for a manual refresh.
  const reloadPantry = async () => {
    setPantryError('');
    const { data, fetchError } = await fetchPantry();
    if (fetchError) {
      setPantryError("Couldn't load your pantry. Check your connection and try again.");
    } else {
      setPantry(data || []);
    }
  };

  const addFromText = async (inputText: string) => {
    if (!inputText.trim() || pantryBusy) return;
    const parts = inputText
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean);
    const newNames = dedupeNewItems(parts, pantry);
    if (newNames.length === 0) return;
    setPantryError('');
    setPantryBusy(true);
    const { data, error: insertError } = await supabase
      .from('pantry_items')
      .insert(newNames.map((name) => ({ user_id: userId, name })))
      .select('id, name');
    if (insertError) {
      setPantryError("Couldn't add that to your pantry. Check your connection and try again.");
    } else {
      setPantry((prev) => [...prev, ...(data || [])]);
      setLastAddedIds((data || []).map((i) => i.id));
    }
    setPantryBusy(false);
  };

  // Resolves false when nothing was removed, so the tag can slide back.
  const removeItem = async (id: string) => {
    if (pantryBusy) return false;
    setPantryError('');
    setPantryBusy(true);
    const { error: deleteError } = await supabase.from('pantry_items').delete().eq('id', id);
    if (deleteError) {
      setPantryError("Couldn't remove that item. Check your connection and try again.");
    } else {
      setPantry((prev) => prev.filter((p) => p.id !== id));
    }
    setPantryBusy(false);
    return !deleteError;
  };

  const takeItems = async (ids: string[]) => {
    if (!ids.length) return { error: null };
    const { error: deleteError } = await supabase.from('pantry_items').delete().in('id', ids);
    if (!deleteError) setPantry((prev) => prev.filter((p) => !ids.includes(p.id)));
    return { error: deleteError };
  };

  const putBack = async (names: string[]) => {
    // Skips anything already back on the shelf (added again meanwhile).
    const missing = dedupeNewItems(names, pantry);
    if (!missing.length) return { error: null };
    const { data, error: insertError } = await supabase
      .from('pantry_items')
      .insert(missing.map((name: string) => ({ user_id: userId, name })))
      .select('id, name');
    if (!insertError) setPantry((prev) => [...prev, ...(data || [])]);
    return { error: insertError };
  };

  const clearAll = async () => {
    if (pantryBusy || pantry.length === 0) return;
    setPantryError('');
    setPantryBusy(true);
    const { error: deleteError } = await supabase.from('pantry_items').delete().eq('user_id', userId);
    if (deleteError) {
      setPantryError("Couldn't clear your pantry. Check your connection and try again.");
    } else {
      setPantry([]);
    }
    setPantryBusy(false);
  };

  const pickPhoto = async () => {
    setPhotoError('');
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Enable camera access in Settings to scan your shelf.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        base64: true,
        quality: 0.6,
        allowsEditing: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];

      setPhotoLoading(true);
      const authHeaders = await getAuthHeaders();
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      const res = await fetch(`${API_BASE_URL}/identify-ingredients`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ base64: asset.base64, mediaType: 'image/jpeg' }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (data.timeout) {
        setPhotoError(TIMEOUT_MESSAGE);
      } else if (data.overloaded) {
        setPhotoError(OVERLOADED_MESSAGE);
      } else if (data.notFood) {
        setPhotoError("That doesn't look like food — try another photo.");
      } else if (Array.isArray(data.items) && data.items.length) {
        const newNames = dedupeNewItems(data.items, pantry);
        if (newNames.length > 0) {
          const { data: inserted, error: insertError } = await supabase
            .from('pantry_items')
            .insert(newNames.map((name) => ({ user_id: userId, name })))
            .select('id, name');
          if (insertError) {
            setPhotoError("Identified items, but couldn't save them to your pantry. Try again.");
          } else {
            setPantry((prev) => [...prev, ...(inserted || [])]);
            setLastAddedIds((inserted || []).map((i) => i.id));
          }
        }
      } else {
        setPhotoError("Couldn't identify anything in that photo — try typing instead.");
      }
    } catch (e) {
      setPhotoError(
        (e as Error)?.name === 'AbortError'
          ? TIMEOUT_MESSAGE
          : 'Photo reading failed. Check your connection and try again.',
      );
    } finally {
      clearTimeout(timeoutId);
      setPhotoLoading(false);
    }
  };

  const value: PantryValue = {
    pantry,
    pantryLoading,
    pantryBusy,
    pantryError,
    photoLoading,
    photoError,
    lastAddedIds,
    addFromText,
    removeItem,
    takeItems,
    putBack,
    clearAll,
    pickPhoto,
    reloadPantry,
  };

  return <PantryContext.Provider value={value}>{children}</PantryContext.Provider>;
}

export function usePantry(): PantryValue {
  const ctx = useContext(PantryContext);
  if (ctx === undefined) throw new Error('usePantry must be used within a PantryProvider');
  return ctx;
}
