// Finds the cheapest model + effort that still passes, per route, on a small
// fixed sample. Spends real API money: prints the estimate and stops unless
// you pass --yes. Needs ANTHROPIC_API_KEY in the environment.
//
//   node scripts/cost-eval.mjs            # show the plan and estimated cost
//   node scripts/cost-eval.mjs --yes      # run it
//
// A "pass" is checked by code, not by eye: valid JSON in the right shape,
// macros that agree with their own calories (Atwater, within 20%), the time
// limit and diet respected, and estimates inside a sane range for the dish.
// Then set the winner on Render: MODEL_RECIPES=..., EFFORT_RECIPES=..., etc.

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { callClaude, textOf, costUsd, routeConfig } = require('../lib/claude.js');
const { RECIPES_SYSTEM, ESTIMATE_SYSTEM, buildRecipeRequest, findDietViolations, DIET_BLOCKLISTS } = require('../index.js');

const CANDIDATES = {
  recipes: [
    { model: 'claude-sonnet-5', effort: null }, // production today
    { model: 'claude-sonnet-5', effort: 'medium' },
    { model: 'claude-sonnet-5-5', effort: 'medium' },
    { model: 'claude-haiku-5-5', effort: 'medium' },
  ],
  estimate: [
    { model: 'claude-sonnet-5', effort: null },
    { model: 'claude-sonnet-5', effort: 'low' },
    { model: 'claude-haiku-5-5', effort: 'medium' },
    { model: 'claude-haiku-5-5', effort: 'low' },
  ],
};

const RECIPE_SAMPLES = [
  { pantry: ['eggs', 'spinach', 'feta', 'onion', 'bread'], diets: [], time: '30', servings: '2' },
  { pantry: ['chicken thighs', 'rice', 'chickpeas', 'tomatoes', 'garlic', 'yogurt'], diets: ['vegetarian'], time: 'any', servings: '2' },
  {
    pantry: ['salmon', 'potatoes', 'broccoli', 'lemon', 'butter', 'pasta', 'parmesan', 'beans', 'peppers', 'tortillas', 'cheddar', 'oats', 'milk', 'banana'],
    diets: [],
    time: '45',
    servings: '4',
  },
];
// kcal range for the whole portion as described.
const ESTIMATE_SAMPLES = [
  { description: 'two scrambled eggs and a slice of buttered toast', kcal: [250, 500] },
  { description: 'chicken caesar salad', kcal: [300, 800] },
  { description: 'a large banana', kcal: [90, 160] },
  { description: 'bowl of spaghetti bolognese', kcal: [450, 1000] },
];

const atwaterOk = (r) => {
  const est = r.proteinG * 4 + r.carbsG * 4 + r.fatG * 9;
  return r.calories > 0 && Math.abs(est - r.calories) / r.calories <= 0.2;
};
const minutes = (t) => parseInt(String(t).match(/\d+/)?.[0] ?? 'NaN', 10);

function checkRecipes(text, timeLimit, dietList) {
  let list;
  try {
    list = JSON.parse(String(text).replace(/```json|```/g, '').trim());
  } catch {
    return 'not JSON';
  }
  if (!Array.isArray(list) || list.length < 3) return 'fewer than 3 recipes';
  const diets = dietList.filter((d) => DIET_BLOCKLISTS[d]);
  for (const r of list) {
    if (!r.title || !Array.isArray(r.steps) || !Array.isArray(r.ingredients)) return 'missing fields';
    if (!atwaterOk(r)) return `macros disagree with calories (${r.title})`;
    if (timeLimit && minutes(r.time) > timeLimit) return `over the time limit (${r.title})`;
    if (diets.length && findDietViolations(r, diets).length) return `breaks the diet (${r.title})`;
  }
  return null;
}

function checkEstimate(text, sample) {
  let e;
  try {
    e = JSON.parse(String(text).replace(/```json|```/g, '').trim());
  } catch {
    return 'not JSON';
  }
  if (e.needsClarification) return 'asked instead of estimating';
  const total = (e.caloriesPer100 * e.estimatedGrams) / 100;
  if (!(total >= sample.kcal[0] && total <= sample.kcal[1])) return `${Math.round(total)} kcal outside ${sample.kcal}`;
  if (!atwaterOk({ calories: e.caloriesPer100, proteinG: e.proteinPer100, carbsG: e.carbsPer100, fatG: e.fatPer100 }))
    return 'macros disagree with calories';
  return null;
}

const ENV = { recipes: 'RECIPES', estimate: 'ESTIMATE' };
function useConfig(route, c) {
  process.env[`MODEL_${ENV[route]}`] = c.model;
  if (c.effort) process.env[`EFFORT_${ENV[route]}`] = c.effort;
  else delete process.env[`EFFORT_${ENV[route]}`];
}

// Rough cost before running: production-like token counts per call.
const EST = { recipes: { in: 2200, out: 9000 }, estimate: { in: 800, out: 1200 } };
let estimate = 0;
for (const [route, cands] of Object.entries(CANDIDATES)) {
  const n = route === 'recipes' ? RECIPE_SAMPLES.length : ESTIMATE_SAMPLES.length;
  for (const c of cands) estimate += n * costUsd(c.model, { input_tokens: EST[route].in, output_tokens: EST[route].out });
}
console.log(`Plan: ${Object.values(CANDIDATES).flat().length} configurations, about $${estimate.toFixed(2)} (upper-bound estimate).`);
if (!process.argv.includes('--yes')) {
  console.log('Nothing sent. Re-run with --yes to spend it.');
  process.exit(0);
}

const rows = [];
for (const c of CANDIDATES.recipes) {
  useConfig('recipes', c);
  let pass = 0, usd = 0;
  const fails = [];
  for (const sample of RECIPE_SAMPLES) {
    const { request, dietList, timeLimit } = buildRecipeRequest({ ...sample, allergyList: [] });
    const m = await callClaude({ route: 'recipes', userId: 'eval', system: RECIPES_SYSTEM, content: request });
    usd += costUsd(routeConfig('recipes').model, m.usage) ?? 0;
    const why = m.stop_reason === 'end_turn' ? checkRecipes(textOf(m), timeLimit, dietList) : `stopped: ${m.stop_reason}`;
    if (why) fails.push(why);
    else pass += 1;
  }
  rows.push({ route: 'recipes', ...c, pass: `${pass}/${RECIPE_SAMPLES.length}`, usdPerCall: usd / RECIPE_SAMPLES.length, fails });
}
for (const c of CANDIDATES.estimate) {
  useConfig('estimate', c);
  let pass = 0, usd = 0;
  const fails = [];
  for (const sample of ESTIMATE_SAMPLES) {
    const content = `A user typed or spoke this description of something they ate: "${sample.description}"\n\nYou MUST produce a final estimate now.`;
    const m = await callClaude({ route: 'estimate', userId: 'eval', system: ESTIMATE_SYSTEM, content });
    usd += costUsd(routeConfig('estimate').model, m.usage) ?? 0;
    const why = m.stop_reason === 'end_turn' ? checkEstimate(textOf(m), sample) : `stopped: ${m.stop_reason}`;
    if (why) fails.push(why);
    else pass += 1;
  }
  rows.push({ route: 'estimate', ...c, pass: `${pass}/${ESTIMATE_SAMPLES.length}`, usdPerCall: usd / ESTIMATE_SAMPLES.length, fails });
}

console.log('\nroute     model               effort   pass   $/call');
for (const r of rows) {
  console.log(
    `${r.route.padEnd(9)} ${r.model.padEnd(19)} ${String(r.effort ?? 'default').padEnd(8)} ${r.pass.padEnd(6)} ${r.usdPerCall.toFixed(4)}` +
      (r.fails.length ? `   ${r.fails.join('; ')}` : ''),
  );
}
console.log('\nPick, per route, the cheapest row that passes every sample, then set MODEL_/EFFORT_ on Render.');
console.log('Small sample: re-run once before switching, and keep an eye on /cost-report afterwards.');
