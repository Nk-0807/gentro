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

const RARITY_ORDER = { COMMON: 0, UNCOMMON: 1, RARE: 2, LEGENDARY: 3 };

// How an exercise name maps to a body category. First match wins.
const CATEGORY_RULES = [
  {
    key: 'bodyweight',
    pattern: /push.?up|pull.?up|chin.?up|\bdips?\b|plank|crunch|sit.?up|burpee|hanging|mountain climber|jumping jack|bodyweight|glute bridge/i,
  },
  {
    key: 'legs',
    pattern: /squat|leg press|lunge|calf|leg extension|leg curl|hip thrust|glute|hamstring|quad|romanian/i,
  },
  {
    key: 'push',
    pattern: /bench|press|fly|flye|pec|tricep|lateral raise|shoulder|overhead/i,
  },
  {
    key: 'pull',
    pattern: /row|pulldown|pull|chin|deadlift|curl|shrug|face pull|back extension|lat /i,
  },
  { key: 'upper', pattern: /\bupper\b/i },
  { key: 'lower', pattern: /\blower\b/i },
  { key: 'cardio', pattern: /run|treadmill|bike|elliptical|cardio|rower|jump rope|stair|walk/i },
];

// Each pool has a test on the stats context and a list of title ideas.
const NICKNAME_POOLS = [
  {
    key: 'rest',
    test: (ctx) => ctx.workoutCount === 0 || ctx.totalSets === 0,
    items: [
      { title: 'Professional Rest Day', subtitle: 'Zero sets logged. The couch remains undefeated.', rarity: 'COMMON' },
      { title: "The Couch's MVP", subtitle: 'No workouts found. Recovery is still training, allegedly.', rarity: 'COMMON' },
      { title: 'Ghost of the Gym', subtitle: 'Membership active. Presence unconfirmed.', rarity: 'COMMON' },
      { title: 'Certified Deload Specialist', subtitle: 'Your body needed a break. Your log took one too.', rarity: 'COMMON' },
      { title: 'Benchwarmer Emeritus', subtitle: 'A lifetime of watching. Zero sets of doing.', rarity: 'COMMON' },
      { title: 'Loaded With Potential', subtitle: 'The weights are ready when you are.', rarity: 'COMMON' },
    ],
  },
  {
    key: 'starter',
    test: (ctx) =>
      ctx.totalSets > 0 && (ctx.workoutCount <= 2 || ctx.totalWeightKg < 3000),
    items: [
      { title: 'Fresh Meat With a Plan', subtitle: 'A few workouts in. The barbell is still deciding.', rarity: 'COMMON' },
      { title: 'Rookie With a Notebook', subtitle: 'Every set gets written down. Every rep gets counted.', rarity: 'COMMON' },
      { title: 'The Warm-Up Warrior', subtitle: 'Small numbers now. Big numbers later.', rarity: 'COMMON' },
      { title: "New Year's Resolution", subtitle: 'The gym bag is packed. The habit is forming.', rarity: 'COMMON' },
      { title: 'One Rep at a Time', subtitle: 'Early days, real effort.', rarity: 'COMMON' },
      { title: 'Pre-Rookie', subtitle: 'Technically no longer a beginner. Technically.', rarity: 'COMMON' },
    ],
  },
  {
    key: 'legendary',
    test: (ctx) => ctx.totalWeightKg >= 100000,
    items: [
      { title: 'Blueprint for a Landfill', subtitle: 'You lift in units that need an engineering review.', rarity: 'LEGENDARY' },
      { title: 'Mayor of Plate City', subtitle: 'The plates hold a meeting when you walk in.', rarity: 'LEGENDARY' },
      { title: 'Human Forklift', subtitle: 'Certified in three warehouses and one garage.', rarity: 'LEGENDARY' },
      { title: 'The Tonnage Truth', subtitle: 'Your warm-up has its own warm-up.', rarity: 'LEGENDARY' },
      { title: 'Iron Baron', subtitle: 'Your log reads like a shipping manifest.', rarity: 'LEGENDARY' },
    ],
  },
  {
    key: 'highVolume',
    test: (ctx) => ctx.totalWeightKg >= 25000,
    items: [
      { title: 'Freight Elevator', subtitle: 'People take the stairs when you are on the machine.', rarity: 'RARE' },
      { title: 'Load-Bearing Pillar', subtitle: 'The building code now includes your training log.', rarity: 'RARE' },
      { title: 'Certified Crane Operator', subtitle: 'No license required. Just a log full of plates.', rarity: 'UNCOMMON' },
      { title: 'Structural Hazard', subtitle: 'Your total weight has its own permit requirements.', rarity: 'RARE' },
      { title: 'Dump Truck in Human Form', subtitle: 'The scale reads your total and asks for a raise.', rarity: 'RARE' },
      { title: 'Plate Cartel Boss', subtitle: 'You do not move weights. You relocate them.', rarity: 'UNCOMMON' },
    ],
  },
  {
    key: 'legs',
    test: (ctx) => ctx.share('legs') >= 0.35,
    items: [
      { title: 'Quad Father', subtitle: 'Leg day is not a day. It is a lifestyle.', rarity: 'UNCOMMON' },
      { title: 'Squat Rack Sovereign', subtitle: 'The rack is yours. You have the chalk to prove it.', rarity: 'UNCOMMON' },
      { title: 'Leg Day Loyalist', subtitle: 'No skipped sessions. No excuses accepted.', rarity: 'UNCOMMON' },
      { title: 'Hamstring Historian', subtitle: 'You know exactly when the soreness arrives. To the hour.', rarity: 'COMMON' },
      { title: 'Calf Raise Connoisseur', subtitle: 'Small muscle. Big opinions.', rarity: 'COMMON' },
      { title: 'The Kneecap Whisperer', subtitle: 'Your knees have a direct line to your calendar.', rarity: 'UNCOMMON' },
    ],
  },
  {
    key: 'push',
    test: (ctx) => ctx.share('push') >= 0.35,
    items: [
      { title: 'Bench Press Baron', subtitle: 'The bench is yours. The rest of the gym is just waiting.', rarity: 'UNCOMMON' },
      { title: 'Push Day Prophet', subtitle: 'Chest, shoulders, triceps. The holy trinity of your week.', rarity: 'UNCOMMON' },
      { title: 'Shoulder Shelf', subtitle: 'Lateral raises until the T-shirts fit differently.', rarity: 'COMMON' },
      { title: 'Triceps With a Side of Person', subtitle: 'Arms first. Everything else is a supporting character.', rarity: 'COMMON' },
      { title: 'Overhead Optimist', subtitle: 'You press things up and expect them to stay.', rarity: 'UNCOMMON' },
    ],
  },
  {
    key: 'pull',
    test: (ctx) => ctx.share('pull') >= 0.35,
    items: [
      { title: 'Back Architect', subtitle: 'You build backs. And the occasional excuse to skip cardio.', rarity: 'UNCOMMON' },
      { title: 'Lat Pulldown Loyalist', subtitle: 'The cable stack knows your name and your grip.', rarity: 'COMMON' },
      { title: 'Row Boat Captain', subtitle: 'You pull heavy. You row steady.', rarity: 'COMMON' },
      { title: 'Deadlift Goblin', subtitle: 'You pick heavy things up and put them back down. Then repeat.', rarity: 'UNCOMMON' },
      { title: 'Grip Strength Gremlin', subtitle: 'Holding on is the whole personality.', rarity: 'COMMON' },
    ],
  },
  {
    key: 'upper',
    test: (ctx) => ctx.share('upper') >= 0.35,
    items: [
      { title: 'Upper Body Specialist', subtitle: 'The lower half has filed a complaint.', rarity: 'UNCOMMON' },
      { title: 'Mirror Muscle Curator', subtitle: 'Just the muscles you can see in a selfie.', rarity: 'UNCOMMON' },
      { title: 'All Upper, No Lower', subtitle: 'Leg day is a rumour you choose not to confirm.', rarity: 'UNCOMMON' },
    ],
  },
  {
    key: 'lower',
    test: (ctx) => ctx.share('lower') >= 0.35,
    items: [
      { title: 'Lower Body Loyalist', subtitle: 'The floor gets more attention than the mirror.', rarity: 'UNCOMMON' },
      { title: 'Posterior Chain Gang', subtitle: 'Hinge, drive, repeat.', rarity: 'COMMON' },
      { title: 'The Foundation', subtitle: 'Everything above is decorative.', rarity: 'UNCOMMON' },
    ],
  },
  {
    key: 'bodyweight',
    test: (ctx) =>
      ctx.share('bodyweight') >= 0.35 || (ctx.totalWeightKg === 0 && ctx.totalSets > 0),
    items: [
      { title: "Gravity's Personal Enemy", subtitle: 'No plates needed. Just you and the floor.', rarity: 'UNCOMMON' },
      { title: 'Bodyweight Bandit', subtitle: 'Zero kilograms added. All kilograms of effort.', rarity: 'COMMON' },
      { title: 'Pull-Up Purist', subtitle: 'The bar is the whole gym.', rarity: 'COMMON' },
      { title: 'No Iron, No Problem', subtitle: 'Your body is the barbell.', rarity: 'COMMON' },
      { title: 'Push-Up Philosopher', subtitle: 'Down is easy. Up has questions.', rarity: 'COMMON' },
    ],
  },
  {
    key: 'highReps',
    test: (ctx) => ctx.totalSets >= 50 || ctx.totalReps >= 400,
    items: [
      { title: 'Volume Dealer', subtitle: 'Sets stacked like plates. Reps counted like savings.', rarity: 'UNCOMMON' },
      { title: 'Repetition Menace', subtitle: 'One more set is a threat and a promise.', rarity: 'COMMON' },
      { title: 'The Repetition Machine', subtitle: 'Someone should check your counter for wear.', rarity: 'UNCOMMON' },
      { title: 'Set Counter 9000', subtitle: 'The log just keeps going.', rarity: 'COMMON' },
      { title: 'Ten More Reps', subtitle: 'Five more minutes is a lie you enjoy.', rarity: 'COMMON' },
    ],
  },
  {
    key: 'lowVolume',
    test: (ctx) =>
      ctx.workoutCount >= 1 &&
      ctx.workoutCount <= 3 &&
      ctx.totalWeightKg > 0 &&
      ctx.totalWeightKg < 10000,
    items: [
      { title: 'Minimalist With a Membership', subtitle: 'Few workouts, full intent.', rarity: 'COMMON' },
      { title: 'Three Sets and a Dream', subtitle: 'Short sessions. Long term plan.', rarity: 'COMMON' },
      { title: 'Efficiency Expert', subtitle: 'In and out. No small talk. Some lifting.', rarity: 'COMMON' },
      { title: 'Lightweight Legend', subtitle: 'The numbers are small. The attitude is not.', rarity: 'COMMON' },
    ],
  },
  {
    key: 'general',
    test: (ctx) => ctx.totalSets > 0,
    items: [
      { title: 'Certified Gym Rat', subtitle: 'No single obsession. Just a healthy love of lifting.', rarity: 'COMMON' },
      { title: 'Iron Enthusiast', subtitle: 'The gym is a habit, not a phase.', rarity: 'COMMON' },
      { title: 'Barbell Believer', subtitle: 'Steel does not lie.', rarity: 'COMMON' },
      { title: 'Plate Collector', subtitle: 'They see plates. You see a plan.', rarity: 'COMMON' },
      { title: 'Regular at the Rack', subtitle: 'Same corner. Same effort. More weight.', rarity: 'COMMON' },
    ],
  },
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

function classifyExercise(name, sets) {
  const hasSets = Array.isArray(sets) && sets.length > 0;
  const hasAddedWeight = hasSets && sets.some((set) => Number(set && set.weight_kg) > 0);

  // Any exercise with no added weight counts as bodyweight work.
  if (hasSets && !hasAddedWeight) return 'bodyweight';

  const rule = CATEGORY_RULES.find((item) => item.pattern.test(name));
  return rule ? rule.key : 'other';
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

function maxRarity(a, b) {
  return (RARITY_ORDER[a] || 0) >= (RARITY_ORDER[b] || 0) ? a : b;
}

function getOverallRarity({ workoutCount, totalWeightKg, totalSets }) {
  if (totalWeightKg >= 100000 || (workoutCount >= 15 && totalSets >= 150)) return 'LEGENDARY';
  if (totalWeightKg >= 40000 || (workoutCount >= 10 && totalSets >= 100)) return 'RARE';
  if (totalWeightKg >= 8000 || workoutCount >= 4) return 'UNCOMMON';
  return 'COMMON';
}

function buildNicknamePool({ overall, setsByCategory, topExercises }) {
  const { workoutCount, totalWeightKg, totalSets, totalReps } = overall;
  const safeTotalSets = totalSets > 0 ? totalSets : 0;

  const ctx = {
    workoutCount,
    totalWeightKg,
    totalSets,
    totalReps,
    share: (key) => (safeTotalSets > 0 ? (setsByCategory[key] || 0) / safeTotalSets : 0),
  };

  const overallRarity = getOverallRarity(overall);
  const seen = new Set();
  const pool = [];

  for (const group of NICKNAME_POOLS) {
    if (!group.test(ctx)) continue;

    for (const item of group.items) {
      if (seen.has(item.title)) continue;
      seen.add(item.title);
      pool.push({
        title: item.title,
        subtitle: item.subtitle,
        rarity: maxRarity(item.rarity || overallRarity, overallRarity),
      });
    }
  }

  if (pool.length === 0) {
    pool.push({
      title: 'Certified Gym Rat',
      subtitle: 'No single obsession. Just a healthy love of lifting.',
      rarity: overallRarity,
    });
  }

  return pool;
}

function buildPersonality({ overall, setsByCategory, topExercises }) {
  const top = topExercises[0] || null;
  const pool = buildNicknamePool({ overall, setsByCategory, topExercises });
  const chosen = pool[crypto.randomInt(pool.length)];

  return {
    title: chosen.title,
    subtitle: chosen.subtitle,
    // Kept so older code that reads `tagline` still works.
    tagline: chosen.subtitle,
    rarity: chosen.rarity,
    topExercise: top ? top.name : null,
    topExerciseSets: top ? top.sets : 0,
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
  const setsByCategory = {};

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

      const category = classifyExercise(name, sets);

      for (const set of sets) {
        addSet(overallAcc, set);
        addSet(monthAcc, set);
        addSet(entry.acc, set);
        setsByCategory[category] = (setsByCategory[category] || 0) + 1;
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
    personality: buildPersonality({ overall, setsByCategory, topExercises }),
    topExercises,

    // Level breakdowns.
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
