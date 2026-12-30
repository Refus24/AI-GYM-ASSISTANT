// How strong a person is compared with a 30-year-old man of 80 kg (or woman of 65 kg).
// Learned from 495,749 real first competitions: server/training/start_strength.py.
import { STRENGTH } from '../data/strength';

// Which of the three measured lifts an exercise follows. Everything else follows the bench press.
const LIFT_OF = {
  quads: 'squat',
  calves: 'squat',
  adductors: 'squat',
  hamstrings: 'deadlift',
  glutes: 'deadlift',
  'back/legs': 'deadlift',
};

// Position of a value in a sorted list: [index, share of the way to the next index]
function place(list, value) {
  const last = list.length - 1;
  if (value <= list[0]) return [0, 0];
  if (value >= list[last]) return [last - 1, 1];
  const i = list.findIndex((x) => x > value) - 1;
  return [i, (value - list[i]) / (list[i + 1] - list[i])];
}

// -> the body weight that the strength ratios of the catalogue are multiplied with
export function strengthWeight(profile, muscle) {
  const sex = profile.sex === 'Female' ? 'F' : 'M';
  const age = parseFloat(profile.age) || 30;
  const weight = parseFloat(profile.weight) || 75;
  const weights = STRENGTH.weights[sex];
  const table = STRENGTH.factor[sex][LIFT_OF[muscle] || 'bench'];
  const [a, aShare] = place(STRENGTH.ages, age);
  const [w, wShare] = place(weights, weight);
  const row = (r) => r[w] + (r[w + 1] - r[w]) * wShare;
  const factor = row(table[a]) + (row(table[a + 1]) - row(table[a])) * aShare;
  // lighter than anyone in the data: go down in step with body weight
  return STRENGTH.reference[sex] * factor * Math.min(1, weight / weights[0]);
}
