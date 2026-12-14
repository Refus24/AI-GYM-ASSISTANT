// Food logged today. The list starts empty again on a new date.
import { useState } from 'react';
import { todayKey } from '../utils/format';

export function useMeals(say) {
  const [meals, setMeals] = useState([]);
  const [mealsDate, setMealsDate] = useState(todayKey());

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
  const load = (state) => {
    setMeals(state.mealsDate === todayKey() ? state.meals || [] : []);
    setMealsDate(todayKey());
  };
  const clear = () => setMeals([]);

  return {
    meals,
    mealsDate,
    todaysMeals: mealsDate === todayKey() ? meals : [],
    add,
    remove,
    load,
    clear,
  };
}
