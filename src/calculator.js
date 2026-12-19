const KG_PER_HONDA_CIVIC = 1300;
const KG_PER_GOLDEN_RETRIEVER = 30;
const KG_PER_BANANA = 0.12;

// Order matters: the first match wins.
const PERSONALITY_RULES = [
  { pattern: /bench|chest fly|pec/i, title: 'Bench Press Baron', tagline: 'The bench is yours. The rest of the gym is just waiting.' },
  { pattern: /squat|leg press|lunge|calf/i, title: 'Quad Father', tagline: 'You never skip legs. Your legs may skip you.' },
  { pattern: /deadlift/i, title: 'Deadlift Goblin', tagline: 'You pick heavy things up and put them back down. Then repeat.' },
  { pattern: /curl/i, title: 'Bicep Enthusiast', tagline: 'One more curl. And one more. Okay, three more.' },
  { pattern: /row|pull|lat|chin/i, title: 'Back Architect', tagline: 'You build backs. And the occasional excuse to skip cardio.' },
  { pattern: /press|shoulder|raise|fly/i, title: 'Shoulder Surgeon', tagline: 'Precise work. Slightly illegal pump.' },
  { pattern: /run|treadmill|bike|elliptical|cardio/i, title: 'Cardio Criminal', tagline: 'Suspicious. Nobody likes cardio that much.' }
];

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function getSetWeight(set) {
  const weight = Number(set && set.weight_kg);
  const reps = Number(set && set.reps);
  if (!Number.isFinite(weight) || !Number.isFinite(reps)) return 0;
  if (weight < 0 || reps < 0) return 0;
  return weight * reps;
}

function getExerciseName(exercise) {
  const title = exercise && typeof exercise.title === 'string' ? exercise.title.trim() : '';
  return title || 'Unknown Exercise';
}

function pickPersonality(exerciseCounts) {
  const top = exerciseCounts[0];

  if (!top) {
    return {
      title: 'Professional Rest Day',
      tagline: 'Zero workouts so far. The couch is undefeated.',
      topExercise: null,
      topExerciseSets: 0,
    };
  }

  const rule = PERSONALITY_RULES.find((item) => item.pattern.test(top.name));
  return {
    title: rule ? rule.title : 'Certified Gym Rat',
    tagline: rule ? rule.tagline : 'No single obsession. Just a healthy love of lifting.',
    topExercise: top.name,
    topExerciseSets: top.sets,
  };
}

/**
 * Calculate stats from an array of Hevy-style workout objects.
 * Each workout has `exercises`, and each exercise has `title` and `sets`.
 * Each set may have `weight_kg` and `reps`.
 */
function calculateGymStats(workouts) {
  if (!Array.isArray(workouts)) {
    throw new TypeError('workouts must be an array');
  }

  let totalWeightKg = 0;
  let totalSets = 0;
  let totalReps = 0;

  // Map of lower-cased exercise name -> { name, sets }.
  const exerciseMap = new Map();

  for (const workout of workouts) {
    const exercises = workout && Array.isArray(workout.exercises) ? workout.exercises : [];

    for (const exercise of exercises) {
      const name = getExerciseName(exercise);
      const sets = Array.isArray(exercise && exercise.sets) ? exercise.sets : [];
      const key = name.toLowerCase();

      if (!exerciseMap.has(key)) {
        exerciseMap.set(key, { name, sets: 0 });
      }
      const entry = exerciseMap.get(key);

      for (const set of sets) {
        totalSets += 1;
        entry.sets += 1;

        const reps = Number(set && set.reps);
        if (Number.isFinite(reps) && reps > 0) {
          totalReps += reps;
        }

        totalWeightKg += getSetWeight(set);
      }
    }
  }

  const exerciseCounts = Array.from(exerciseMap.values()).sort(
    (a, b) => b.sets - a.sets || a.name.localeCompare(b.name)
  );

  return {
    workoutCount: workouts.length,
    totalSets,
    totalReps,
    totalWeightKg: round(totalWeightKg, 1),
    equivalents: {
      hondaCivics: round(totalWeightKg / KG_PER_HONDA_CIVIC, 2),
      goldenRetrievers: round(totalWeightKg / KG_PER_GOLDEN_RETRIEVER, 1),
      bananas: Math.round(totalWeightKg / KG_PER_BANANA),
    },
    personality: pickPersonality(exerciseCounts),
    topExercises: exerciseCounts.slice(0, 3),
  };
}

module.exports = {
  calculateGymStats,
  KG_PER_HONDA_CIVIC,
  KG_PER_GOLDEN_RETRIEVER,
  KG_PER_BANANA,
};
