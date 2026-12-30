// The tip under "Today's meals". Rule-based (no AI), and it always quotes the user's own numbers:
// what they ate, their target from the profile, and one concrete food that fits what is left.
import { FOODS } from '../data/catalogue';

// Lean, high-protein foods to suggest, best first. Names must match data/catalogue/foods.csv.
const PROTEIN_PICKS = [
  'Chicken breast, cooked',
  'Skyr',
  'Greek yogurt, 0% fat',
  'Tuna, canned in water',
  'Cottage cheese, low fat',
  'Turkey breast, roasted',
  'Egg white',
  'Whey protein powder',
];

const round10 = (g) => Math.max(10, Math.round(g / 10) * 10);

// One food + grams that gives about `gapProtein` g of protein within `kcalLeft`. Null if none fits.
export function proteinSuggestion(gapProtein, kcalLeft) {
  for (const name of PROTEIN_PICKS) {
    const f = FOODS.find((x) => x[0] === name);
    if (!f || f[3] <= 0) continue;
    const grams = Math.min(round10((gapProtein / f[3]) * 100), name.startsWith('Whey') ? 40 : 300);
    const kcal = Math.round((f[2] * grams) / 100);
    if (kcal <= Math.max(kcalLeft, 150)) {
      return { name, grams, protein: Math.round((f[3] * grams) / 100), kcal };
    }
  }
  return null;
}

// The meal item that gave the most of one nutrient today, e.g. the biggest fat source.
function biggest(meals, key) {
  return meals.reduce((best, m) => (!best || m[key] > best[key] ? m : best), null);
}

// totals = what was eaten today, goal = targets from the profile, meals = today's items.
// hour is passed in so the function is easy to test; it defaults to the phone's clock.
export function nutritionTip(totals, goal, meals = [], hour = new Date().getHours(), profileGoal) {
  const kcalLeft = goal.kcal - totals.kcal;
  const proteinGap = goal.protein - totals.protein;
  if (!meals.length) {
    return {
      label: 'AI SUGGESTS',
      text: `Nothing logged yet. Your target today is ${goal.kcal} kcal and ${goal.protein} g protein. Tap + on a meal to start.`,
    };
  }
  if (kcalLeft < -150) {
    const top = biggest(meals, 'kcal');
    const advice =
      profileGoal === 'Lose fat'
        ? 'For fat loss, keep the rest of today to vegetables and a lean protein.'
        : 'One day over is fine. Just do not add more snacks today.';
    return {
      label: 'WATCH OUT',
      text: `You are ${-kcalLeft} kcal over your ${goal.kcal} kcal target. The biggest item was ${top.name} (${top.kcal} kcal). ${advice}`,
    };
  }
  if (totals.fat - goal.fat > 15) {
    const top = biggest(meals, 'fat');
    return {
      label: 'WATCH OUT',
      text: `Fat is ${Math.round(totals.fat - goal.fat)} g over your ${goal.fat} g target, mostly from ${top.name} (${top.fat} g). Pick lean foods for the next meal.`,
    };
  }
  if (proteinGap > 15) {
    // One meal can cover about 40 g, so the example is sized for the next meal, not the whole gap.
    const pick = proteinSuggestion(Math.min(proteinGap, 40), kcalLeft);
    const food = pick
      ? ` For your next meal, ${pick.grams} g ${pick.name} gives ${pick.protein} g protein for ${pick.kcal} kcal.`
      : '';
    return {
      label: 'AI SUGGESTS',
      text: `You need ${Math.round(proteinGap)} g more protein to reach ${goal.protein} g, and you have ${Math.max(0, kcalLeft)} kcal left.${food}`,
    };
  }
  if (hour >= 20 && totals.kcal < goal.kcal * 0.6) {
    return {
      label: 'AI SUGGESTS',
      text: `It is evening and you have eaten ${totals.kcal} of ${goal.kcal} kcal. Eating far under your target slows recovery; a proper meal now helps.`,
    };
  }
  return {
    label: 'ON TRACK',
    text: `${totals.kcal} of ${goal.kcal} kcal and ${Math.round(totals.protein)} of ${goal.protein} g protein. ${kcalLeft > 0 ? `${kcalLeft} kcal left for today.` : 'Target reached for today.'}`,
  };
}
