import { devHandle } from '../../navigation/devLinking';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View, Text, TextInput, Platform } from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect } from '@react-navigation/native';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { FilterBlock } from '../../components/FilterBlock';
import { ChipRow, MultiChipRow } from '../../components/ChipRow';
import { RecipeCard } from '../../components/RecipeCard';
import { RecipeSkeletonList } from '../../components/RecipeCardSkeleton';
import { PrimaryButton } from '../../components/PrimaryButton';
import { SpringPressable } from '../../components/SpringPressable';
import { usePantry } from '../../context/PantryContext';
import { useProfile } from '../../context/ProfileContext';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { getAuthHeaders } from '../../lib/supabase';
import { DIETS, DIET_CONFLICTS, TIMES, SERVINGS, dietLabel } from '../../lib/diets';
import { API_BASE_URL, REQUEST_TIMEOUT_MS, TIMEOUT_MESSAGE, OVERLOADED_MESSAGE } from '../../lib/config';
import { getTrainingContextForDate } from '../../lib/trainingDay';

// onAssign, when provided, switches every RecipeCard into meal-planning
// picker mode (see RecipeCard.js) — the search/filter/results UI itself is
// otherwise unchanged. Used both as the plain Recipes tab (no onAssign) and
// reused directly inside AssignMealScreen's "Generate recipes" path.
export function RecipesScreen({ navigation, onAssign }) {
  const { pantry } = usePantry();
  const { profile } = useProfile();
  const hideRewards = !!profile?.hide_rewards;
  const { colors } = useTheme();
  const common = useCommonStyles();

  // The saved diet seeds the filter until the user changes it by hand;
  // derived, so there's no copy to sync in an effect.
  const [dietsChoice, setDiets] = useState(null);
  const savedDiets = Array.isArray(profile?.diet_tags) && profile.diet_tags.length > 0 ? profile.diet_tags : ['none'];
  const diets = dietsChoice ?? savedDiets;
  // Seeds the diet filter from the user's onboarding preferences exactly
  // once, the first time the profile is actually available — never
  // overwrites a filter the user has since changed by hand.

  const [time, setTime] = useState('any');
  const [servings, setServings] = useState('2');
  const [mood, setMood] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [recipes, setRecipes] = useState([]);
  const scrollRef = useRef(null);
  // Dev builds only: show sample results for a screenshot (no server call).
  useEffect(() => {
    if (!devHandle) return undefined;
    devHandle.preview.recipes = (list) => setRecipes(list);
    devHandle.preview.scrollRecipes = () => scrollRef.current?.scrollToEnd({ animated: false });
    devHandle.preview.recipesLoading = (on) => {
      setRecipes([]);
      setLoading(on);
      setLoadingMessage(on ? "Looking through what you've got…" : '');
    };
    return () => {
      delete devHandle.preview.recipesLoading;
      delete devHandle.preview.recipes;
      delete devHandle.preview.scrollRecipes;
    };
  }, []);
  const [recipeServings, setRecipeServings] = useState('2');
  const [openIndex, setOpenIndex] = useState(null);
  const [error, setError] = useState('');
  const loadingTimers = useRef([]);

  // Recipe search has no date concept of its own — it's always "right
  // now" — so this reads today's training context on every focus as
  // ambient context, rather than exposing a duplicate control here.
  // trainingContext.type stays null when nothing's set for today = no bias.
  const [trainingContext, setTrainingContext] = useState({ type: null, intensity: 'moderate' });
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getTrainingContextForDate(new Date()).then(({ type, intensity, error: trainingError }) => {
        if (!cancelled && !trainingError) setTrainingContext({ type, intensity });
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  useEffect(() => () => loadingTimers.current.forEach(clearTimeout), []);

  const toggleDiet = (v) => {
    if (v === 'none') {
      setDiets(['none']);
      setError('');
      return;
    }
    const withoutNone = diets.filter((d) => d !== 'none');
    if (withoutNone.includes(v)) {
      const next = withoutNone.filter((d) => d !== v);
      setDiets(next.length ? next : ['none']);
      setError('');
      return;
    }
    const conflicts = DIET_CONFLICTS[v] || [];
    const conflicting = withoutNone.filter((d) => conflicts.includes(d));
    if (conflicting.length) {
      setDiets([...withoutNone.filter((d) => !conflicting.includes(d)), v]);
      setError(`${dietLabel(v)} can't be combined with ${conflicting.map(dietLabel).join(' or ')} — swapped it in.`);
      return;
    }
    setDiets([...withoutNone, v]);
    setError('');
  };

  const findRecipes = async () => {
    if (pantry.length === 0) {
      setError('Add a few ingredients first — even a short list works.');
      return;
    }
    setError('');
    setRecipes([]);
    setLoading(true);
    // Generation realistically takes up to ~90s+ for a large pantry with 5
    // detailed recipes and full nutrition (measured, not guessed) — a static
    // "Looking…" that never changes reads as broken well before the real
    // timeout fires. Deliberately doesn't say "almost there" until genuinely
    // late, since the wait can run past a minute and a premature "almost
    // there" held for 40+ seconds reads as dishonest, not reassuring.
    setLoadingMessage("Looking through what you've got…");
    loadingTimers.current.push(
      setTimeout(
        () => setLoadingMessage('Still working — writing out full recipes and nutrition info can take a moment…'),
        10000,
      ),
      setTimeout(
        () =>
          setLoadingMessage(
            'Detailed recipes with full nutrition take a little longer, especially with a large pantry…',
          ),
        30000,
      ),
      setTimeout(() => setLoadingMessage("Almost there — this one's taking longer than usual…"), 70000),
    );
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/find-recipes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          pantry: pantry.map((p) => p.name),
          diets,
          time,
          mood,
          servings,
          allergies: Array.isArray(profile?.allergies) ? profile.allergies : [],
          trainingType: trainingContext.type?.slug || null,
          trainingLabel: trainingContext.type && !trainingContext.type.slug ? trainingContext.type.name : null,
          intensity: trainingContext.type ? trainingContext.intensity : null,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (data.timeout) {
        setError(TIMEOUT_MESSAGE);
      } else if (data.overloaded) {
        setError(OVERLOADED_MESSAGE);
      } else if (Array.isArray(data.recipes)) {
        setRecipes(data.recipes);
        setRecipeServings(servings);
        if (data.recipes.length === 0) {
          if (data.allergyMismatch) {
            setError(
              "Everything generated conflicted with an allergy you've listed. Try adding a few more pantry ingredients and search again.",
            );
          } else if (data.dietMismatch) {
            const activeDietLabels = diets
              .filter((d) => d !== 'none')
              .map(dietLabel)
              .join(', ');
            setError(
              `Your pantry doesn't have much that fits ${activeDietLabels}. Try adding more compatible ingredients or loosening your diet filter.`,
            );
          } else if (data.generationFailed) {
            // Distinct from a real filter mismatch — the backend couldn't
            // produce a usable response at all (most often a very large
            // pantry pushing the response past its token budget), which has
            // nothing to do with which filters are selected.
            setError(
              'Recipe generation hit a snag — this can happen with a large pantry list. Try again, or trim a few items and search once more.',
            );
          } else {
            setError('No recipes matched every filter you chose — try loosening one and search again.');
          }
        }
      } else {
        setError('Something went wrong generating recipes. Try again.');
      }
    } catch (e) {
      setError(
        e.name === 'AbortError' ? TIMEOUT_MESSAGE : 'Could not reach the server. Check your connection and try again.',
      );
    } finally {
      clearTimeout(timeoutId);
      loadingTimers.current.forEach(clearTimeout);
      loadingTimers.current = [];
      setLoading(false);
    }
  };

  // In picker mode (onAssign set), this returns just the scrollable content
  // — AssignMealScreen owns the SafeAreaView/KeyboardAvoidingView/header at
  // that point, so wrapping again here would nest both. The plain Recipes
  // tab usage (no onAssign) is completely unchanged below.
  const content = (
    <ScrollView ref={scrollRef} contentContainerStyle={common.tabScreenWrap} keyboardShouldPersistTaps="handled">
      {!onAssign && (
        <>
          <View style={common.header}>
            <Text style={common.eyebrow}>RECIPES</Text>
            <Text style={common.h1}>Find something to cook</Text>
            <Text style={common.tagline}>
              Set your filters, then find recipes ranked by how little extra shopping they need.
            </Text>
          </View>
          <SpringPressable
            onPress={() => navigation.navigate('WeekPlan')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: `${colors.success}18`,
              borderRadius: 18,
              borderCurve: 'continuous',
              padding: 14,
              marginBottom: 20,
            }}
            accessibilityRole="button"
            accessibilityLabel="Plan my week"
          >
            <Feather name="calendar" size={18} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: colors.ink }}>Plan my week</Text>
              <Text style={{ fontFamily: FONTS.bodyRegular, fontSize: 12, color: colors.inkMuted, marginTop: 1 }}>
                Assign recipes to days and build a shopping list
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.inkMuted} />
          </SpringPressable>
          {!hideRewards && (
            <SpringPressable
              onPress={() => navigation.navigate('Cookbook')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: SPACE.m,
                backgroundColor: colors.chip,
                borderRadius: RADIUS.card,
                padding: SPACE.m,
                marginBottom: SPACE.l,
              }}
              accessibilityRole="button"
              accessibilityLabel="Your cookbook"
            >
              <Feather name="book-open" size={TYPE.body} color={colors.ink} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink }}>
                  Your cookbook
                </Text>
                <Text style={{ fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted }}>
                  Every recipe you’ve cooked, stamped
                </Text>
              </View>
              <Feather name="chevron-right" size={TYPE.body} color={colors.inkMuted} />
            </SpringPressable>
          )}
        </>
      )}

      <View style={common.card}>
        <FilterBlock title="Diet">
          <MultiChipRow options={DIETS} values={diets} onToggle={toggleDiet} />
        </FilterBlock>
        <FilterBlock title="Servings" style={{ marginTop: 16 }}>
          <ChipRow options={SERVINGS} value={servings} onChange={setServings} />
        </FilterBlock>
        <FilterBlock title="Time" style={{ marginTop: 16 }}>
          <ChipRow options={TIMES} value={time} onChange={setTime} />
        </FilterBlock>
        <FilterBlock title="Mood (optional)" style={{ marginTop: 16 }}>
          <TextInput
            style={common.input}
            placeholder="e.g. cozy, spicy, Italian, quick weeknight"
            placeholderTextColor={colors.inkMuted}
            value={mood}
            onChangeText={setMood}
            accessibilityLabel="Mood or style"
          />
        </FilterBlock>
      </View>

      <PrimaryButton label={loading ? 'Looking…' : 'Find Recipes'} onPress={findRecipes} disabled={loading} />

      {loading && (
        <>
          <Text
            style={[common.tagline, { textAlign: 'center', marginTop: SPACE.m }]}
            accessibilityLiveRegion="polite"
            accessibilityRole="text"
          >
            {loadingMessage}
          </Text>
          <View style={{ marginTop: SPACE.m }}>
            <RecipeSkeletonList />
          </View>
        </>
      )}
      {!!error && (
        <View style={common.errorBox}>
          <Text style={common.errorText}>{error}</Text>
        </View>
      )}

      <View style={{ marginTop: 20 }}>
        {recipes.map((r, i) => (
          <Animated.View key={`${r.title}-${i}`} entering={FadeInUp.delay(i * 80).duration(320)}>
            <RecipeCard
              recipe={r}
              servings={recipeServings}
              open={openIndex === i}
              onToggle={() => setOpenIndex(openIndex === i ? null : i)}
              onAssign={onAssign}
            />
          </Animated.View>
        ))}
      </View>
    </ScrollView>
  );

  if (onAssign) return content;

  return (
    <SafeAreaView style={common.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        {content}
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
