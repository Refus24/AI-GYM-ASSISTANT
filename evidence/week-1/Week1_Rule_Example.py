"""
Week 1 - the rule from the Project Canvas, as a few lines of Python (proof that the idea is checkable).
Canvas baseline: if every set reaches 8 reps -> add 2.5 kg, otherwise keep the weight.
"""
def next_weight(weight_kg, reps_per_set):
    if reps_per_set and min(reps_per_set) >= 8:
        return weight_kg + 2.5, "Every set reached 8 reps."
    return weight_kg, "Keep the weight until every set reaches 8 reps."

if __name__ == "__main__":
    print(next_weight(60, [8, 8, 8]))   # (62.5, 'Every set reached 8 reps.')
    print(next_weight(60, [8, 7, 8]))   # (60, 'Keep the weight until every set reaches 8 reps.')
