import { colors } from './theme';

export const PAGES = ['Workout', 'Progress', 'Nutrition', 'Profile'];

export const PROFILE_PAGE = 3;

// The demo calendar starts on Thursday of week 6, with 5 earlier weeks of history.
export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const DAY_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const START_WEEK = 6;

export const START_DAY = 3; // Thursday

export const START_STREAK = 9;

export const BENCH = 'Barbell Bench Press';

export const BENCH_WEEKS = [70, 72.5, 75, 75, 77.5]; // bench kg of weeks 1..5 (week 6 = today's plan)

export const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export const MEAL_COLOR = {
  Breakfast: colors.orange,
  Lunch: colors.lime,
  Dinner: '#a78bfa',
  Snack: colors.cyan,
};

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

// How heavy the plan starts, whatever the level: share of the normal start weight.
export const LOADS = ['Light', 'Medium', 'Full'];
export const LOAD_FACTOR = { Light: 0.7, Medium: 0.85, Full: 1 };

export const SEXES = ['Male', 'Female'];

// For this age a young person may agree to the use of their own data in the whole EU (GDPR article 8).
export const MIN_AGE = 16;

export const GOALS = ['Build muscle', 'Lose fat', 'Stay fit'];

export const EXPERIENCE = ['< 6 months', '6–12 months', '1–3 years', '3+ years'];

export const STEP = 2.5;

export const SPLITS = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full', 'Rest'];

export const SPLIT_TITLE = {
  Push: 'Push Day',
  Pull: 'Pull Day',
  Legs: 'Leg Day',
  Upper: 'Upper Body',
  Lower: 'Lower Body',
  Full: 'Full Body',
  Rest: 'Rest Day',
};

export const SPLIT_DESC = {
  Push: 'Chest, shoulders, triceps',
  Pull: 'Back and biceps',
  Legs: 'Quads, hamstrings, calves',
  Upper: 'All upper body',
  Lower: 'All lower body',
  Full: 'Whole body in one session',
  Rest: 'Recovery',
};

export const SPLIT_SHORT = {
  Push: 'Push',
  Pull: 'Pull',
  Legs: 'Legs',
  Upper: 'Upper',
  Lower: 'Lower',
  Full: 'Full',
  Rest: 'Rest',
};
