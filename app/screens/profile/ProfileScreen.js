import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, Text, Alert, StyleSheet, RefreshControl, AccessibilityInfo } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';
import { FONTS } from '../../theme/fonts';
import { CHIP_SKELETON_WIDTH, HIT, RADIUS, SPACE, TYPE, tabContentPadding } from '../../theme/layout';
import { DURATION, STAGGER_MS } from '../../theme/motion';
import { PreferencesPrompt } from '../../components/PreferencesPrompt';
import { TopBar } from '../../components/profile/TopBar';
import { JarHero } from '../../components/profile/JarHero';
import { TrainingChip } from '../../components/profile/TrainingChip';
import { TrainingSheet } from '../../components/profile/TrainingSheet';
import { MacroGrid } from '../../components/profile/MacroGrid';
import { TargetsEmpty } from '../../components/profile/TargetsEmpty';
import { TargetsNotice } from '../../components/profile/TargetsNotice';
import { Skeleton } from '../../components/Skeleton';
import { WaterRow } from '../../components/profile/WaterRow';
import { WaterSheet } from '../../components/profile/WaterSheet';
import { MealsSection } from '../../components/profile/MealsSection';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../context/ProfileContext';
import {
  getMealLogsForDate,
  getYesterdayLogs,
  getLogAgainFoods,
  localDateString,
  relogMeals,
  deleteMealLogs,
} from '../../lib/mealLogs';
import { foodFromRecentLog } from '../../lib/foodSearch';
import { LogAgainRow } from '../../components/profile/LogAgainRow';
import { SetupLaterCard } from '../../components/profile/SetupLaterCard';
import { NotificationPrimer } from '../../components/profile/NotificationPrimer';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  syncSundayRecap,
} from '../../lib/notifications';
import { supabase } from '../../lib/supabase';
import { getSetupLater, dismissSetupLater } from '../../lib/setupLater';
import { SameAsYesterday } from '../../components/profile/SameAsYesterday';
import { Toast } from '../../components/Toast';
import { waterGoalMet } from '../../lib/waterFormat';
import {
  quickAddAmounts,
  displayToMl,
  displayUnitLabel,
  getWaterForDate,
  addWater,
  resetWaterForDate,
} from '../../lib/water';
import {
  trainingWeekStart,
  getTrainingDaysForWeek,
  setTrainingDayForDate,
  clearTrainingDayForDate,
  describeTrainingDayError,
} from '../../lib/trainingDay';
import { getTrainingTypes, nextIntensity } from '../../lib/trainingTypes';
import {
  applyTrainingDayAdjustment,
  trainingCarbPercent,
  formatCarbPercent,
  goalMet,
  targetsLookHigh,
} from '../../lib/targets';
import { getLoggingStreak } from '../../lib/streak';
import { version } from '../../lib/dataVersion';
import { devHandle } from '../../navigation/devLinking';
import { reachedMilestone, MILESTONE_NOTE } from '../../lib/milestones';
import { getKitchenDayCounts } from '../../lib/kitchenDays';
import { isDayLogged, markDayLogged } from '../../lib/loggedDays';
import { DayLoggedSheet } from '../../components/profile/DayLoggedSheet';
import { daysAway, kitchenDayTotal, nextUnlock } from '../../lib/shelf';
import { WelcomeBack } from '../../components/profile/WelcomeBack';
import { isSunday } from '../../lib/recap';
import { Icon } from '../../components/Icon';
import { SpringPressable } from '../../components/SpringPressable';
import { dayKey } from '../../lib/streakCount';
import { MilestoneNote } from '../../components/profile/MilestoneNote';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Staggered entrance; Reanimated skips it when Reduce Motion is on.
const enter = (step) => FadeInUp.delay(step * STAGGER_MS).duration(DURATION.enter);

const EMPTY_SET = new Set();
const NO_LOGS = [];

function sumTotals(rows) {
  return rows.reduce(
    (acc, log) => {
      const s = log.servings_logged;
      acc.calories += log.calories_per_serving * s;
      acc.protein += log.protein_g_per_serving * s;
      acc.carbs += log.carbs_g_per_serving * s;
      acc.fat += log.fat_g_per_serving * s;
      acc.fiber += (log.fiber_g_per_serving || 0) * s;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
}

// Several VoiceOver messages in a row: queue them instead of cutting off.
function announce(message) {
  if (AccessibilityInfo.announceForAccessibilityWithOptions) {
    AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  } else {
    AccessibilityInfo.announceForAccessibility(message);
  }
}

function addDays(date, delta) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

function dateLabel(date) {
  const today = new Date();
  if (localDateString(date) === localDateString(today)) return 'Today';
  if (localDateString(date) === localDateString(addDays(today, -1))) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ProfileScreen({ navigation }) {
  const { profile, setProfile } = useProfile();
  // Read by focus callbacks without making them change on every profile edit.
  const profileRef = useRef(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  // Settings > Hide streaks and rewards: logging is unchanged, rewards hidden.
  const hideRewards = !!profile?.hide_rewards;
  const hideRewardsRef = useRef(hideRewards);
  useEffect(() => {
    hideRewardsRef.current = hideRewards;
  }, [hideRewards]);
  const { userId } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [logs, setLogs] = useState([]);
  const [logsError, setLogsError] = useState('');
  // Meals that appeared since the last load of the same day: the ones just
  // logged. Worked out in the fetch handler, never during render.
  const [freshLogIds, setFreshLogIds] = useState(EMPTY_SET);
  const lastLogsRef = useRef(null);
  // Only the newest meals request may update the screen: an older one that
  // resolves late would bring back deleted rows (and fake a crossing).
  const logsRequestRef = useRef(0);
  // What the shown targets are, and whether they're final, read when meals
  // arrive (set below, once the targets are known).
  const rewardTargetsRef = useRef(null);
  // The day's totals at the last load: rewards compare against these.
  const lastTotalsRef = useRef(null);

  const [waterMl, setWaterMl] = useState(0);
  const [waterLoading, setWaterLoading] = useState(true);
  const [waterBusy, setWaterBusy] = useState(false);
  const [waterAddedKey, setWaterAddedKey] = useState(0);
  // The total the server has confirmed. Rewards are judged on this, never
  // on the optimistic total, so an add that fails can't celebrate.
  const [waterConfirmedMl, setWaterConfirmedMl] = useState(0);
  // Adds in flight, and the highest total the server has confirmed among
  // them (increments only grow the total, so the highest is the latest).
  const waterPendingRef = useRef(0);
  const waterConfirmedRef = useRef(0);
  const [waterSheetOpen, setWaterSheetOpen] = useState(false);
  const [trainingSheetOpen, setTrainingSheetOpen] = useState(false);

  // Training types (built-in + this user's custom ones) rarely change —
  // fetched once and refreshed on focus so a type created on the full
  // Training screen shows up here without a manual reload. trainingWeekMap
  // holds the currently-displayed week's 7 days as { 'YYYY-MM-DD': {
  // typeId, intensity } } — absence of an entry (or a null typeId) means
  // "not set for this day," baseline profile targets apply unchanged.
  const [trainingTypes, setTrainingTypes] = useState([]);
  const [trainingWeekMap, setTrainingWeekMap] = useState({});
  const [typesFailed, setTypesFailed] = useState(false);
  const [weekFailed, setWeekFailed] = useState(false);
  const todayKey = localDateString(new Date());
  const trainingWeekStartDate = useMemo(() => trainingWeekStart(selectedDate), [selectedDate.getTime()]);
  const selectedDayKey = localDateString(selectedDate);
  const selectedDayEntry = trainingWeekMap[selectedDayKey] || { typeId: null, intensity: 'moderate' };
  const selectedTrainingType = useMemo(
    () => trainingTypes.find((t) => t.id === selectedDayEntry.typeId) || null,
    [trainingTypes, selectedDayEntry.typeId],
  );

  // Which day (or week) the data on screen actually belongs to. Responses
  // for a day the user has since left are dropped, and celebrations only
  // run once all three match the selected date.
  const [logsDate, setLogsDate] = useState(null);
  const [waterDate, setWaterDate] = useState(null);
  const [trainingLoadedWeek, setTrainingLoadedWeek] = useState(null);
  const selectedWeekKey = localDateString(trainingWeekStartDate);
  const selectedDayRef = useRef(selectedDayKey);
  const selectedWeekRef = useRef(selectedWeekKey);
  useLayoutEffect(() => {
    selectedDayRef.current = selectedDayKey;
    selectedWeekRef.current = selectedWeekKey;
  }, [selectedDayKey, selectedWeekKey]);

  const [streak, setStreak] = useState(0);
  const [weekDays, setWeekDays] = useState(0);
  const [kitchenTotal, setKitchenTotal] = useState(0);
  // Until the first count arrives, Jar must not greet an existing user as new.
  const [kitchenKnown, setKitchenKnown] = useState(false);
  // Welcome back: shown after 2+ days away, until today's first log or a close.
  const [awayDays, setAwayDays] = useState(0);
  // Sunday recap: in the app only, on Sundays, if on and rewards aren't hidden.
  const [recapPreview, setRecapPreview] = useState(false);
  const [welcomePreview, setWelcomePreview] = useState(false); // dev screenshots only
  const [previewMeals, setPreviewMeals] = useState(null); // dev screenshots only
  const [previewJar, setPreviewJar] = useState(null); // dev screenshots only: Jar's count
  const [previewJarLoading, setPreviewJarLoading] = useState(false); // dev screenshots only
  const [previewPlain, setPreviewPlain] = useState(null); // dev tests only: Hide rewards on Jar, no write
  const refreshRef = useRef(null); // dev tests only: pull-to-refresh without a gesture
  const [welcomeClosedDay, setWelcomeClosedDay] = useState(null);
  useEffect(() => {
    AsyncStorage.getItem('shelf.welcomeClosed')
      .then((day) => setWelcomeClosedDay(day))
      .catch(() => {});
  }, []);
  const closeWelcome = () => {
    const today = localDateString(new Date());
    setWelcomeClosedDay(today);
    AsyncStorage.setItem('shelf.welcomeClosed', today).catch(() => {});
  };
  // "That's my day": optional; never counted toward jars, days or the streak.
  const [dayLogged, setDayLogged] = useState(false);
  const [dayLoggedOpen, setDayLoggedOpen] = useState(false);
  const [markingDay, setMarkingDay] = useState(false);
  const dayLoggedDayRef = useRef(null);
  const fetchDayLogged = useCallback(async () => {
    const today = localDateString(new Date());
    if (dayLoggedDayRef.current === today) return; // already logged today: nothing to ask
    const { logged, error } = await isDayLogged();
    if (error) return;
    setDayLogged(logged);
    if (logged) dayLoggedDayRef.current = today;
  }, []);
  const [refreshing, setRefreshing] = useState(false);

  // Keys the cards below: bumping it replays their staggered entrance and
  // the ring/bar fill. Bumped on the first focus of each day and on
  // pull-to-refresh, not on every tab switch (that would be spectacle on a
  // plain navigation).
  const [focusKey, setFocusKey] = useState(0);

  // Restrained target-hit celebration: a haptic + a warm glow pulse on the
  // ring itself (MacroRing's own `pulseKey` prop), once per (metric, day).
  // Each ref holds the date string it was last celebrated for for that
  // metric, so "already celebrated today" survives re-renders/refocuses
  // without needing to persist anything, and a new day (a different date
  // string) naturally allows it to fire again.
  const caloriesCelebratedForRef = useRef({ calories: null });
  const waterCelebratedForRef = useRef(null);
  // The calorie ring's pulse is gone with the ring; the setter stays so the
  // goal-crossing logic is unchanged until the UI audit removes it.
  const [, setCaloriesPulseKey] = useState(0);
  const [waterPulseKey, setWaterPulseKey] = useState(0);
  // Protein and fiber are goals to reach, so meeting them is celebrated;
  // carbs and fat are limits, so reaching those isn't.
  const goalCelebratedForRef = useRef({ protein: null, fiber: null });
  const [goalKeys, setGoalKeys] = useState({ protein: 0, fiber: 0 });

  const hasTargets = profile?.target_calories != null;
  // Pure and cheap, but keyed on the profile so it isn't redone each render.
  const looksHigh = useMemo(() => targetsLookHigh(profile), [profile]);
  const isToday = localDateString(selectedDate) === localDateString(new Date());
  const unitSystem = profile?.unit_system ?? 'metric';
  const waterQuickAdds = useMemo(() => quickAddAmounts(unitSystem), [unitSystem]);
  const waterTargetMl = profile?.target_water_ml ?? 2000;

  // Rewards answer the user's own logging, and are worked out here, as the
  // meals arrive, so the reward and the new numbers land in the same render:
  // a total that went UP past its target since the last load of the same
  // day. The first load of a day (cold start, coming back from another day)
  // only records where things stand, so opening the app or lowering a target
  // never celebrates. One haptic at most, none when the meal was just logged
  // (the logging screen already gave one).
  const fetchLogs = useCallback(async () => {
    const request = ++logsRequestRef.current;
    setLogsError('');
    setFreshLogIds(EMPTY_SET);
    const day = localDateString(selectedDate);
    const { data, error } = await getMealLogsForDate(selectedDate);
    if (request !== logsRequestRef.current || day !== selectedDayRef.current) return;
    if (error) {
      setLogsError("Couldn't load meals for this day. Check your connection and try again.");
      return;
    }
    const rows = data || [];
    const previous = lastLogsRef.current;
    const sameDay = previous?.day === day;
    const fresh = sameDay ? rows.filter((r) => !previous.ids.has(r.id)).map((r) => r.id) : [];
    lastLogsRef.current = { day, ids: new Set(rows.map((r) => r.id)) };

    const now = sumTotals(rows);
    const before = lastTotalsRef.current;
    lastTotalsRef.current = { day, ...now };
    const targets = rewardTargetsRef.current;
    const isTodayNow = day === localDateString(new Date());
    const crossed = (key, target, celebrated) =>
      sameDay &&
      before?.day === day &&
      isTodayNow &&
      now[key] > before[key] &&
      !goalMet(before[key], target) &&
      goalMet(now[key], target) &&
      celebrated[key] !== day;
    const calories = !!targets?.ready && crossed('calories', targets.calories, caloriesCelebratedForRef.current);
    const protein = !!targets && crossed('protein', targets.proteinG, goalCelebratedForRef.current);
    const fiber = !!targets && crossed('fiber', targets.fiberG, goalCelebratedForRef.current);

    setFreshLogIds(fresh.length ? new Set(fresh) : EMPTY_SET);
    setLogs(rows);
    setLogsDate(day);
    if (calories) {
      caloriesCelebratedForRef.current.calories = day;
      setCaloriesPulseKey((k) => k + 1);
    }
    if (protein) goalCelebratedForRef.current.protein = day;
    if (fiber) goalCelebratedForRef.current.fiber = day;
    if (protein || fiber) {
      setGoalKeys((keys) => ({ protein: keys.protein + (protein ? 1 : 0), fiber: keys.fiber + (fiber ? 1 : 0) }));
    }
    if ((calories || protein || fiber) && fresh.length === 0) {
      const buzz = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // A macro check lands when its bar finishes filling; the ring's burst
      // plays at once.
      if (calories) buzz();
      else setTimeout(buzz, DURATION.hero);
    }
    const said = [];
    if (fresh.length) said.push(fresh.length === 1 ? 'Meal added' : 'Meals added');
    const reached = [calories && 'Calorie target', protein && 'protein goal', fiber && 'fiber goal'].filter(Boolean);
    if (reached.length) said.push(`${reached.join(' and ')} reached`);
    if (said.length) announce(said.join('. '));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate.getTime()]);

  const fetchWater = useCallback(async () => {
    setWaterLoading(true);
    const day = localDateString(selectedDate);
    const { amountMl, error } = await getWaterForDate(selectedDate);
    if (day !== selectedDayRef.current) return;
    setWaterMl(amountMl);
    if (!error) setWaterConfirmedMl(amountMl);
    waterConfirmedRef.current = 0;
    setWaterDate(error ? null : day);
    setWaterLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate.getTime()]);

  const fetchTrainingTypes = useCallback(async ({ fresh = false } = {}) => {
    const { data, error } = await getTrainingTypes({ fresh });
    setTypesFailed(!!error);
    // Keep the types already on screen if a refresh fails.
    if (!error) setTrainingTypes(data);
  }, []);

  const fetchTrainingWeek = useCallback(async () => {
    const week = localDateString(trainingWeekStartDate);
    const { data, error } = await getTrainingDaysForWeek(trainingWeekStartDate);
    if (week !== selectedWeekRef.current) return;
    setWeekFailed(!!error);
    if (!error) setTrainingWeekMap(data);
    // Editing stays off until this week is really known, so a tap can't
    // overwrite a saved day that simply hasn't loaded.
    setTrainingLoadedWeek(error ? null : week);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainingWeekStartDate.getTime()]);

  // The streak reflects real-world "today", not whichever day is currently
  // selected in the date-nav — refetched on focus only, not on date change.
  // Milestones only when the run grew because a meal was logged: the
  // meal-log counter moved since the last count, and there was a last count
  // (not on first load, a refresh with no new log, or a day change).
  // A queue: each note waits its turn, and waits while Welcome back is on
  // screen, so a note never covers that card (see showMilestone below).
  const [milestones, setMilestones] = useState([]);
  const milestone = milestones[0] ?? null;
  const queueMilestone = useCallback(
    (value) => setMilestones((q) => (q.some((m) => m.value === value) ? q : [...q, { value, key: Date.now() }])),
    [setMilestones],
  );
  // Only ever grows, so closing the note doesn't replay the pill's burst.
  const [burstKey, setBurstKey] = useState(0);
  // Stable, so the note's close timer isn't restarted by every Profile render.
  // By key, so a timer and a tap landing together can't drop the next note.
  const closeMilestone = useCallback((key) => setMilestones((q) => q.filter((m) => m.key !== key)), [setMilestones]);
  const toastRef = useRef(null);
  const streakSeenRef = useRef(null);
  const streakRequestRef = useRef(0);
  const logsVersionRef = useRef(null);
  // The very first log puts a jar on the Shelf tab: say so once, ever, so
  // the reward isn't left for someone to stumble on.
  const showFirstJar = useCallback(async () => {
    if (!userId) return;
    const key = `shelf.firstJar.${userId}`;
    if (await AsyncStorage.getItem(key).catch(() => null)) return;
    AsyncStorage.setItem(key, '1').catch(() => {});
    toastRef.current?.show({
      text: 'Your first jar is on the shelf',
      actionLabel: 'See it',
      onAction: () => navigation.navigate('Shelf'),
    });
  }, [userId, navigation]);
  const celebrate = useCallback(
    async (previous, current) => {
      if (!userId) return;
      const storageKey = `shelf.milestones.${userId}`;
      let celebrated = {};
      try {
        celebrated = JSON.parse((await AsyncStorage.getItem(storageKey)) || '{}');
      } catch {
        celebrated = {};
      }
      const today = dayKey(new Date());
      const reached = reachedMilestone(previous, current, today, celebrated);
      if (!reached) return;
      // Shown even if saving the record fails; at worst it shows again.
      AsyncStorage.setItem(storageKey, JSON.stringify({ ...celebrated, [reached]: today })).catch(() => {});
      // No haptic: the logging screen already gave one for this log.
      queueMilestone(reached); // burst and announcement when it actually shows
    },
    [userId, queueMilestone],
  );

  // Cached in lib/streak until a meal log changes, so this is free on most
  // tab switches. A failed count keeps the number already on screen.
  const fetchStreak = useCallback(
    async ({ fresh = false } = {}) => {
      const request = ++streakRequestRef.current;
      const logsVersion = version('mealLogs');
      const [{ streak: value, weekDays: week, error }, { counts, error: daysError }] = await Promise.all([
        getLoggingStreak({ fresh }),
        getKitchenDayCounts({ fresh }),
      ]);
      // A late answer from an older count (e.g. before an Undo) is dropped.
      if (error || request !== streakRequestRef.current) return;
      setStreak(value);
      setWeekDays(week);
      if (daysError) return;
      // Milestones and unlocks: total kitchen days, only after a real log.
      const total = kitchenDayTotal(counts);
      setKitchenTotal(total);
      setKitchenKnown(true);
      setAwayDays(daysAway(counts, localDateString(new Date())));
      const previous = streakSeenRef.current;
      const afterLog = previous != null && logsVersionRef.current != null && logsVersion !== logsVersionRef.current;
      streakSeenRef.current = total;
      logsVersionRef.current = logsVersion;
      if (afterLog && !hideRewardsRef.current) celebrate(previous, total);
      if (afterLog && previous === 0 && total > 0 && !hideRewardsRef.current) showFirstJar();
    },
    [celebrate, showFirstJar],
  );

  // Refetches both on tab focus (e.g. after logging a meal from Recipes)
  // and whenever selectedDate changes, since react-navigation calls the
  // effect immediately on identity change while already focused, not just
  // on true focus transitions. The effect callback itself stays sync (fires
  // the async fetch without returning its promise) since useFocusEffect
  // expects undefined or a cleanup function back, not a Promise.
  const scrollRef = useRef(null);
  const previewingRef = useRef(false);
  // Dev builds only: screenshot previews of the habit features. They set
  // what's on screen and write nothing.
  useEffect(() => {
    if (!devHandle) return undefined;
    devHandle.preview.milestone = (value) => queueMilestone(value);
    devHandle.preview.welcome = (days) => {
      setAwayDays(days);
      setWelcomePreview(true);
    };
    devHandle.preview.jarCount = (n) => setPreviewJar(n);
    devHandle.preview.jarLoading = (on) => setPreviewJarLoading(!!on);
    devHandle.preview.jarPlain = (on) => setPreviewPlain(on == null ? null : !!on);
    devHandle.preview.day = (delta) => setSelectedDate((d) => addDays(d, delta));
    devHandle.preview.refresh = () => refreshRef.current?.();
    devHandle.preview.welcomeClose = () => {
      setWelcomePreview(false);
      setAwayDays(0);
    };
    devHandle.preview.recapCard = () => setRecapPreview(true);
    devHandle.preview.todayMeals = (n) => setPreviewMeals(n);
    devHandle.preview.dayLogged = () => setDayLoggedOpen(true);
    devHandle.preview.dayLoggedClose = () => setDayLoggedOpen(false);
    devHandle.preview.scrollProfile = (y, animated = false) => scrollRef.current?.scrollTo({ y, animated });
    devHandle.preview.streak = (run, week) => {
      setStreak(run);
      setWeekDays(week);
    };
    devHandle.preview.primer = () => {
      previewingRef.current = true;
      setPrimerOpen(true);
    };
    devHandle.preview.logAgain = () => {
      previewingRef.current = true;
      setAgainFoods([
        { id: 'p1', recipe_title: 'Greek yogurt', servings_logged: 1, calories_per_serving: 146 },
        { id: 'p2', recipe_title: 'Oat milk flat white', servings_logged: 1, calories_per_serving: 120 },
        { id: 'p3', recipe_title: 'Banana', servings_logged: 1, calories_per_serving: 105 },
      ]);
    };
    devHandle.preview.yesterday = () => {
      previewingRef.current = true;
      setYesterdayLogs([
        {
          id: 'p1',
          recipe_title: 'Oats, honey and banana',
          servings_logged: 1,
          calories_per_serving: 420,
          protein_g_per_serving: 12,
          carbs_g_per_serving: 78,
          fat_g_per_serving: 8,
        },
        {
          id: 'p2',
          recipe_title: 'Chicken rice bowl',
          servings_logged: 1,
          calories_per_serving: 640,
          protein_g_per_serving: 42,
          carbs_g_per_serving: 70,
          fat_g_per_serving: 18,
        },
        {
          id: 'p3',
          recipe_title: 'Greek yogurt',
          servings_logged: 1,
          calories_per_serving: 150,
          protein_g_per_serving: 15,
          carbs_g_per_serving: 9,
          fat_g_per_serving: 5,
        },
      ]);
    };
    return () => {
      delete devHandle.preview.milestone;
      delete devHandle.preview.scrollProfile;
      delete devHandle.preview.welcome;
      delete devHandle.preview.welcomeClose;
      delete devHandle.preview.jarCount;
      delete devHandle.preview.jarLoading;
      delete devHandle.preview.jarPlain;
      delete devHandle.preview.day;
      delete devHandle.preview.refresh;
      delete devHandle.preview.recapCard;
      delete devHandle.preview.dayLogged;
      delete devHandle.preview.todayMeals;
      delete devHandle.preview.dayLoggedClose;
      delete devHandle.preview.streak;
      delete devHandle.preview.yesterday;
      delete devHandle.preview.logAgain;
      delete devHandle.preview.primer;
    };
  }, []);

  // Same as yesterday: yesterday's meals, kept until a meal log changes or
  // the day does, so it costs a query only when something moved.
  const [yesterdayLogs, setYesterdayLogs] = useState([]);
  const [relogging, setRelogging] = useState(false);
  // Diet and training, offered after the first session (lib/setupLater).
  const [setupLater, setSetupLater] = useState(null);
  const fetchSetupLater = useCallback(async () => {
    if (userId) setSetupLater(await getSetupLater(userId));
  }, [userId, setSetupLater]);
  // Notification primer: asked once, after a meal is logged, and only while
  // iOS hasn't been asked yet. The Sunday note is kept in step on focus.
  const [primerOpen, setPrimerOpen] = useState(false);
  const [primerBusy, setPrimerBusy] = useState(false);
  const fetchPrimer = useCallback(async () => {
    if (!userId) return;
    syncSundayRecap(profileRef.current);
    const seen = await AsyncStorage.getItem(`shelf.notifPrimer.${userId}`).catch(() => '1');
    if (seen) return setPrimerOpen(false);
    const status = await getNotificationPermissionStatus().catch(() => 'denied');
    setPrimerOpen(status === 'undetermined');
  }, [userId, setPrimerOpen]);
  const closePrimer = () => {
    setPrimerOpen(false);
    if (userId && !previewingRef.current) AsyncStorage.setItem(`shelf.notifPrimer.${userId}`, '1').catch(() => {});
  };
  const acceptPrimer = async () => {
    if (primerBusy) return;
    if (previewingRef.current) return closePrimer(); // dev previews never ask or write
    setPrimerBusy(true);
    const status = await requestNotificationPermission().catch(() => 'denied');
    let saved = profile;
    if (status === 'granted' && profile && !profile.notifications_enabled) {
      const { error } = await supabase.from('profiles').update({ notifications_enabled: true }).eq('id', userId);
      if (error) {
        toastRef.current?.show({
          text: "Couldn't turn on the Sunday note. You can switch it on in Settings.",
          haptic: Haptics.NotificationFeedbackType.Warning,
        });
      } else {
        saved = { ...profile, notifications_enabled: true };
        setProfile(saved);
      }
    }
    if (saved?.notifications_enabled) await syncSundayRecap(saved);
    setPrimerBusy(false);
    closePrimer();
  };
  const [againFoods, setAgainFoods] = useState([]);
  const [againBusyId, setAgainBusyId] = useState(null);
  const fetchLogAgain = useCallback(async () => {
    const { data, error } = await getLogAgainFoods();
    if (!error) setAgainFoods(data); // On failure, keep what's shown.
  }, [setAgainFoods]);
  const fetchYesterday = useCallback(async () => {
    const { data, error } = await getYesterdayLogs();
    if (!error) setYesterdayLogs(data); // No offer rather than a wrong one.
  }, [setYesterdayLogs]);

  useFocusEffect(
    useCallback(() => {
      fetchLogs();
      fetchWater();
      fetchStreak();
      fetchYesterday();
      fetchLogAgain();
      fetchSetupLater();
      fetchPrimer();
      fetchDayLogged();
      fetchTrainingTypes();
      fetchTrainingWeek();
    }, [
      fetchLogs,
      fetchWater,
      fetchStreak,
      fetchYesterday,
      fetchLogAgain,
      fetchSetupLater,
      fetchPrimer,
      fetchDayLogged,
      fetchTrainingTypes,
      fetchTrainingWeek,
    ]),
  );

  // Separate and stable: changing day must not replay the entrance, or the
  // ring would remount under the finger mid-swipe.
  const entranceDayRef = useRef(null);
  useFocusEffect(
    useCallback(() => {
      const today = localDateString(new Date());
      if (entranceDayRef.current === today) return;
      entranceDayRef.current = today;
      setFocusKey((k) => k + 1);
    }, []),
  );

  // A ref, not state, so two taps in one frame can't both get through; and
  // busy until today's list has reloaded, so the row can't offer the same
  // meals again in between.
  const reloggingRef = useRef(false);
  const relogYesterday = async (meals) => {
    if (reloggingRef.current || !meals.length) return;
    if (previewingRef.current) return; // dev previews never write
    reloggingRef.current = true;
    setRelogging(true);
    const { data, error } = await relogMeals(userId, meals);
    if (!error) await fetchLogs();
    reloggingRef.current = false;
    setRelogging(false);
    if (error) {
      toastRef.current?.show({
        text: "Couldn't log yesterday's meals. Check your connection and try again.",
        haptic: Haptics.NotificationFeedbackType.Warning,
      });
      return;
    }
    const ids = (data || []).map((r) => r.id);
    fetchStreak();
    toastRef.current?.show({
      text: `Logged ${ids.length} meal${ids.length === 1 ? '' : 's'} from yesterday`,
      actionLabel: 'Undo',
      onAction: async () => {
        const { error: undoError } = await deleteMealLogs(ids);
        if (undoError) {
          toastRef.current?.show({
            text: "Couldn't undo. You can remove them from today's meals.",
            haptic: Haptics.NotificationFeedbackType.Warning,
          });
        }
        fetchLogs();
        fetchStreak();
      },
    });
  };

  // Log again: one tap copies the last log of that food to today, same
  // amount. A ref guards against a double tap landing twice.
  const againRef = useRef(false);
  const logAgain = async (food) => {
    if (againRef.current || previewingRef.current) return; // dev previews never write
    againRef.current = true;
    setAgainBusyId(food.id);
    const { data, error } = await relogMeals(userId, [food]);
    if (!error) await fetchLogs();
    againRef.current = false;
    setAgainBusyId(null);
    if (error) {
      toastRef.current?.show({
        text: `Couldn't log ${food.recipe_title}. Check your connection and try again.`,
        haptic: Haptics.NotificationFeedbackType.Warning,
      });
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const ids = (data || []).map((r) => r.id);
    fetchStreak();
    toastRef.current?.show({
      text: `Logged ${food.recipe_title}`,
      actionLabel: 'Undo',
      onAction: async () => {
        const { error: undoError } = await deleteMealLogs(ids);
        if (undoError) {
          toastRef.current?.show({
            text: "Couldn't undo. You can remove it from today's meals.",
            haptic: Haptics.NotificationFeedbackType.Warning,
          });
        }
        fetchLogs();
        fetchStreak();
      },
    });
  };
  const adjustAgain = (food) => {
    const detail = foodFromRecentLog(food);
    if (!detail) return null;
    return () =>
      navigation.navigate('FoodDetail', {
        food: detail,
        defaultQuantity: food.quantity,
        defaultUnit: food.quantity_unit,
      });
  };

  const markToday = async () => {
    if (markingDay) return;
    setMarkingDay(true);
    const { error } = await markDayLogged();
    setMarkingDay(false);
    if (error) {
      toastRef.current?.show({
        text: "Couldn't close the day. Your meals are saved; try again later.",
        haptic: Haptics.NotificationFeedbackType.Warning,
      });
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    dayLoggedDayRef.current = localDateString(new Date());
    setDayLogged(true);
    setDayLoggedOpen(true);
  };

  // An edit or delete on Profile can change today's streak too.
  const handleMealsChanged = () => {
    fetchLogs();
    fetchStreak();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    // The reward for pulling: replay the staggered card entrance and the
    // ring/bar count-up. Done first, so a goal the new data meets can
    // celebrate on the cards that stay mounted.
    setFocusKey((k) => k + 1);
    await Promise.all([
      fetchLogs(),
      fetchWater(),
      fetchStreak({ fresh: true }),
      fetchTrainingTypes({ fresh: true }),
      fetchTrainingWeek(),
    ]);
    setRefreshing(false);
  };

  // Dev builds only: lets the test harness run a real pull-to-refresh.
  useEffect(() => {
    if (!devHandle) return;
    refreshRef.current = handleRefresh;
  });

  const handleChangeTrainingWeek = (direction) => setSelectedDate((d) => addDays(d, direction * 7));
  const handleSelectTrainingDate = (date) => setSelectedDate(date);

  // The sheet resolves "tap the active type again" to null, so this just
  // persists what it hands over. nextIntensity decides what the day's dial
  // becomes when its type changes.
  const handleChangeTrainingType = async (type) => {
    const previous = trainingWeekMap[selectedDayKey];
    if (type == null) {
      setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: { typeId: null, intensity: 'moderate' } }));
      const { error } = await clearTrainingDayForDate(selectedDate);
      if (error) {
        setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: previous }));
        Alert.alert("Couldn't save that", describeTrainingDayError(error));
      }
      return;
    }
    const previousType = trainingTypes.find((t) => t.id === previous?.typeId);
    const next = { typeId: type.id, intensity: nextIntensity(previousType, previous, type) };
    setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: next }));
    const { error } = await setTrainingDayForDate(userId, next, selectedDate);
    if (error) {
      setTrainingWeekMap((prev) => ({
        ...prev,
        [selectedDayKey]: previous || { typeId: null, intensity: 'moderate' },
      }));
      Alert.alert("Couldn't save that", describeTrainingDayError(error));
    }
  };

  const handleChangeTrainingIntensity = async (intensity) => {
    const previous = trainingWeekMap[selectedDayKey];
    if (!previous?.typeId) return;
    setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: { ...previous, intensity } }));
    const { error } = await setTrainingDayForDate(userId, { typeId: previous.typeId, intensity }, selectedDate);
    if (error) {
      setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: previous }));
      Alert.alert("Couldn't save that", describeTrainingDayError(error));
    }
  };

  // Optimistic: the total moves on tap, so quick repeated taps all count and
  // the button never blinks. The server's total replaces the guess once every
  // add in flight has answered; a failed add is taken back out.
  const applyWaterAdd = async (ml) => {
    const day = selectedDayKey;
    setWaterMl((current) => current + ml);
    setWaterAddedKey((k) => k + 1);
    waterPendingRef.current += 1;
    const { amountMl, error } = await addWater(ml, selectedDate);
    waterPendingRef.current -= 1;
    const settled = waterPendingRef.current === 0;
    if (!error) waterConfirmedRef.current = Math.max(waterConfirmedRef.current, amountMl);
    const confirmed = waterConfirmedRef.current;
    // Whatever happened, a finished batch starts the next one from zero.
    if (settled) waterConfirmedRef.current = 0;
    if (day !== selectedDayRef.current) return;
    if (error) {
      setWaterMl((current) => Math.max(0, current - ml));
      Alert.alert("Couldn't log that", 'Check your connection and try again.');
    }
    if (settled && confirmed > 0) {
      setWaterMl(confirmed);
      setWaterConfirmedMl(confirmed);
      setWaterDate(day);
    }
  };

  // Adding from the sheet closes it, so the new total is visible.
  const addWaterFromSheet = (ml) => {
    setWaterSheetOpen(false);
    applyWaterAdd(ml);
  };

  const confirmResetWater = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert("Reset today's water?", "This clears today's water total back to 0.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          setWaterBusy(true);
          const day = selectedDayKey;
          const { error } = await resetWaterForDate(selectedDate);
          setWaterBusy(false);
          if (error) {
            if (__DEV__) console.error('[water]', error);
            Alert.alert("Couldn't reset that", 'Check your connection and try again.');
            return;
          }
          if (day !== selectedDayRef.current) return;
          waterConfirmedRef.current = 0;
          setWaterMl(0);
          setWaterConfirmedMl(0);
        },
      },
    ]);
  };

  const baseTargets = useMemo(
    () => ({
      calories: profile?.target_calories,
      proteinG: profile?.target_protein_g,
      carbsG: profile?.target_carbs_g,
      fatG: profile?.target_fat_g,
      fiberG: profile?.target_fiber_g,
    }),
    [
      profile?.target_calories,
      profile?.target_protein_g,
      profile?.target_carbs_g,
      profile?.target_fat_g,
      profile?.target_fiber_g,
    ],
  );

  const adjustedTargets = useMemo(
    () => applyTrainingDayAdjustment(baseTargets, selectedTrainingType, selectedDayEntry.intensity),
    [baseTargets, selectedTrainingType, selectedDayEntry.intensity],
  );

  const totals = useMemo(() => sumTotals(logs), [logs]);

  // Read by fetchLogs when meals arrive. Calories are final once the week's
  // training (and its type) has loaded; protein and fiber don't depend on it.
  useLayoutEffect(() => {
    rewardTargetsRef.current = hasTargets
      ? {
          ...adjustedTargets,
          ready: trainingLoadedWeek === selectedWeekKey && !(selectedDayEntry.typeId && !selectedTrainingType),
        }
      : null;
  }, [hasTargets, adjustedTargets, trainingLoadedWeek, selectedWeekKey, selectedDayEntry.typeId, selectedTrainingType]);

  // Water follows the same rule, on the server-confirmed total, compared the
  // way it's shown (so "2.0 / 2.0 L" always counts as met).
  const lastWaterRef = useRef(null);
  useEffect(() => {
    if (!isToday) return;
    const dateStr = selectedDayKey;
    if (waterDate !== dateStr) return;
    const prev = lastWaterRef.current;
    lastWaterRef.current = { day: dateStr, ml: waterConfirmedMl };
    if (!prev || prev.day !== dateStr) return;
    const crossed =
      waterConfirmedMl > prev.ml &&
      !waterGoalMet(prev.ml, waterTargetMl, unitSystem) &&
      waterGoalMet(waterConfirmedMl, waterTargetMl, unitSystem);
    if (crossed && waterCelebratedForRef.current !== dateStr) {
      waterCelebratedForRef.current = dateStr;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setWaterPulseKey((k) => k + 1);
      announce('Water goal reached');
    }
  }, [waterConfirmedMl, isToday, waterTargetMl, unitSystem, selectedDayKey, waterDate]);

  const goPrevDay = () => setSelectedDate((d) => addDays(d, -1));
  const goNextDay = () => {
    if (isToday) return;
    setSelectedDate((d) => addDays(d, 1));
  };

  // Let the sheet finish closing before pushing a screen over it.
  const leaveTrainingSheet = (screen) => {
    setTrainingSheetOpen(false);
    setTimeout(() => navigation.navigate(screen), DURATION.base);
  };

  let trainingLabel = isToday ? "Set today's training" : 'Set training';
  let trainingDetail;
  if (selectedTrainingType) {
    const percent = trainingCarbPercent(selectedTrainingType, selectedDayEntry.intensity);
    trainingLabel = `${selectedTrainingType.name} day`;
    trainingDetail = `carbs ${formatCarbPercent(percent)}`;
  } else if (selectedDayEntry.typeId || trainingLoadedWeek !== selectedWeekKey) {
    trainingLabel = 'Training';
  }

  const macros = [
    {
      label: 'Protein',
      consumed: totals.protein,
      target: adjustedTargets.proteinG,
      color: colors.protein,
      goal: true,
      goalKey: goalKeys.protein,
    },
    { label: 'Carbs', consumed: totals.carbs, target: adjustedTargets.carbsG, color: colors.carbs },
    { label: 'Fat', consumed: totals.fat, target: adjustedTargets.fatG, color: colors.fat },
    {
      label: 'Fiber',
      consumed: totals.fiber,
      target: adjustedTargets.fiberG,
      color: colors.fiber,
      goal: true,
      goalKey: goalKeys.fiber,
    },
  ];

  // Offered on today when yesterday had meals that today doesn't have yet.
  const todayTitles = new Set(
    (logsDate === selectedDayKey ? logs : NO_LOGS).map((l) => String(l.recipe_title).toLowerCase()),
  );
  // Only yesterday's meals that today doesn't have yet, so Log all never
  // logs something twice and the row's count is true.
  const missingFromToday = yesterdayLogs.filter((l) => !todayTitles.has(String(l.recipe_title).toLowerCase()));
  const todayMeals = previewMeals ?? (isToday && logsDate === selectedDayKey ? logs.length : 0);
  const welcomeVisible =
    isToday && awayDays >= 2 && (todayMeals === 0 || welcomePreview) && welcomeClosedDay !== selectedDayKey;
  const welcomeCard = (
    <WelcomeBack
      restCovered={!hideRewards && streak > 0}
      onFindMeal={() => navigation.navigate('Recipes')}
      onClose={closeWelcome}
    />
  );
  // The front of the milestone queue, held back while Welcome back shows.
  const showMilestone = !!milestone && !hideRewards && !welcomeVisible;
  const shownMilestoneKey = showMilestone ? milestone.key : null;
  const celebratedKeys = useRef(new Set());
  useEffect(() => {
    // Once per note, even if Welcome back hides it and it shows again.
    if (shownMilestoneKey == null || celebratedKeys.current.has(shownMilestoneKey)) return;
    celebratedKeys.current.add(shownMilestoneKey);
    setBurstKey((k) => k + 1);
    announce(MILESTONE_NOTE[milestone.value]);
    // Once per note, when it appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownMilestoneKey]);
  const showSameAsYesterday = isToday && logsDate === selectedDayKey && missingFromToday.length > 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top', 'left', 'right']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: tabContentPadding(insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.ink}
            colors={[colors.ink]}
          />
        }
      >
        <TopBar
          dayLabel={dateLabel(selectedDate)}
          isToday={isToday}
          streak={hideRewards ? 0 : streak}
          weekDays={hideRewards ? 0 : weekDays}
          celebrateKey={burstKey}
          onPreviousDay={goPrevDay}
          onNextDay={goNextDay}
          onOpenSettings={() => navigation.navigate('Settings')}
        />
        {/* Without targets there's no Jar, so Welcome back sits at the top. */}
        {welcomeVisible && !hasTargets && welcomeCard}

        {isToday && !hideRewards && profile?.recap_enabled !== false && (isSunday(new Date()) || recapPreview) && (
          <SpringPressable
            onPress={() => navigation.navigate('Recap')}
            style={[styles.recapCard, { backgroundColor: colors.card, boxShadow: colors.shadow }]}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Your week in the kitchen. Open the Sunday recap."
          >
            <Icon name="calendar" size={TYPE.body} color={colors.ink} />
            <Text style={{ flex: 1, fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink }}>
              Your week in the kitchen
            </Text>
            <Text style={{ fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.accentText }}>See it</Text>
          </SpringPressable>
        )}

        {/* Overlaid under the top bar: the page below never moves. */}
        {showMilestone && (
          <View style={styles.milestoneOverlay} pointerEvents="box-none">
            <MilestoneNote
              key={milestone.key}
              milestone={milestone.value}
              onDone={() => closeMilestone(milestone.key)}
            />
          </View>
        )}

        {!!setupLater && hasTargets && (
          <SetupLaterCard
            pending={setupLater}
            onOpen={(item) =>
              navigation.navigate('EditTargets', { screen: item === 'diet' ? 'Diet' : 'TrainingSetup' })
            }
            onDismiss={() => {
              setSetupLater(null);
              if (userId) dismissSetupLater(userId);
            }}
          />
        )}

        <PreferencesPrompt
          visible={!!profile && !profile.goal && hasTargets}
          onOpen={() => navigation.navigate('EditTargets')}
        />

        {!hasTargets && !!profile && (
          <Animated.View style={styles.hero} entering={enter(0)}>
            <TargetsEmpty onSetTargets={() => navigation.navigate('EditTargets')} />
          </Animated.View>
        )}

        {hasTargets && (
          <>
            <Animated.View key={`hero-${focusKey}`} entering={enter(0)} style={styles.hero}>
              <JarHero
                count={previewJar ?? (logsDate === selectedDayKey ? logs.length : 0)}
                isToday={isToday}
                dayKey={selectedDayKey}
                settled={logsDate === selectedDayKey && !previewJarLoading}
                kitchenDays={kitchenKnown ? kitchenTotal : 1}
                plain={previewPlain ?? hideRewards}
                quiet={refreshing}
                calories={totals.calories}
                calorieTarget={adjustedTargets.calories}
              />
            </Animated.View>

            {/* Below Jar, never above it: it can arrive after the data loads,
                and Jar must not move when it does. */}
            {welcomeVisible && welcomeCard}

            <Animated.View key={`training-${focusKey}`} entering={enter(1)} style={styles.training}>
              {trainingLoadedWeek !== null || weekFailed ? (
                <TrainingChip
                  label={trainingLabel}
                  detail={trainingDetail}
                  onPress={() => setTrainingSheetOpen(true)}
                />
              ) : (
                <Skeleton width={CHIP_SKELETON_WIDTH} height={HIT} radius={RADIUS.pill} style={styles.chipSkeleton} />
              )}
            </Animated.View>

            {looksHigh && (
              <Animated.View entering={enter(2)} style={styles.training}>
                <TargetsNotice
                  onCheckActivity={() =>
                    navigation.navigate('EditTargets', { screen: 'Activity', params: { returnTo: 'Review' } })
                  }
                />
              </Animated.View>
            )}

            <Animated.View key={`macros-${focusKey}`} entering={enter(2)} style={styles.section}>
              <MacroGrid macros={macros} pending={logsDate !== selectedDayKey} />
            </Animated.View>
          </>
        )}

        <Animated.View key={`water-${focusKey}`} entering={enter(3)} style={styles.section}>
          <WaterRow
            loading={waterLoading && waterDate !== selectedDayKey}
            amountMl={waterMl}
            targetMl={waterTargetMl}
            unitSystem={unitSystem}
            editable={isToday}
            busy={waterBusy}
            pulseKey={waterPulseKey}
            addedKey={waterAddedKey}
            quickAdd={waterQuickAdds[0]}
            onQuickAdd={applyWaterAdd}
            onOpenOptions={() => setWaterSheetOpen(true)}
          />
        </Animated.View>

        <Animated.View key={`meals-${focusKey}`} entering={enter(4)} style={styles.section}>
          <MealsSection
            heading={isToday ? "Today's meals" : `${dateLabel(selectedDate)}'s meals`}
            isToday={isToday}
            loading={logsDate !== selectedDayKey && !logsError}
            error={logsError}
            logs={logsDate === selectedDayKey ? logs : NO_LOGS}
            freshIds={freshLogIds}
            onLogMeal={() => navigation.navigate('LogMealMethod')}
            footer={
              isToday && !hideRewards && todayMeals > 0 ? (
                dayLogged ? (
                  <View
                    style={[styles.dayChip, { backgroundColor: colors.chip }]}
                    accessible
                    accessibilityLabel="Day logged"
                  >
                    <Icon name="check" size={TYPE.small} color={colors.ink} />
                    <Text style={{ fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink }}>
                      Day logged
                    </Text>
                  </View>
                ) : (
                  <SpringPressable
                    onPress={markToday}
                    disabled={markingDay}
                    style={[styles.dayChip, { backgroundColor: colors.chip }]}
                    accessible
                    accessibilityRole="button"
                    accessibilityLabel="That's my day: close today. Optional."
                    onAccessibilityTap={markToday}
                  >
                    <Text style={{ fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink }}>
                      {markingDay ? 'Closing…' : 'That’s my day'}
                    </Text>
                  </SpringPressable>
                )
              ) : null
            }
            offer={
              showSameAsYesterday ? (
                <SameAsYesterday
                  meals={missingFromToday.length}
                  calories={Math.round(sumTotals(missingFromToday).calories)}
                  busy={relogging}
                  onPress={() => relogYesterday(missingFromToday)}
                />
              ) : null
            }
            again={
              isToday ? (
                <LogAgainRow foods={againFoods} busyId={againBusyId} onLog={logAgain} onAdjust={adjustAgain} />
              ) : null
            }
            onChanged={handleMealsChanged}
          />
          {primerOpen && isToday && todayMeals > 0 && !hideRewards && profile?.recap_enabled !== false && (
            <NotificationPrimer busy={primerBusy} onYes={acceptPrimer} onNotNow={closePrimer} />
          )}
        </Animated.View>
      </ScrollView>
      <DayLoggedSheet
        visible={dayLoggedOpen}
        meals={todayMeals}
        next={nextUnlock(kitchenTotal)}
        onClose={() => setDayLoggedOpen(false)}
      />
      <Toast ref={toastRef} />

      <TrainingSheet
        visible={trainingSheetOpen}
        userId={userId}
        weekStart={trainingWeekStartDate}
        selectedDate={selectedDate}
        todayKey={todayKey}
        trainingMap={trainingWeekMap}
        types={trainingTypes}
        selectedTypeId={selectedDayEntry.typeId}
        selectedIntensity={selectedDayEntry.intensity}
        ready={trainingLoadedWeek === selectedWeekKey}
        loadFailed={weekFailed || typesFailed}
        onRetry={() => {
          fetchTrainingTypes();
          fetchTrainingWeek();
        }}
        onClose={() => setTrainingSheetOpen(false)}
        onSelectDate={handleSelectTrainingDate}
        onChangeWeek={handleChangeTrainingWeek}
        onChangeType={handleChangeTrainingType}
        onChangeIntensity={handleChangeTrainingIntensity}
        onEditWeek={() => leaveTrainingSheet('Training')}
        onBuildWithAI={() => leaveTrainingSheet('TrainingAIBuilder')}
        onTypeCreated={(type) => setTrainingTypes((prev) => [...prev, type])}
      />

      <WaterSheet
        visible={waterSheetOpen}
        busy={waterBusy}
        quickAdds={waterQuickAdds}
        unitLabel={displayUnitLabel(unitSystem)}
        canReset={waterMl > 0}
        onClose={() => setWaterSheetOpen(false)}
        onQuickAdd={addWaterFromSheet}
        onCustomAdd={(amount) => addWaterFromSheet(displayToMl(amount, unitSystem))}
        onReset={confirmResetWater}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: SPACE.l, paddingTop: SPACE.m },
  hero: { marginTop: SPACE.l },
  training: { marginTop: SPACE.m },
  section: { marginTop: SPACE.xl },
  chipSkeleton: { alignSelf: 'center', marginTop: SPACE.m },
  // Just under the top bar (content padding + its 44 pt row + a gap).
  recapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.m,
    minHeight: HIT + SPACE.s,
    marginTop: SPACE.m,
    paddingHorizontal: SPACE.m,
    borderRadius: RADIUS.card,
  },
  dayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: HIT,
    paddingHorizontal: SPACE.m,
    borderRadius: RADIUS.pill,
  },
  milestoneOverlay: {
    position: 'absolute',
    top: SPACE.m + HIT + SPACE.s,
    left: SPACE.l,
    right: SPACE.l,
    zIndex: 1,
  },
});
