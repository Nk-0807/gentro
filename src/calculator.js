// Weight of each comparer in kg. Order is used for display.
const COMPARERS = [
  { id: 'bananas', name: 'Bananas', emoji: '🍌', kgEach: 0.12 },
  { id: 'laptops', name: 'Laptops', emoji: '💻', kgEach: 1.5 },
  { id: 'dollarBills', name: 'Dollar bills ($1 each)', emoji: '💵', kgEach: 0.00001 },
  { id: 'labradors', name: 'Labradors / Golden Retrievers', emoji: '🐕', kgEach: 30 },
  { id: 'hondaCivics', name: 'Honda Civics', emoji: '🚗', kgEach: 1300 },
  { id: 'africanElephants', name: 'African Elephants', emoji: '🐘', kgEach: 6000 },
  { id: 'cityBuses', name: 'City Buses', emoji: '🚌', kgEach: 12000 },
  { id: 'blueWhales', name: 'Blue Whales', emoji: '🐋', kgEach: 140000 },
  { id: 'eiffelTowers', name: 'Eiffel Towers', emoji: '🗼', kgEach: 10100000 },
];

// Older exports, kept so existing code still works.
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
  { pattern: /run|treadmill|bike|elliptical|cardio/i, title: 'Cardio Criminal', tagline: 'Suspicious. Nobody likes cardio that much.' },
];

function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// Keep 4 significant digits to avoid float noise in small counts (for example Eiffel Towers).
function roundCount(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Number(value.toPrecision(4));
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

function getMonthKey(workout) {
  const raw = workout && workout.start_time;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Unknown';
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function createAccumulator() {
  return { weightKg: 0, sets: 0, reps: 0 };
}

function addSet(acc, set) {
  acc.sets += 1;

  const reps = Number(set && set.reps);
  if (Number.isFinite(reps) && reps > 0) {
    acc.reps += reps;
  }

  acc.weightKg += getSetWeight(set);
}

function buildComparers(totalWeightKg) {
  const safeKg = Number.isFinite(totalWeightKg) && totalWeightKg > 0 ? totalWeightKg : 0;

  return COMPARERS.map((item) => ({
    id: item.id,
    name: item.name,
    emoji: item.emoji,
    kgEach: item.kgEach,
    count: roundCount(safeKg / item.kgEach),
  }));
}

function buildEquivalents(comparers) {
  const map = {};
  for (const item of comparers) {
    map[item.id] = item.count;
  }
  // Older name for Labradors / Golden Retrievers.
  map.goldenRetrievers = map.labradors;
  return map;
}

function summarize(acc, workoutCount) {
  const totalWeightKg = round(acc.weightKg, 1);
  const comparers = buildComparers(acc.weightKg);

  return {
    workoutCount,
    totalSets: acc.sets,
    totalReps: acc.reps,
    totalWeightKg,
    comparers,
    equivalents: buildEquivalents(comparers),
  };
}

function pickPersonality(topExercises) {
  const top = topExercises[0];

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
 * Each workout has `start_time` and `exercises`.
 * Each exercise has `title` and `sets`. Each set may have `weight_kg` and `reps`.
 */
function calculateGymStats(workouts) {
  if (!Array.isArray(workouts)) {
    throw new TypeError('workouts must be an array');
  }

  const overallAcc = createAccumulator();
  const monthAccs = new Map();
  const monthWorkouts = new Map();
  const exerciseAccs = new Map();

  let workoutIndex = 0;

  for (const workout of workouts) {
    const exercises = workout && Array.isArray(workout.exercises) ? workout.exercises : [];
    const monthKey = getMonthKey(workout);

    if (!monthAccs.has(monthKey)) {
      monthAccs.set(monthKey, createAccumulator());
      monthWorkouts.set(monthKey, 0);
    }
    monthWorkouts.set(monthKey, monthWorkouts.get(monthKey) + 1);
    const monthAcc = monthAccs.get(monthKey);

    for (const exercise of exercises) {
      const name = getExerciseName(exercise);
      const key = name.toLowerCase();
      const sets = Array.isArray(exercise && exercise.sets) ? exercise.sets : [];

      if (!exerciseAccs.has(key)) {
        exerciseAccs.set(key, {
          name,
          acc: createAccumulator(),
          workouts: 0,
          lastWorkoutIndex: -1,
        });
      }
      const entry = exerciseAccs.get(key);

      if (entry.lastWorkoutIndex !== workoutIndex) {
        entry.workouts += 1;
        entry.lastWorkoutIndex = workoutIndex;
      }

      for (const set of sets) {
        addSet(overallAcc, set);
        addSet(monthAcc, set);
        addSet(entry.acc, set);
      }
    }

    workoutIndex += 1;
  }

  const overall = summarize(overallAcc, workouts.length);

  const monthly = Array.from(monthAccs.entries())
    .map(([month, acc]) => ({ month, ...summarize(acc, monthWorkouts.get(month) || 0) }))
    .sort((a, b) => b.month.localeCompare(a.month));

  const perExercise = Array.from(exerciseAccs.values())
    .map((entry) => ({ name: entry.name, ...summarize(entry.acc, entry.workouts) }))
    .sort(
      (a, b) =>
        b.totalWeightKg - a.totalWeightKg ||
        b.totalSets - a.totalSets ||
        a.name.localeCompare(b.name)
    );

  const topExercises = perExercise
    .slice()
    .sort((a, b) => b.totalSets - a.totalSets || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((item) => ({ name: item.name, sets: item.totalSets }));

  return {
    // Top-level fields kept for older UI code.
    workoutCount: overall.workoutCount,
    totalSets: overall.totalSets,
    totalReps: overall.totalReps,
    totalWeightKg: overall.totalWeightKg,
    equivalents: overall.equivalents,
    comparers: overall.comparers,
    personality: pickPersonality(topExercises),
    topExercises,

    // New levels.
    overall,
    monthly,
    perExercise,
  };
}

module.exports = {
  calculateGymStats,
  COMPARERS,
  KG_PER_HONDA_CIVIC,
  KG_PER_GOLDEN_RETRIEVER,
  KG_PER_BANANA,
};
