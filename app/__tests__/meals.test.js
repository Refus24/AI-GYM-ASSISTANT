// The food window offers foods that fit the meal.
import { mealGroups, searchFoods } from '../src/components/nutrition/FoodSheet';
import { MEAL_TYPES } from '../src/constants';
import { FOODS } from '../src/data/catalogue';

const names = (slot) => mealGroups(slot).flatMap(([, foods]) => foods.map((f) => f[0]));

test('every meal has groups and every food in them exists', () => {
  MEAL_TYPES.forEach((slot) => {
    expect(mealGroups(slot).length).toBeGreaterThan(4);
    mealGroups(slot).forEach(([, foods]) => expect(foods.every(Boolean)).toBe(true));
  });
});

test('breakfast is breakfast and a snack is a snack', () => {
  expect(names('Breakfast')).toContain('Scrambled eggs with milk');
  expect(names('Breakfast')).not.toContain('Beef sirloin steak, cooked');
  expect(names('Snack')).toEqual(expect.arrayContaining(['Banana', 'Chocolate chip cookies']));
  expect(names('Snack')).not.toContain('Kidney beans, cooked');
  expect(names('Lunch')).not.toContain('Kidney beans, cooked');
});

test('own foods come first, and a search finds everything with the fitting foods on top', () => {
  const own = ['Mom pita', 'my_foods', 250, 8, 30, 10, 100];
  expect(mealGroups('Snack', [own])[0]).toEqual(['My foods', [own]]);
  const found = searchFoods(FOODS, 'chicken', mealGroups('Breakfast')).map((f) => f[0]);
  expect(found[0]).toBe('Chicken sausage');
  expect(found).toContain('Chicken breast, cooked');
});
