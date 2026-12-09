import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Diet and training are asked after the first session, not during it.
 * Onboarding marks both as pending for this user; Profile offers them until
 * each is done or the card is dismissed. Accounts that onboarded before
 * this existed never see the card (nothing is pending for them).
 */
export type LaterItem = 'diet' | 'training';
export type LaterState = Record<LaterItem, boolean>;

const key = (userId: string) => `shelf.setupLater.${userId}`;

export async function markSetupLater(userId: string): Promise<void> {
  await AsyncStorage.setItem(key(userId), JSON.stringify({ diet: true, training: true })).catch(() => {});
}

/** What's still pending, or null when nothing is (or it can't be read). */
export async function getSetupLater(userId: string): Promise<LaterState | null> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<LaterState>;
    const state = { diet: !!s.diet, training: !!s.training };
    return state.diet || state.training ? state : null;
  } catch {
    return null;
  }
}

export async function completeSetupLater(userId: string, item: LaterItem): Promise<void> {
  const state = await getSetupLater(userId);
  if (!state) return;
  await AsyncStorage.setItem(key(userId), JSON.stringify({ ...state, [item]: false })).catch(() => {});
}

export async function dismissSetupLater(userId: string): Promise<void> {
  await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
