const crypto = require('crypto');

// Weight of each comparer in kg. Order is used for display.
const COMPARERS = [
  { id: 'bananas', name: 'Bananas', kgEach: 0.12 },
  { id: 'laptops', name: 'Laptops', kgEach: 1.5 },
  { id: 'dollarBills', name: 'Dollar bills ($1 each)', kgEach: 0.00001 },
  { id: 'labradors', name: 'Labradors / Golden Retrievers', kgEach: 30 },
  { id: 'hondaCivics', name: 'Honda Civics', kgEach: 1300 },
  { id: 'africanElephants', name: 'African Elephants', kgEach: 6000 },
  { id: 'cityBuses', name: 'City Buses', kgEach: 12000 },
  { id: 'blueWhales', name: 'Blue Whales', kgEach: 140000 },
  { id: 'eiffelTowers', name: 'Eiffel Towers', kgEach: 10100000 },
];

// Older exports, kept so existing code still works.
const KG_PER_HONDA_CIVIC = 1300;
const KG_PER_GOLDEN_RETRIEVER = 30;
const KG_PER_BANANA = 0.12;

// Exercise name to primary muscle group. First match wins, so specific lifts
// (leg curl, Romanian deadlift) sit above general words (curl, deadlift).
const MUSCLE_RULES = [
  { key: 'calves', label: 'Calves', pattern: /calf|calves|tibialis/i },
  {
    key: 'quads',
    label: 'Quads',
    pattern: /squat|leg press|lunge|leg extension|step.?up|hack|quad|pistol/i,
  },
  {
    key: 'hamstrings',
    label: 'Hamstrings',
    pattern: /romanian|\brdl\b|leg curl|hamstring|good morning|nordic/i,
  },
  {
    key: 'glutes',
    label: 'Glutes',
    pattern: /hip thrust|glute|kickback|abduction|glute bridge/i,
  },
  { key: 'chest', label: 'Chest', pattern: /bench|chest|fly|flye|pec|push.?up|\bdips?\b/i },
  {
    key: 'back',
    label: 'Back',
    pattern:
      /row\b|rows\b|pulldown|pull.?up|chin.?up|pullover|shrug|deadlift|face pull|\blat\b|back extension|hyperextension/i,
  },
  {
    key: 'shoulders',
    label: 'Shoulders',
    pattern:
      /overhead|shoulder|military|lateral raise|front raise|rear delt|arnold|landmine|upright row/i,
  },
  { key: 'biceps', label: 'Biceps', pattern: /bicep|curl|preacher|hammer/i },
  { key: 'triceps', label: 'Triceps', pattern: /tricep|pushdown|skull|overhead extension/i },
  {
    key: 'core',
    label: 'Core',
    pattern: /plank|crunch|sit.?up|\babs?\b|core|russian twist|leg raise|hollow|mountain climber|oblique/i,
  },
  {
    key: 'cardio',
    label: 'Conditioning',
    pattern: /run|jog|sprint|treadmill|bike|cycle|elliptical|cardio|rower|rowing|\berg\b|jump rope|stair|walk|burpee/i,
  },
];

const OTHER_MUSCLE = { key: 'other', label: 'Full Body' };
const MUSCLE_LABELS = MUSCLE_RULES.reduce((map, rule) => {
  map[rule.key] = rule.label;
  return map;
}, { other: OTHER_MUSCLE.label });

// Second title part: a role tied to the top muscle group.
const MUSCLE_TITLE_NOUNS = ['Specialist', 'Loyalist', 'Foreman', 'Regular', 'Crew', 'Department'];

// Third title part: short tags with a real data test and a matching detail line.
const TITLE_TAGS = [
  {
    label: 'Freight-Class Tonnage',
    test: (ctx) => ctx.totalWeightKg >= 100000,
    detail: (ctx) => `${formatNumber(ctx.totalWeightKg, 1)} kg moved. That is a shipping manifest.`,
  },
  {
    label: 'Tonnage Heavyweight',
    test: (ctx) => ctx.totalWeightKg >= 40000,
    detail: (ctx) =>
      `${formatNumber(ctx.totalWeightKg, 1)} kg moved across ${ctx.workoutCount} workouts.`,
  },
  {
    label: 'Volume Menace',
    test: (ctx) => ctx.totalWeightKg >= 25000,
    detail: (ctx) => `${formatNumber(ctx.totalWeightKg, 1)} kg moved. The plates noticed.`,
  },
  {
    label: 'Volume Builder',
    test: (ctx) => ctx.totalWeightKg >= 8000,
    detail: (ctx) => `${formatNumber(ctx.totalWeightKg, 1)} kg moved. The base is growing.`,
  },
  {
    label: 'Two-Plate Club',
    test: (ctx) => ctx.topLiftKg >= 200,
    detail: (ctx) => `Top single: ${formatNumber(ctx.topLiftKg, 1)} kg.`,
  },
  {
    label: 'Heavy Single Owner',
    test: (ctx) => ctx.topLiftKg >= 140,
    detail: (ctx) => `Top single: ${formatNumber(ctx.topLiftKg, 1)} kg.`,
  },
  {
    label: 'Big Plate Regular',
    test: (ctx) => ctx.topLiftKg >= 100,
    detail: (ctx) => `Top single: ${formatNumber(ctx.topLiftKg, 1)} kg.`,
  },
  {
    label: 'Loading Zone Regular',
    test: (ctx) => ctx.topLiftKg >= 60,
    detail: (ctx) => `Top single: ${formatNumber(ctx.topLiftKg, 1)} kg.`,
  },
  {
    label: 'Calendar Enforcer',
    test: (ctx) => ctx.workoutCount >= 20,
    detail: (ctx) => `${ctx.workoutCount} workouts logged. The calendar has no excuses.`,
  },
  {
    label: 'Consistency Machine',
    test: (ctx) => ctx.workoutCount >= 10,
    detail: (ctx) => `${ctx.workoutCount} workouts logged. Showing up is the habit.`,
  },
  {
    label: 'Weekly Grinder',
    test: (ctx) => ctx.workoutCount >= 5,
    detail: (ctx) => `${ctx.workoutCount} workouts logged. The routine is holding.`,
  },
  {
    label: 'Habit Builder',
    test: (ctx) => ctx.workoutCount >= 3,
    detail: (ctx) => `${ctx.workoutCount} workouts logged. The pattern is forming.`,
  },
  {
    label: 'Early Days',
    test: (ctx) => ctx.workoutCount >= 1 && ctx.workoutCount <= 2,
    detail: (ctx) =>
      `${ctx.workoutCount} ${ctx.workoutCount === 1 ? 'workout' : 'workouts'} logged. The bar is still deciding.`,
  },
  {
    label: 'Set Collector',
    test: (ctx) => ctx.totalSets >= 120,
    detail: (ctx) => `${ctx.totalSets} sets logged. You never leave a set behind.`,
  },
  {
    label: 'Set Stacker',
    test: (ctx) => ctx.totalSets >= 50,
    detail: (ctx) => `${ctx.totalSets} sets logged. The stack keeps growing.`,
  },
  {
    label: 'Rep Counter',
    test: (ctx) => ctx.totalSets >= 20,
    detail: (ctx) => `${ctx.totalSets} sets and ${ctx.totalReps} reps logged.`,
  },
  {
    label: 'High-Rep Grinder',
    test: (ctx) => ctx.totalSets > 0 && ctx.repsPerSet >= 12,
    detail: (ctx) => `${formatNumber(ctx.repsPerSet, 1)} reps per set on average.`,
  },
  {
    label: 'Low-Rep Heavy',
    test: (ctx) => ctx.totalSets > 0 && ctx.repsPerSet > 0 && ctx.repsPerSet <= 6,
    detail: (ctx) =>
      `${formatNumber(ctx.repsPerSet, 1)} reps per set on average. Short and heavy.`,
  },
  {
    label: 'Session Grinder',
    test: (ctx) => ctx.workoutCount > 0 && ctx.setsPerWorkout >= 15,
    detail: (ctx) => `${formatNumber(ctx.setsPerWorkout, 1)} sets per workout on average.`,
  },
  {
    label: 'Routine Builder',
    test: (ctx) => ctx.workoutCount >= 5,
    detail: (ctx) => `${ctx.workoutCount} workouts logged. The plan is simple: go again.`,
  },
];

const BODYWEIGHT_TAGS = [
  {
    label: 'Bodyweight Grinder',
    detail: (ctx) => `${ctx.totalSets} sets and ${ctx.totalReps} reps. Zero kilograms added.`,
  },
  {
    label: 'No Plates Needed',
    detail: (ctx) => `Top set: bodyweight. Total load: ${ctx.totalSets} sets of you.`,
  },
  {
    label: 'Bar-Hanger',
    detail: () => 'The bar and the floor are the whole gym.',
  },
  {
    label: 'Floor General',
    detail: (ctx) => `${ctx.totalReps} reps logged without touching a plate.`,
  },
  {
    label: 'Zero-Kilo Menace',
    detail: () => '0 kg on the bar. Full effort on the log.',
  },
];

const REST_TAGS = [
  { label: 'Zero Sets Logged', detail: () => 'No workouts yet. The card is on standby.' },
  { label: 'Recovery Mode', detail: () => 'Rest is part of the plan. Log a workout to build the card.' },
  { label: 'Couch Maintainer', detail: () => 'The log is empty. The bar will wait.' },
  { label: 'Starting Line', detail: () => 'One workout is all it takes to start the count.' },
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

function formatNumber(value, maxDecimals) {
  return Number(value).toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  });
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

// Short name for titles: drop the equipment note at the end.
function getExerciseLabel(name) {
  const short = String(name || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  return short || 'Unknown Exercise';
}

function getMonthKey(workout) {
  const raw = workout && workout.start_time;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Unknown';
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// Newest valid month first. "Unknown" dates always go last.
function compareMonthsDesc(a, b) {
  if (a === 'Unknown' && b === 'Unknown') return 0;
  if (a === 'Unknown') return 1;
  if (b === 'Unknown') return -1;
  return b.localeCompare(a);
}

function createAccumulator() {
  return { weightKg: 0, sets: 0, reps: 0, topWeightKg: 0 };
}

function addSet(acc, set) {
  acc.sets += 1;

  const reps = Number(set && set.reps);
  if (Number.isFinite(reps) && reps > 0) {
    acc.reps += reps;
  }

  // Heaviest single set. Bodyweight (0 kg) and missing weights stay at 0.
  const weight = Number(set && set.weight_kg);
  if (Number.isFinite(weight) && weight > acc.topWeightKg) {
    acc.topWeightKg = weight;
  }

  acc.weightKg += getSetWeight(set);
}

function classifyMuscle(name) {
  const rule = MUSCLE_RULES.find((item) => item.pattern.test(name));
  return rule || OTHER_MUSCLE;
}

function buildComparers(totalWeightKg) {
  const safeKg = Number.isFinite(totalWeightKg) && totalWeightKg > 0 ? totalWeightKg : 0;

  return COMPARERS.map((item) => ({
    id: item.id,
    name: item.name,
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
    topWeightKg: round(acc.topWeightKg, 2),
    comparers,
    equivalents: buildEquivalents(comparers),
  };
}

function getOverallRarity({ workoutCount, totalWeightKg, totalSets }) {
  if (totalWeightKg >= 100000 || (workoutCount >= 15 && totalSets >= 150)) return 'LEGENDARY';
  if (totalWeightKg >= 40000 || (workoutCount >= 10 && totalSets >= 100)) return 'RARE';
  if (totalWeightKg >= 8000 || workoutCount >= 4) return 'UNCOMMON';
  return 'COMMON';
}

function getMilestoneBadge({ overall, topLiftKg }) {
  const { workoutCount, totalWeightKg, totalSets } = overall;

  if (workoutCount === 0 || totalSets === 0) return 'REST DAY CERTIFIED';
  if (totalWeightKg >= 100000) return 'TOP 1% TONNAGE';
  if (totalWeightKg >= 40000) return 'TOP 5% TONNAGE';
  if (topLiftKg >= 200) return 'TOP 1% SINGLE LIFT';
  if (totalWeightKg >= 25000) return 'TOP 10% TONNAGE';
  if (topLiftKg >= 140) return 'TOP 5% SINGLE LIFT';
  if (totalWeightKg === 0) return 'BODYWEIGHT DIVISION';
  if (workoutCount >= 20) return 'TOP 5% CONSISTENCY';
  if (topLiftKg >= 100) return 'TOP 10% SINGLE LIFT';
  if (workoutCount >= 10) return 'TOP 10% CONSISTENCY';
  if (totalWeightKg >= 8000) return 'TOP 25% TONNAGE';
  return 'BUILDING PHASE';
}

function getTitleTags(ctx) {
  if (ctx.totalSets === 0) return REST_TAGS;

  // Bodyweight-only logs use tags about reps and zero added load.
  if (ctx.totalWeightKg === 0) return BODYWEIGHT_TAGS;

  const tags = TITLE_TAGS.filter((tag) => tag.test(ctx));

  // Sparse logs may only match one tag. Add a plain grounded fallback.
  if (tags.length < 2) {
    tags.push({
      label: ctx.workoutCount >= 2 ? 'Log Keeper' : 'Log Starter',
      detail: (c) => `${c.workoutCount} ${c.workoutCount === 1 ? 'workout' : 'workouts'} on the board.`,
    });
  }
  return tags;
}

// Build a pool of three-part titles:
//   top exercise · top muscle role · pattern tag
function buildNicknamePool({ overall, topExercises, topMuscle }) {
  const overallRarity = getOverallRarity(overall);
  const hasSets = overall.totalSets > 0;
  const top = topExercises[0] || null;

  const ctx = {
    workoutCount: overall.workoutCount,
    totalSets: overall.totalSets,
    totalReps: overall.totalReps,
    totalWeightKg: overall.totalWeightKg,
    topLiftKg: overall.topWeightKg || 0,
    repsPerSet: overall.totalSets > 0 ? overall.totalReps / overall.totalSets : 0,
    setsPerWorkout:
      overall.workoutCount > 0 ? overall.totalSets / overall.workoutCount : 0,
  };

  const exercisePart = hasSets && top ? getExerciseLabel(top.name) : 'Rest Day';
  const muscleLabel = hasSets && topMuscle ? topMuscle.label : 'Recovery';
  const muscleShare = hasSets && topMuscle ? Math.round(topMuscle.share * 100) : 0;
  const topSets = top ? top.sets : 0;

  const tags = getTitleTags(ctx);
  const seen = new Set();
  const pool = [];

  let baseSentence;
  if (!hasSets) {
    baseSentence = 'No sets logged yet. The card is in recovery mode.';
  } else if (overall.totalWeightKg === 0) {
    baseSentence = `${exercisePart} leads with ${topSets} ${topSets === 1 ? 'set' : 'sets'}. ${muscleLabel} takes ${muscleShare}% of your logged sets. No added weight.`;
  } else {
    baseSentence = `${exercisePart} leads with ${topSets} ${topSets === 1 ? 'set' : 'sets'}. ${muscleLabel} takes ${muscleShare}% of your logged sets.`;
  }

  for (const tag of tags) {
    const tagDetail = tag.detail(ctx);
    for (const noun of MUSCLE_TITLE_NOUNS) {
      const parts = {
        exercise: exercisePart,
        muscle: `${muscleLabel} ${noun}`,
        tag: tag.label,
      };
      const title = `${parts.exercise} · ${parts.muscle} · ${parts.tag}`;
      if (seen.has(title)) continue;
      seen.add(title);
      pool.push({
        title,
        subtitle: `${baseSentence} ${tagDetail}`,
        rarity: overallRarity,
        parts,
      });
    }
  }

  return pool;
}

function buildPersonality({ overall, topExercises, topMuscle }) {
  const top = topExercises[0] || null;
  const pool = buildNicknamePool({ overall, topExercises, topMuscle });
  const chosen = pool[crypto.randomInt(pool.length)];

  return {
    title: chosen.title,
    subtitle: chosen.subtitle,
    // Kept so older code that reads `tagline` still works.
    tagline: chosen.subtitle,
    rarity: chosen.rarity,
    badge: getMilestoneBadge({ overall, topLiftKg: overall.topWeightKg || 0 }),
    topExercise: top ? top.name : null,
    topExerciseSets: top ? top.sets : 0,
    topMuscle: topMuscle ? topMuscle.label : null,
    titleParts: chosen.parts,
    pool,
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
  const exerciseMonthAccs = new Map();
  const setsByMuscle = {};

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

    if (!exerciseMonthAccs.has(monthKey)) {
      exerciseMonthAccs.set(monthKey, new Map());
    }
    const monthExercises = exerciseMonthAccs.get(monthKey);

    for (const exercise of exercises) {
      const name = getExerciseName(exercise);
      const key = name.toLowerCase();
      const sets = Array.isArray(exercise && exercise.sets) ? exercise.sets : [];

      // An exercise with no sets adds no data. Skip it so empty rows do not appear.
      if (sets.length === 0) continue;

      if (!exerciseAccs.has(key)) {
        exerciseAccs.set(key, {
          name,
          acc: createAccumulator(),
          workouts: 0,
          lastWorkoutIndex: -1,
          months: new Map(),
        });
      }
      const entry = exerciseAccs.get(key);

      if (entry.lastWorkoutIndex !== workoutIndex) {
        entry.workouts += 1;
        entry.lastWorkoutIndex = workoutIndex;
      }

      // Same exercise inside the same month. Used for the time filter.
      if (!entry.months.has(monthKey)) {
        entry.months.set(monthKey, {
          acc: createAccumulator(),
          workouts: 0,
          lastWorkoutIndex: -1,
        });
      }
      const entryMonth = entry.months.get(monthKey);
      if (entryMonth.lastWorkoutIndex !== workoutIndex) {
        entryMonth.workouts += 1;
        entryMonth.lastWorkoutIndex = workoutIndex;
      }

      if (!monthExercises.has(key)) {
        monthExercises.set(key, {
          name,
          acc: createAccumulator(),
          workouts: 0,
          lastWorkoutIndex: -1,
        });
      }
      const monthEntry = monthExercises.get(key);
      if (monthEntry.lastWorkoutIndex !== workoutIndex) {
        monthEntry.workouts += 1;
        monthEntry.lastWorkoutIndex = workoutIndex;
      }

      const muscle = classifyMuscle(name);

      for (const set of sets) {
        addSet(overallAcc, set);
        addSet(monthAcc, set);
        addSet(entry.acc, set);
        addSet(entryMonth.acc, set);
        addSet(monthEntry.acc, set);
        setsByMuscle[muscle.key] = (setsByMuscle[muscle.key] || 0) + 1;
      }
    }

    workoutIndex += 1;
  }

  function summarizeMonthSession(month, monthEntry) {
    return {
      month,
      workoutCount: monthEntry.workouts,
      totalWeightKg: round(monthEntry.acc.weightKg, 1),
      totalSets: monthEntry.acc.sets,
      totalReps: monthEntry.acc.reps,
      topWeightKg: round(monthEntry.acc.topWeightKg, 2),
    };
  }

  function sortExercises(list) {
    return list.sort(
      (a, b) =>
        b.totalWeightKg - a.totalWeightKg ||
        b.totalSets - a.totalSets ||
        a.name.localeCompare(b.name)
    );
  }

  const overall = summarize(overallAcc, workouts.length);

  const monthly = Array.from(monthAccs.entries())
    .map(([month, acc]) => ({ month, ...summarize(acc, monthWorkouts.get(month) || 0) }))
    .sort((a, b) => compareMonthsDesc(a.month, b.month));

  // Newest month that has a real date. "Unknown" never counts.
  const latestMonth = monthly.find((item) => item.month !== 'Unknown')?.month || null;

  const perExercise = sortExercises(
    Array.from(exerciseAccs.values()).map((entry) => ({
      name: entry.name,
      ...summarize(entry.acc, entry.workouts),
      sessions: Array.from(entry.months.entries())
        .map(([month, monthEntry]) => summarizeMonthSession(month, monthEntry))
        .sort((a, b) => compareMonthsDesc(a.month, b.month)),
    }))
  );

  // Exercise lists grouped by month. Used by the "This Month" filter.
  const perExerciseMonthly = {};
  for (const [month, monthExercises] of exerciseMonthAccs.entries()) {
    perExerciseMonthly[month] = sortExercises(
      Array.from(monthExercises.values()).map((entry) => ({
        name: entry.name,
        ...summarize(entry.acc, entry.workouts),
        sessions: [summarizeMonthSession(month, entry)],
      }))
    );
  }

  // Most-trained muscle group, by set count. Ties follow the rule order.
  let topMuscle = null;
  const muscleKeys = [...MUSCLE_RULES.map((rule) => rule.key), OTHER_MUSCLE.key];
  for (const key of muscleKeys) {
    const sets = setsByMuscle[key] || 0;
    if (sets <= 0) continue;
    if (!topMuscle || sets > topMuscle.sets) {
      topMuscle = {
        key,
        label: MUSCLE_LABELS[key] || OTHER_MUSCLE.label,
        sets,
        share: overall.totalSets > 0 ? sets / overall.totalSets : 0,
      };
    }
  }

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
    personality: buildPersonality({ overall, topExercises, topMuscle }),
    topExercises,
    topMuscle,

    // Level breakdowns.
    overall,
    monthly,
    perExercise,
    perExerciseMonthly,
    latestMonth,
  };
}

module.exports = {
  calculateGymStats,
  COMPARERS,
  KG_PER_HONDA_CIVIC,
  KG_PER_GOLDEN_RETRIEVER,
  KG_PER_BANANA,
};
