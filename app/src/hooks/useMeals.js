// Food logged today (the list starts empty again on a new date) and the user's own foods.
import { useState } from 'react';
import { todayKey } from '../utils/format';

// A food the user created, in the same shape as the catalogue rows (src/data/catalogue.js):
// [name, category, kcal per 100 g, protein g, carbs g, fat g, typical serving g]
export const MY_FOODS = 'my_foods';

export function useMeals(say) {
  const [meals, setMeals] = useState([]);
  const [mealsDate, setMealsDate] = useState(todayKey());
  const [customFoods, setCustomFoods] = useState([]);

  const add = (type, food) => {
    const today = todayKey();
    setMeals((list) => [
      ...(mealsDate === today ? list : []),
      { id: `${Date.now()}${Math.floor(Math.random() * 999)}`, type, ...food },
    ]);
    setMealsDate(today);
    say(`${food.name} added to ${type}`);
  };
  const remove = (id) => setMeals((list) => list.filter((m) => m.id !== id));

  // Saving a food with a name that already exists replaces it (that is how a food is edited).
  const saveCustomFood = (row) => {
    setCustomFoods((list) => [...list.filter((f) => f[0] !== row[0]), row]);
    say(`${row[0]} saved to My foods`);
  };
  const deleteCustomFood = (name) => setCustomFoods((list) => list.filter((f) => f[0] !== name));

  const load = (state) => {
    setMeals(state.mealsDate === todayKey() ? state.meals || [] : []);
    setMealsDate(todayKey());
    setCustomFoods(Array.isArray(state.customFoods) ? state.customFoods : []);
  };
  const clear = () => {
    setMeals([]);
    setCustomFoods([]);
  };

  return {
    meals,
    mealsDate,
    todaysMeals: mealsDate === todayKey() ? meals : [],
    customFoods,
    add,
    remove,
    saveCustomFood,
    deleteCustomFood,
    load,
    clear,
  };
}
