import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, ICON, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { Icon } from '../../components/Icon';
import { SpringPressable } from '../../components/SpringPressable';

/**
 * What Shelf does, and where each rule comes from. Every number here must
 * match lib/targets.ts and lib/trainingConstants.ts. A rule Shelf made up
 * itself says so and cites nothing. Unresolved citations carry the marker
 * that scripts/check-markers.mjs blocks release builds on.
 */
export const DISCLAIMER =
  "Shelf's targets are general estimates based on the published research below. They aren't medical advice and " +
  "don't replace a doctor or registered dietitian. If you're pregnant, have a medical condition or a history of " +
  'disordered eating, talk to a professional before following them.';

interface Rule {
  title: string;
  what: string;
  sources: string[];
}

export const RULES: Rule[] = [
  {
    title: 'Resting energy',
    what: 'Your resting energy comes from the Mifflin–St Jeor equation, using your sex, age, height and weight.',
    sources: [
      'Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr. 1990;51(2):241–247.',
    ],
  },
  {
    title: 'Daily energy',
    what: 'Resting energy is multiplied by your activity level, from 1.2 (mostly sitting) to 1.9 (very active).',
    sources: [
      'FAO/WHO/UNU. Human energy requirements: report of a joint FAO/WHO/UNU expert consultation. Rome: FAO; 2004.',
    ],
  },
  {
    title: 'Losing weight',
    what:
      'Shelf converts your goal to a daily deficit at about 7,700 kcal per kg, and never plans a loss faster than ' +
      '1% of your bodyweight a week. That 1% is an upper limit, not a target.',
    sources: [
      'Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. J Int Soc Sports Nutr. 2014;11:20.',
      'Wishnofsky M. Caloric equivalents of gained or lost weight. Am J Clin Nutr. 1958;6(5):542–546. An approximation: real weight change slows over time (Hall KD. Int J Obes. 2008;32(3):573–576).',
    ],
  },
  {
    title: 'Gaining weight',
    what:
      'Shelf adds 250 to 500 kcal a day. The research suggests gaining 0.25–0.5% of your bodyweight a week; Shelf ' +
      'suggests a calmer pace when a plan asks for more than 0.5 kg a week.',
    sources: [
      'Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports (Basel). 2019;7(7):154.',
    ],
  },
  {
    title: 'Lowest daily calories',
    what:
      'Shelf never sets your calories below 1,200 kcal (women) or 1,500 kcal (men), and never below your resting ' +
      'energy.',
    sources: [
      'Clinical guideline table: 1,200–1,500 kcal/day for women and 1,500–1,800 kcal/day for men. Jensen MD, Ryan DH, Apovian CM, et al. 2013 AHA/ACC/TOS guideline for the management of overweight and obesity in adults. Circulation. 2014;129(25 Suppl 2):S102–S138. [VERIFY SOURCE]',
    ],
  },
  {
    title: 'Protein',
    what:
      'Protein is set from bodyweight: 2.0 g/kg when losing, 1.6 g/kg when maintaining, 1.8 g/kg when gaining, ' +
      'and never more than 2.2 g/kg. Above a BMI of 30 it uses an estimate of lean mass instead.',
    sources: [
      'Morton RW, Murphy KT, McKellar SR, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376–384.',
      'Jäger R, Kerksick CM, Campbell BI, et al. International Society of Sports Nutrition position stand: protein and exercise. J Int Soc Sports Nutr. 2017;14:20.',
      'Lean mass estimate: Boer P. Estimated lean body mass as an index for normalization of body fluid volumes in humans. Am J Physiol. 1984;247(4 Pt 2):F632–F636. [VERIFY SOURCE]',
    ],
  },
  {
    title: 'Fat',
    what:
      "Fat is 25–30% of your calories. Shelf also never sets it below 0.6 g per kg of bodyweight: that's Shelf's " +
      'own safety minimum, not a number from a study.',
    sources: ['Helms ER, Aragon AA, Fitschen PJ. J Int Soc Sports Nutr. 2014;11:20 (15–30% of calories from fat).'],
  },
  {
    title: 'Carbs',
    what:
      'Carbs fill the calories left over, up to 4 g/kg when losing, 5 g/kg when maintaining and 6 g/kg when ' +
      'gaining, and never under 50 g a day.',
    sources: [
      'Burke LM, Hawley JA, Wong SHS, Jeukendrup AE. Carbohydrates for training and competition. J Sports Sci. 2011;29(Suppl 1):S17–S27.',
    ],
  },
  {
    title: 'Fibre',
    what: 'Fibre is 14 g per 1,000 kcal, kept between 25 and 40 g a day.',
    sources: [
      'Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids. Washington, DC: National Academies Press; 2005.',
    ],
  },
  {
    title: 'Training days',
    what:
      'Only carbs change on a training day: 15% fewer on a rest day, the same on a light day, 10% more on a ' +
      "moderate day and 25% more on a hard day. This is Shelf's own rule, not a number from a study.",
    sources: [],
  },
];

type Props = NativeStackScreenProps<Record<string, undefined>>;

// Reached from Settings › About and from the targets review.
export function HowShelfCalculatesScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <SafeAreaView style={[common.safe, { backgroundColor: colors.canvas }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <SpringPressable
          onPress={() => navigation.goBack()}
          hitSlop={SPACE.s}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Icon name="chevron-left" size={ICON.row} color={colors.ink} />
        </SpringPressable>
        <Text style={styles.title} accessibilityRole="header">
          How Shelf calculates
        </Text>
        <View style={styles.note}>
          <Text style={styles.body}>{DISCLAIMER}</Text>
        </View>

        {RULES.map((rule) => (
          <View key={rule.title} style={styles.rule}>
            <Text style={styles.ruleTitle} accessibilityRole="header">
              {rule.title}
            </Text>
            <Text style={styles.body}>{rule.what}</Text>
            {rule.sources.map((s) => (
              <Text key={s} style={styles.source}>
                {s}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: { padding: SPACE.l, paddingTop: SPACE.m, paddingBottom: SPACE.xl * 2, gap: SPACE.m },
    back: { width: HIT, height: HIT, justifyContent: 'center', marginLeft: -SPACE.s },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.title, color: colors.ink },
    note: { padding: SPACE.m, borderRadius: RADIUS.card, borderCurve: 'continuous', backgroundColor: colors.chip },
    rule: { gap: SPACE.s, paddingTop: SPACE.s },
    ruleTitle: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    body: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.body, lineHeight: TYPE.body * 1.4, color: colors.ink },
    source: {
      fontFamily: FONTS.bodyRegular,
      fontSize: TYPE.small,
      lineHeight: TYPE.small * 1.45,
      color: colors.inkMuted,
    },
  });
}
