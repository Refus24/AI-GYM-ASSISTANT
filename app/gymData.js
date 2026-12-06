// AI Gym Assistant data. GENERATED from the ECS-609 synthetic data pack (exercise_catalogue.csv,
// split_templates.csv, foods.csv). Strength ratios and foods are estimates, not measurements.
// CATALOGUE[name] = [equipment, stepKg, minKg, [ratioBeginner, ratioIntermediate, ratioAdvanced], femaleFactor, muscle, role]
export const CATALOGUE = {
"Barbell Bench Press": [
"barbell",
2.5,
20.0,
[
0.5,
0.8,
1.1
],
0.55,
"chest",
"compound"
],
"Incline Barbell Press": [
"barbell",
2.5,
20.0,
[
0.4,
0.65,
0.9
],
0.55,
"chest",
"compound"
],
"Incline Dumbbell Press": [
"dumbbell",
2.0,
4.0,
[
0.18,
0.3,
0.42
],
0.55,
"chest",
"compound"
],
"Dumbbell Bench Press": [
"dumbbell",
2.0,
4.0,
[
0.2,
0.34,
0.48
],
0.55,
"chest",
"compound"
],
"Chest Press Machine": [
"machine",
5.0,
10.0,
[
0.4,
0.65,
0.9
],
0.6,
"chest",
"compound"
],
"Smith Machine Bench Press": [
"smith",
2.5,
15.0,
[
0.4,
0.7,
1.0
],
0.55,
"chest",
"compound"
],
"Cable Fly": [
"cable",
2.5,
2.5,
[
0.08,
0.14,
0.22
],
0.6,
"chest",
"isolation"
],
"Pec Deck": [
"machine",
5.0,
5.0,
[
0.25,
0.4,
0.55
],
0.65,
"chest",
"isolation"
],
"Lat Pulldown": [
"cable",
5.0,
10.0,
[
0.45,
0.7,
0.95
],
0.65,
"back",
"compound"
],
"Seated Cable Row": [
"cable",
5.0,
10.0,
[
0.4,
0.65,
0.9
],
0.65,
"back",
"compound"
],
"Barbell Row": [
"barbell",
2.5,
20.0,
[
0.4,
0.65,
0.9
],
0.6,
"back",
"compound"
],
"T-Bar Row": [
"plate_loaded",
5.0,
10.0,
[
0.35,
0.6,
0.85
],
0.65,
"back",
"compound"
],
"Chest-Supported Row Machine": [
"machine",
5.0,
10.0,
[
0.4,
0.65,
0.9
],
0.65,
"back",
"compound"
],
"Single-Arm Dumbbell Row": [
"dumbbell",
2.0,
4.0,
[
0.2,
0.35,
0.5
],
0.65,
"back",
"compound"
],
"Straight-Arm Pulldown": [
"cable",
2.5,
5.0,
[
0.15,
0.25,
0.35
],
0.65,
"back",
"isolation"
],
"Conventional Deadlift": [
"barbell",
2.5,
20.0,
[
0.8,
1.2,
1.7
],
0.75,
"back/legs",
"compound"
],
"Overhead Press": [
"barbell",
2.5,
20.0,
[
0.3,
0.5,
0.7
],
0.55,
"shoulders",
"compound"
],
"Dumbbell Shoulder Press": [
"dumbbell",
2.0,
4.0,
[
0.15,
0.26,
0.36
],
0.55,
"shoulders",
"compound"
],
"Shoulder Press Machine": [
"machine",
5.0,
10.0,
[
0.3,
0.5,
0.7
],
0.6,
"shoulders",
"compound"
],
"Lateral Raise": [
"dumbbell",
1.0,
2.0,
[
0.04,
0.07,
0.1
],
0.65,
"shoulders",
"isolation"
],
"Cable Lateral Raise": [
"cable",
2.5,
2.5,
[
0.04,
0.07,
0.1
],
0.65,
"shoulders",
"isolation"
],
"Rear Delt Fly Machine": [
"machine",
5.0,
5.0,
[
0.2,
0.32,
0.45
],
0.65,
"shoulders",
"isolation"
],
"Face Pull": [
"cable",
2.5,
5.0,
[
0.12,
0.2,
0.3
],
0.65,
"shoulders",
"isolation"
],
"Dumbbell Curl": [
"dumbbell",
2.0,
4.0,
[
0.1,
0.17,
0.25
],
0.6,
"biceps",
"isolation"
],
"Hammer Curl": [
"dumbbell",
2.0,
4.0,
[
0.11,
0.19,
0.27
],
0.6,
"biceps",
"isolation"
],
"EZ-Bar Curl": [
"barbell",
2.5,
10.0,
[
0.2,
0.32,
0.45
],
0.6,
"biceps",
"isolation"
],
"Preacher Curl Machine": [
"machine",
5.0,
5.0,
[
0.2,
0.32,
0.45
],
0.65,
"biceps",
"isolation"
],
"Cable Curl": [
"cable",
2.5,
5.0,
[
0.2,
0.32,
0.45
],
0.65,
"biceps",
"isolation"
],
"Triceps Pushdown": [
"cable",
2.5,
5.0,
[
0.2,
0.32,
0.45
],
0.6,
"triceps",
"isolation"
],
"Overhead Triceps Extension": [
"cable",
2.5,
5.0,
[
0.15,
0.25,
0.35
],
0.6,
"triceps",
"isolation"
],
"Skull Crusher": [
"barbell",
2.5,
10.0,
[
0.18,
0.3,
0.42
],
0.6,
"triceps",
"isolation"
],
"Triceps Dip Machine": [
"machine",
5.0,
10.0,
[
0.3,
0.5,
0.7
],
0.6,
"triceps",
"compound"
],
"Back Squat": [
"barbell",
2.5,
20.0,
[
0.6,
1.0,
1.4
],
0.75,
"quads",
"compound"
],
"Smith Machine Squat": [
"smith",
2.5,
15.0,
[
0.5,
0.9,
1.3
],
0.75,
"quads",
"compound"
],
"Goblet Squat": [
"dumbbell",
2.0,
4.0,
[
0.2,
0.3,
0.4
],
0.75,
"quads",
"compound"
],
"Hack Squat": [
"plate_loaded",
5.0,
10.0,
[
0.5,
0.9,
1.3
],
0.75,
"quads",
"compound"
],
"Leg Press": [
"plate_loaded",
5.0,
20.0,
[
0.9,
1.6,
2.4
],
0.8,
"quads",
"compound"
],
"Bulgarian Split Squat": [
"dumbbell",
2.0,
4.0,
[
0.12,
0.22,
0.32
],
0.75,
"quads",
"compound"
],
"Romanian Deadlift": [
"barbell",
2.5,
20.0,
[
0.5,
0.85,
1.25
],
0.75,
"hamstrings",
"compound"
],
"Seated Leg Curl": [
"machine",
5.0,
5.0,
[
0.25,
0.4,
0.55
],
0.75,
"hamstrings",
"isolation"
],
"Lying Leg Curl": [
"machine",
5.0,
5.0,
[
0.25,
0.4,
0.55
],
0.75,
"hamstrings",
"isolation"
],
"Leg Extension": [
"machine",
5.0,
5.0,
[
0.3,
0.5,
0.7
],
0.75,
"quads",
"isolation"
],
"Hip Thrust": [
"barbell",
2.5,
20.0,
[
0.5,
1.0,
1.6
],
0.9,
"glutes",
"compound"
],
"Hip Abduction Machine": [
"machine",
5.0,
10.0,
[
0.35,
0.6,
0.85
],
0.9,
"glutes",
"isolation"
],
"Glute Kickback Machine": [
"machine",
5.0,
5.0,
[
0.15,
0.3,
0.45
],
0.9,
"glutes",
"isolation"
],
"Standing Calf Raise Machine": [
"machine",
5.0,
10.0,
[
0.5,
0.9,
1.3
],
0.8,
"calves",
"isolation"
],
"Seated Calf Raise Machine": [
"machine",
5.0,
5.0,
[
0.25,
0.45,
0.65
],
0.8,
"calves",
"isolation"
],
"Cable Crunch": [
"cable",
5.0,
5.0,
[
0.3,
0.5,
0.7
],
0.7,
"core",
"isolation"
],
"Ab Crunch Machine": [
"machine",
5.0,
5.0,
[
0.25,
0.4,
0.55
],
0.75,
"core",
"isolation"
]
};
// DAY_TEMPLATES[level][dayType] = exercise names
export const DAY_TEMPLATES = {
"beginner": {
"Full body A": [
"Leg Press",
"Chest Press Machine",
"Lat Pulldown",
"Shoulder Press Machine",
"Seated Leg Curl",
"Cable Crunch"
],
"Full body B": [
"Goblet Squat",
"Incline Dumbbell Press",
"Seated Cable Row",
"Leg Extension",
"Dumbbell Curl",
"Triceps Pushdown"
],
"Full body C": [
"Smith Machine Squat",
"Pec Deck",
"Chest-Supported Row Machine",
"Rear Delt Fly Machine",
"Standing Calf Raise Machine",
"Ab Crunch Machine"
]
},
"intermediate": {
"Push": [
"Barbell Bench Press",
"Incline Dumbbell Press",
"Dumbbell Shoulder Press",
"Cable Fly",
"Lateral Raise",
"Triceps Pushdown",
"Overhead Triceps Extension"
],
"Pull": [
"Barbell Row",
"Lat Pulldown",
"Seated Cable Row",
"Face Pull",
"EZ-Bar Curl",
"Hammer Curl"
],
"Legs": [
"Back Squat",
"Romanian Deadlift",
"Leg Press",
"Lying Leg Curl",
"Leg Extension",
"Standing Calf Raise Machine"
],
"Upper A": [
"Barbell Bench Press",
"Lat Pulldown",
"Dumbbell Shoulder Press",
"Seated Cable Row",
"Triceps Pushdown",
"Dumbbell Curl",
"Face Pull"
],
"Lower A": [
"Back Squat",
"Romanian Deadlift",
"Leg Press",
"Seated Leg Curl",
"Standing Calf Raise Machine",
"Cable Crunch"
],
"Upper B": [
"Incline Dumbbell Press",
"T-Bar Row",
"Overhead Press",
"Cable Fly",
"Lateral Raise",
"Overhead Triceps Extension",
"Hammer Curl"
],
"Lower B": [
"Hack Squat",
"Hip Thrust",
"Bulgarian Split Squat",
"Lying Leg Curl",
"Leg Extension",
"Seated Calf Raise Machine"
]
},
"advanced": {
"Push A": [
"Barbell Bench Press",
"Incline Dumbbell Press",
"Overhead Press",
"Cable Fly",
"Lateral Raise",
"Triceps Pushdown",
"Overhead Triceps Extension"
],
"Pull A": [
"Conventional Deadlift",
"Barbell Row",
"Lat Pulldown",
"Seated Cable Row",
"Face Pull",
"EZ-Bar Curl",
"Hammer Curl"
],
"Legs A": [
"Back Squat",
"Romanian Deadlift",
"Leg Press",
"Lying Leg Curl",
"Leg Extension",
"Standing Calf Raise Machine",
"Cable Crunch"
],
"Upper (adv)": [
"Incline Barbell Press",
"T-Bar Row",
"Dumbbell Shoulder Press",
"Single-Arm Dumbbell Row",
"Cable Lateral Raise",
"Preacher Curl Machine",
"Skull Crusher"
],
"Legs B": [
"Hack Squat",
"Hip Thrust",
"Bulgarian Split Squat",
"Seated Leg Curl",
"Hip Abduction Machine",
"Seated Calf Raise Machine",
"Ab Crunch Machine"
],
"Push B": [
"Incline Barbell Press",
"Dumbbell Bench Press",
"Dumbbell Shoulder Press",
"Pec Deck",
"Cable Lateral Raise",
"Skull Crusher",
"Triceps Dip Machine"
],
"Pull B": [
"T-Bar Row",
"Single-Arm Dumbbell Row",
"Straight-Arm Pulldown",
"Rear Delt Fly Machine",
"Preacher Curl Machine",
"Cable Curl",
"Lat Pulldown"
]
}
};
// FOODS = [name, category, kcal/100g, protein, carbs, fat, typical serving g]
export const FOODS = [["Kidney beans, cooked", "legumes", 127.0, 8.7, 22.8, 0.5, 150.0], ["Black beans, cooked", "legumes", 132.0, 8.9, 23.7, 0.5, 150.0], ["White beans, cooked", "legumes", 140.0, 8.2, 25.1, 0.6, 150.0], ["Pinto beans, cooked", "legumes", 143.0, 9.0, 26.2, 0.7, 150.0], ["Baked beans, canned in tomato sauce", "legumes", 92.0, 4.8, 17.0, 0.5, 200.0], ["Tavce gravce (Macedonian baked beans), approx.", "legumes", 130.0, 6.0, 16.0, 4.5, 250.0], ["Chickpeas, cooked", "legumes", 164.0, 8.9, 27.4, 2.6, 150.0], ["Lentils, cooked", "legumes", 116.0, 9.0, 20.1, 0.4, 150.0], ["Green peas, cooked", "legumes", 81.0, 5.4, 14.5, 0.4, 100.0], ["Edamame", "legumes", 121.0, 11.9, 8.9, 5.2, 100.0], ["Tofu, firm", "legumes", 144.0, 17.3, 2.8, 8.7, 120.0], ["Hummus", "legumes", 166.0, 7.9, 14.3, 9.6, 50.0], ["Chicken breast, cooked", "meat", 165.0, 31.0, 0.0, 3.6, 150.0], ["Chicken thigh, cooked, skinless", "meat", 209.0, 26.0, 0.0, 10.9, 150.0], ["Turkey breast, roasted", "meat", 135.0, 30.0, 0.0, 0.7, 150.0], ["Ground beef 90% lean, cooked", "meat", 217.0, 26.0, 0.0, 11.8, 150.0], ["Beef sirloin steak, cooked", "meat", 183.0, 27.0, 0.0, 7.6, 150.0], ["Pork loin, cooked", "meat", 195.0, 27.0, 0.0, 9.0, 150.0], ["Cevapi, grilled (approx.)", "meat", 230.0, 17.0, 2.0, 17.0, 150.0], ["Salmon, cooked", "fish", 206.0, 22.1, 0.0, 12.4, 150.0], ["Tuna, canned in water", "fish", 116.0, 25.5, 0.0, 0.8, 100.0], ["Cod, cooked", "fish", 105.0, 22.8, 0.0, 0.9, 150.0], ["Trout, cooked", "fish", 168.0, 23.8, 0.0, 7.2, 150.0], ["Sardines, canned", "fish", 208.0, 24.6, 0.0, 11.5, 100.0], ["Shrimp, cooked", "fish", 99.0, 24.0, 0.2, 0.3, 100.0], ["Egg, whole, boiled", "dairy_eggs", 155.0, 12.6, 1.1, 10.6, 100.0], ["Egg white", "dairy_eggs", 52.0, 10.9, 0.7, 0.2, 100.0], ["Greek yogurt, 0% fat", "dairy_eggs", 59.0, 10.2, 3.6, 0.4, 170.0], ["Skyr", "dairy_eggs", 63.0, 11.0, 4.0, 0.2, 150.0], ["Yogurt, plain, whole milk (kiselo mleko type)", "dairy_eggs", 61.0, 3.5, 4.7, 3.3, 200.0], ["Kefir", "dairy_eggs", 61.0, 3.4, 4.7, 3.3, 200.0], ["Milk, 2% fat", "dairy_eggs", 50.0, 3.4, 4.9, 2.0, 250.0], ["Cottage cheese, low fat", "dairy_eggs", 72.0, 12.4, 2.7, 1.0, 150.0], ["White brined cheese (sirenje / feta)", "dairy_eggs", 264.0, 14.2, 4.1, 21.3, 50.0], ["Mozzarella", "dairy_eggs", 280.0, 28.0, 3.1, 17.1, 50.0], ["Cheddar", "dairy_eggs", 403.0, 25.0, 1.3, 33.0, 30.0], ["Whey protein powder", "supplement", 400.0, 80.0, 8.0, 6.0, 30.0], ["Protein bar (typical)", "supplement", 368.0, 30.0, 35.0, 12.0, 60.0], ["White rice, cooked", "grains", 130.0, 2.7, 28.2, 0.3, 180.0], ["Brown rice, cooked", "grains", 123.0, 2.7, 25.6, 1.0, 180.0], ["Pasta, cooked", "grains", 158.0, 5.8, 30.9, 0.9, 200.0], ["Oats, dry", "grains", 389.0, 16.9, 66.3, 6.9, 50.0], ["Whole wheat bread", "grains", 252.0, 12.5, 42.7, 3.5, 40.0], ["White bread", "grains", 265.0, 9.0, 49.0, 3.2, 40.0], ["Pita bread", "grains", 275.0, 9.1, 55.7, 1.2, 60.0], ["Potato, boiled", "grains", 87.0, 1.9, 20.1, 0.1, 200.0], ["Sweet potato, baked", "grains", 90.0, 2.0, 20.7, 0.2, 200.0], ["Bulgur, cooked", "grains", 83.0, 3.1, 18.6, 0.2, 180.0], ["Couscous, cooked", "grains", 112.0, 3.8, 23.2, 0.2, 180.0], ["Quinoa, cooked", "grains", 120.0, 4.4, 21.3, 1.9, 180.0], ["Cornflakes", "grains", 357.0, 7.5, 84.0, 0.4, 40.0], ["Granola", "grains", 471.0, 10.0, 64.0, 20.0, 50.0], ["Rice cakes", "grains", 387.0, 8.2, 81.5, 2.8, 20.0], ["Broccoli", "vegetables", 35.0, 2.4, 7.2, 0.4, 100.0], ["Carrot", "vegetables", 41.0, 0.9, 9.6, 0.2, 80.0], ["Tomato", "vegetables", 18.0, 0.9, 3.9, 0.2, 120.0], ["Cucumber", "vegetables", 15.0, 0.7, 3.6, 0.1, 100.0], ["Spinach", "vegetables", 23.0, 2.9, 3.6, 0.4, 50.0], ["Lettuce", "vegetables", 15.0, 1.4, 2.9, 0.2, 50.0], ["Red bell pepper", "vegetables", 31.0, 1.0, 6.0, 0.3, 100.0], ["Onion", "vegetables", 40.0, 1.1, 9.3, 0.1, 80.0], ["Cauliflower", "vegetables", 25.0, 1.9, 5.0, 0.3, 100.0], ["Zucchini", "vegetables", 17.0, 1.2, 3.1, 0.3, 100.0], ["Eggplant", "vegetables", 25.0, 1.0, 5.9, 0.2, 100.0], ["Cabbage", "vegetables", 25.0, 1.3, 5.8, 0.1, 100.0], ["Green beans, cooked", "vegetables", 35.0, 1.9, 7.9, 0.3, 100.0], ["Mushrooms", "vegetables", 22.0, 3.1, 3.3, 0.3, 100.0], ["Sauerkraut", "vegetables", 19.0, 0.9, 4.3, 0.1, 50.0], ["Ajvar (roasted pepper spread), approx.", "vegetables", 100.0, 1.5, 9.0, 6.5, 30.0], ["Shopska salad, approx.", "vegetables", 90.0, 3.0, 5.0, 6.5, 200.0], ["Turli tava (baked vegetables), approx.", "vegetables", 70.0, 1.5, 7.0, 4.0, 250.0], ["Sarma (cabbage roll with meat and rice), approx.", "vegetables", 122.0, 7.0, 10.0, 6.0, 200.0], ["Banana", "fruit", 89.0, 1.1, 22.8, 0.3, 120.0], ["Apple", "fruit", 52.0, 0.3, 13.8, 0.2, 180.0], ["Orange", "fruit", 47.0, 0.9, 11.8, 0.1, 150.0], ["Strawberries", "fruit", 32.0, 0.7, 7.7, 0.3, 150.0], ["Blueberries", "fruit", 57.0, 0.7, 14.5, 0.3, 100.0], ["Grapes", "fruit", 69.0, 0.7, 18.1, 0.2, 100.0], ["Watermelon", "fruit", 30.0, 0.6, 7.6, 0.2, 200.0], ["Pear", "fruit", 57.0, 0.4, 15.2, 0.1, 180.0], ["Peach", "fruit", 39.0, 0.9, 9.5, 0.3, 150.0], ["Kiwi", "fruit", 61.0, 1.1, 14.7, 0.5, 80.0], ["Pineapple", "fruit", 50.0, 0.5, 13.1, 0.1, 150.0], ["Mango", "fruit", 60.0, 0.8, 15.0, 0.4, 150.0], ["Cherries", "fruit", 63.0, 1.1, 16.0, 0.2, 100.0], ["Plum", "fruit", 46.0, 0.7, 11.4, 0.3, 80.0], ["Avocado", "fruit", 160.0, 2.0, 8.5, 14.7, 100.0], ["Dates", "fruit", 282.0, 2.5, 75.0, 0.4, 30.0], ["Raisins", "fruit", 299.0, 3.1, 79.2, 0.5, 30.0], ["Almonds", "nuts_fats", 579.0, 21.2, 21.6, 49.9, 30.0], ["Walnuts", "nuts_fats", 654.0, 15.2, 13.7, 65.2, 30.0], ["Peanuts", "nuts_fats", 567.0, 25.8, 16.1, 49.2, 30.0], ["Cashews", "nuts_fats", 553.0, 18.2, 30.2, 43.9, 30.0], ["Peanut butter", "nuts_fats", 588.0, 25.0, 20.0, 50.0, 32.0], ["Chia seeds", "nuts_fats", 486.0, 16.5, 42.1, 30.7, 15.0], ["Flaxseed", "nuts_fats", 534.0, 18.3, 28.9, 42.2, 15.0], ["Tahini", "nuts_fats", 595.0, 17.0, 21.2, 53.8, 15.0], ["Olive oil", "nuts_fats", 884.0, 0.0, 0.0, 100.0, 14.0], ["Sunflower oil", "nuts_fats", 884.0, 0.0, 0.0, 100.0, 14.0], ["Butter", "nuts_fats", 717.0, 0.9, 0.1, 81.0, 10.0], ["Olives", "nuts_fats", 115.0, 0.8, 6.3, 10.7, 30.0], ["Dark chocolate 70%", "sweets", 598.0, 7.8, 46.0, 43.0, 25.0], ["Honey", "sweets", 304.0, 0.3, 82.4, 0.0, 20.0], ["Sugar", "sweets", 387.0, 0.0, 100.0, 0.0, 10.0], ["Orange juice", "drinks", 45.0, 0.7, 10.4, 0.2, 250.0], ["Cola", "drinks", 42.0, 0.0, 10.6, 0.0, 330.0], ["Soy milk, unsweetened", "drinks", 33.0, 2.9, 1.7, 1.6, 250.0], ["Burek with cheese, approx.", "fast_food", 284.0, 9.0, 26.0, 16.0, 200.0], ["Pizza, margherita", "fast_food", 266.0, 11.0, 33.0, 10.0, 150.0], ["French fries", "fast_food", 312.0, 3.4, 41.0, 15.0, 120.0], ["Pineapple", "fruit", 50.0, 0.5, 13.1, 0.1, 150.0], ["Watermelon", "fruit", 30.0, 0.6, 7.6, 0.2, 250.0], ["Melon, cantaloupe", "fruit", 34.0, 0.8, 8.2, 0.2, 200.0], ["Pear", "fruit", 57.0, 0.4, 15.2, 0.1, 170.0], ["Peach", "fruit", 39.0, 0.9, 9.5, 0.3, 150.0], ["Apricot", "fruit", 48.0, 1.4, 11.1, 0.4, 60.0], ["Kiwi", "fruit", 61.0, 1.1, 14.7, 0.5, 75.0], ["Pomegranate", "fruit", 83.0, 1.7, 18.7, 1.2, 100.0], ["Raspberries", "fruit", 52.0, 1.2, 11.9, 0.7, 100.0], ["Blackberries", "fruit", 43.0, 1.4, 9.6, 0.5, 100.0], ["Figs, fresh", "fruit", 74.0, 0.8, 19.2, 0.3, 50.0], ["Grapes", "fruit", 69.0, 0.7, 18.1, 0.2, 120.0], ["Lemon", "fruit", 29.0, 1.1, 9.3, 0.3, 60.0], ["Grapefruit", "fruit", 42.0, 0.8, 10.7, 0.1, 200.0], ["Tangerine", "fruit", 53.0, 0.8, 13.3, 0.3, 90.0], ["Dried apricots", "fruit", 241.0, 3.4, 62.6, 0.5, 30.0], ["Banana chips", "snacks", 519.0, 2.3, 58.4, 33.6, 30.0], ["Protein bar", "snacks", 370.0, 33.0, 35.0, 10.0, 60.0], ["Granola bar", "snacks", 420.0, 7.0, 65.0, 15.0, 40.0], ["Rice cakes", "snacks", 387.0, 8.2, 81.5, 2.8, 20.0], ["Popcorn, air-popped", "snacks", 387.0, 12.9, 77.8, 4.5, 25.0], ["Salted pretzels", "snacks", 380.0, 9.0, 80.0, 3.0, 30.0], ["Potato chips", "snacks", 536.0, 7.0, 53.0, 35.0, 30.0], ["Crackers, whole grain", "snacks", 420.0, 10.0, 66.0, 13.0, 30.0], ["Trail mix", "snacks", 462.0, 13.8, 44.9, 29.4, 40.0], ["Beef jerky", "snacks", 410.0, 33.2, 11.0, 25.6, 30.0], ["Hummus", "snacks", 166.0, 7.9, 14.3, 9.6, 50.0], ["Protein pudding", "snacks", 80.0, 10.0, 7.0, 1.5, 150.0], ["Cottage cheese with fruit", "snacks", 95.0, 8.0, 9.0, 3.0, 150.0], ["Oat cookie", "snacks", 430.0, 6.0, 68.0, 15.0, 30.0], ["Chocolate wafer", "sweets", 520.0, 5.5, 62.0, 27.0, 35.0], ["Milk chocolate", "sweets", 535.0, 7.7, 59.4, 29.7, 25.0], ["Ice cream, vanilla", "sweets", 207.0, 3.5, 23.6, 11.0, 70.0], ["Baklava, approx.", "sweets", 428.0, 6.0, 45.0, 25.0, 70.0], ["Jam", "sweets", 250.0, 0.4, 63.0, 0.1, 20.0], ["Nutella-type hazelnut spread", "sweets", 539.0, 6.3, 57.5, 30.9, 20.0], ["Turkey breast, cooked", "meat_fish", 135.0, 30.0, 0.0, 1.0, 150.0], ["Beef steak, grilled (approx.)", "meat_fish", 250.0, 26.0, 0.0, 15.0, 150.0], ["Ground beef 10% fat, cooked", "meat_fish", 217.0, 26.1, 0.0, 11.7, 150.0], ["Pork loin, cooked", "meat_fish", 242.0, 27.0, 0.0, 14.0, 150.0], ["Chicken thigh, cooked", "meat_fish", 209.0, 26.0, 0.0, 10.9, 150.0], ["Chicken sausage", "meat_fish", 170.0, 14.0, 3.0, 11.0, 100.0], ["Cevapi, grilled (approx.)", "meat_fish", 260.0, 17.0, 1.0, 20.0, 150.0], ["Ham, sliced", "meat_fish", 145.0, 21.0, 1.5, 6.0, 40.0], ["Salmon, baked", "meat_fish", 206.0, 22.1, 0.0, 12.4, 150.0], ["Tuna, canned in water", "meat_fish", 116.0, 25.5, 0.0, 0.8, 120.0], ["Sardines, canned", "meat_fish", 208.0, 24.6, 0.0, 11.5, 90.0], ["Shrimp, cooked", "meat_fish", 99.0, 24.0, 0.2, 0.3, 100.0], ["Trout, baked", "meat_fish", 168.0, 23.8, 0.0, 7.2, 150.0], ["Egg whites", "dairy_eggs", 52.0, 10.9, 0.7, 0.2, 100.0], ["Kefir", "dairy_eggs", 55.0, 3.4, 4.5, 2.5, 250.0], ["Ayran", "dairy_eggs", 40.0, 2.0, 3.0, 2.0, 250.0], ["Skyr", "dairy_eggs", 63.0, 11.0, 4.0, 0.2, 170.0], ["Mozzarella", "dairy_eggs", 280.0, 28.0, 3.1, 17.1, 40.0], ["Feta / white cheese", "dairy_eggs", 264.0, 14.2, 4.1, 21.3, 40.0], ["Kashkaval", "dairy_eggs", 330.0, 24.0, 2.0, 25.0, 30.0], ["Whey protein powder", "supplement", 400.0, 80.0, 8.0, 6.0, 30.0], ["Casein protein powder", "supplement", 370.0, 78.0, 9.0, 3.0, 30.0], ["Creatine monohydrate", "supplement", 0.0, 0.0, 0.0, 0.0, 5.0], ["Milk 2.8%", "dairy_eggs", 58.0, 3.2, 4.8, 2.8, 250.0], ["Whole wheat bread", "grains", 247.0, 13.0, 41.0, 3.4, 60.0], ["White bread", "grains", 265.0, 9.0, 49.0, 3.2, 60.0], ["Pasta, whole wheat, cooked", "grains", 124.0, 5.3, 25.0, 1.1, 200.0], ["Couscous, cooked", "grains", 112.0, 3.8, 23.2, 0.2, 180.0], ["Quinoa, cooked", "grains", 120.0, 4.4, 21.3, 1.9, 180.0], ["Bulgur, cooked", "grains", 83.0, 3.1, 18.6, 0.2, 180.0], ["Corn tortilla", "grains", 218.0, 5.7, 44.6, 2.9, 40.0], ["Granola", "grains", 471.0, 10.0, 64.0, 20.0, 40.0], ["Sweet potato, baked", "vegetables", 90.0, 2.0, 20.7, 0.2, 200.0], ["Potato, boiled", "vegetables", 87.0, 1.9, 20.1, 0.1, 200.0], ["Corn, boiled", "vegetables", 96.0, 3.4, 21.0, 1.5, 150.0], ["Green peas", "vegetables", 81.0, 5.4, 14.5, 0.4, 100.0], ["Cauliflower", "vegetables", 25.0, 1.9, 5.0, 0.3, 100.0], ["Zucchini", "vegetables", 17.0, 1.2, 3.1, 0.3, 150.0], ["Eggplant, grilled", "vegetables", 35.0, 0.8, 8.7, 0.2, 150.0], ["Mushrooms", "vegetables", 22.0, 3.1, 3.3, 0.3, 100.0], ["Asparagus", "vegetables", 20.0, 2.2, 3.9, 0.1, 100.0], ["Lettuce", "vegetables", 15.0, 1.4, 2.9, 0.2, 80.0], ["Onion", "vegetables", 40.0, 1.1, 9.3, 0.1, 80.0], ["Roasted red peppers / ajvar, approx.", "vegetables", 90.0, 1.5, 9.0, 5.5, 40.0], ["Lentils, cooked", "legumes", 116.0, 9.0, 20.1, 0.4, 150.0], ["Chickpeas, cooked", "legumes", 164.0, 8.9, 27.4, 2.6, 150.0], ["Edamame", "legumes", 121.0, 11.9, 8.9, 5.2, 100.0], ["Tofu, firm", "legumes", 144.0, 15.8, 2.8, 8.7, 120.0], ["Sunflower seeds", "nuts_fats", 584.0, 20.8, 20.0, 51.5, 30.0], ["Pumpkin seeds", "nuts_fats", 559.0, 30.2, 10.7, 49.1, 30.0], ["Hazelnuts", "nuts_fats", 628.0, 15.0, 16.7, 60.8, 30.0], ["Pistachios", "nuts_fats", 560.0, 20.2, 27.2, 45.3, 30.0], ["Coconut oil", "nuts_fats", 862.0, 0.0, 0.0, 100.0, 14.0], ["Almond butter", "nuts_fats", 614.0, 21.0, 19.0, 55.5, 32.0], ["Coffee with milk", "drinks", 20.0, 1.0, 1.7, 1.0, 250.0], ["Energy drink", "drinks", 45.0, 0.0, 11.0, 0.0, 250.0], ["Sports drink", "drinks", 26.0, 0.0, 6.4, 0.0, 500.0], ["Apple juice", "drinks", 46.0, 0.1, 11.4, 0.1, 250.0], ["Chocolate milk", "drinks", 83.0, 3.4, 10.4, 3.4, 250.0], ["Sandwich, chicken and salad (approx.)", "fast_food", 190.0, 12.0, 20.0, 6.5, 250.0], ["Hamburger, approx.", "fast_food", 254.0, 13.0, 25.0, 11.0, 200.0], ["Kebab in flatbread, approx.", "fast_food", 215.0, 12.0, 20.0, 9.0, 300.0], ["Pita with meat and fries (gyros), approx.", "fast_food", 240.0, 11.0, 25.0, 10.5, 350.0], ["Pastrmajlija, approx.", "fast_food", 270.0, 14.0, 24.0, 13.0, 250.0], ["Sarma (cabbage rolls), approx.", "fast_food", 130.0, 8.0, 9.0, 7.0, 250.0], ["Shopska salad, approx.", "vegetables", 70.0, 3.0, 4.0, 5.0, 250.0]];
export const FOOD_CATEGORIES = ["dairy_eggs", "drinks", "fast_food", "fish", "fruit", "grains", "legumes", "meat", "meat_fish", "nuts_fats", "snacks", "supplement", "sweets", "vegetables"];
