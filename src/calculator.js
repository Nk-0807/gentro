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

// One-word muscle cue for fun muscle-anchor titles (for example Chest).
const MUSCLE_HUMOR_WORDS = {
  chest: 'Chest',
  back: 'Back',
  quads: 'Quad',
  hamstrings: 'Hamstring',
  glutes: 'Glute',
  calves: 'Calf',
  shoulders: 'Shoulder',
  biceps: 'Bicep',
  triceps: 'Tricep',
  core: 'Core',
  cardio: 'Cardio',
  other: 'Iron',
};

// Day-style word for muscle templates (Leg Day, Back Day, Arm Day).
const MUSCLE_DAY_WORDS = {
  chest: 'Chest',
  back: 'Back',
  quads: 'Leg',
  hamstrings: 'Leg',
  glutes: 'Leg',
  calves: 'Leg',
  shoulders: 'Shoulder',
  biceps: 'Arm',
  triceps: 'Arm',
  core: 'Core',
  cardio: 'Cardio',
  other: 'Body',
};

// Original 12-step muscle milestone ladder, ending at Top 0.1%.
// Thresholds are logged set counts for the selected muscle.
const MUSCLE_LADDER = [
  { step: 'Base 1', sets: 0 },
  { step: 'Base 2', sets: 4 },
  { step: 'Base 3', sets: 10 },
  { step: 'Iron 1', sets: 20 },
  { step: 'Iron 2', sets: 35 },
  { step: 'Iron 3', sets: 55 },
  { step: 'Steel 1', sets: 80 },
  { step: 'Steel 2', sets: 115 },
  { step: 'Steel 3', sets: 160 },
  { step: 'Apex 1', sets: 215 },
  { step: 'Apex 2', sets: 285 },
  { step: 'Apex 3', sets: 370, tag: 'Top 0.1%' },
];

// 10-tier rank ladder. Time and weight move the rank up. Tiers 6-10 use a
// bodyweight ratio when bodyweight is known, then fall back to top lift and
// total volume thresholds. No emojis.
const RANK_TIERS = [
  {
    tier: 1,
    name: 'Discord Mod',
    tag: '',
    criteria: '0 workouts or 30+ days inactive',
  },
  {
    tier: 2,
    name: 'Rest Day Is A Workout',
    tag: '',
    criteria: '1-2 workouts per month',
  },
  {
    tier: 3,
    name: 'Annual Donation',
    tag: '',
    criteria: 'About 1 workout per week, under 1 month',
  },
  {
    tier: 4,
    name: 'Just Furniture',
    tag: '',
    criteria: '2 workouts per week, 1-2 months, beginner weights',
  },
  {
    tier: 5,
    name: 'Getting There',
    tag: '',
    criteria: '2-3 workouts per week, 2-3 month streak',
  },
  {
    tier: 6,
    name: 'Barbell Tourist',
    tag: 'Top 40%',
    criteria: '3+ months plus 0.75x bodyweight compound lifts',
  },
  {
    tier: 7,
    name: 'Big Boy',
    tag: 'Top 25%',
    criteria: '1.0x-1.25x bodyweight compound lifts',
  },
  {
    tier: 8,
    name: 'Safety Hazard',
    tag: 'Top 10%',
    criteria: '1.25x-1.5x bodyweight compound lifts',
  },
  {
    tier: 9,
    name: 'Beast',
    tag: 'Top 5%',
    criteria: '1.5x-1.75x bodyweight compound lifts',
  },
  {
    tier: 10,
    name: 'Chief Lifting Officer',
    tag: 'Top 1%',
    criteria: '2.0x+ bodyweight compound lifts or verified PRs',
  },
];

// Lifts that count for the bodyweight strength ratio.
const COMPOUND_PATTERN =
  /\b(bench|squat|deadlift|overhead press|military press|incline dumbbell press|incline press|dumbbell press|row|pulldown|pull.?up|chin.?up|lunge|dip)\b/i;

function isCompoundExercise(name) {
  return COMPOUND_PATTERN.test(String(name || ''));
}

// Exercise title endings and their Criticize and Motivate one-liners.
// Each ending keeps the nickname at exactly three words when added to a
// two-word exercise phrase. One-word exercises use the theme word in the middle.
// Copy is dry and plain, like a friend at the rack. Criticize roasts. Motivate
// stays grounded and never cheers with hype.
const TITLE_ENDINGS = [
  {
    word: 'Habit',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You keep saying you will cut back, then you log another week.`,
    motivate: (ctx, label, sets) =>
      `You already have ${sets} sets of ${label}. Keep the same weight and make the reps cleaner.`,
  },
  {
    word: 'Problem',
    theme: 'Bar',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You call it a program. Your elbows call it a warning.`,
    motivate: (ctx, label, sets) =>
      `${label} is fine at ${sets} sets. Add weight only when the last rep looks like the first.`,
  },
  {
    word: 'Incident',
    theme: 'Rack',
    criticize: (ctx, label, sets) =>
      `${label}, ${sets} sets. Nothing bad happened, which is not the same as good form.`,
    motivate: (ctx, label, sets) =>
      `Nothing dramatic needed on ${label}. Same weight, slower lower, one more set.`,
  },
  {
    word: 'Denial',
    theme: 'Set',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You are not obsessed. You just know your rest time to the second.`,
    motivate: (ctx, label, sets) =>
      `You put in ${sets} sets of ${label}. Take the full rest, then do the next one properly.`,
  },
  {
    word: 'Excuse',
    theme: 'Day',
    criticize: (ctx, label, sets) =>
      `${label} has ${sets} sets in the log. Funny how the excuse never makes it into the notes.`,
    motivate: (ctx, label, sets) =>
      `The excuse is not needed today. Do ${label}, log it, and move on.`,
  },
  {
    word: 'Apology',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${label}, ${sets} sets. You do not need to apologize to the rack. It has seen worse.`,
    motivate: (ctx, label, sets) =>
      `${sets} sets of ${label} is real work. No speech needed. Eat something and come back.`,
  },
  {
    word: 'Policy',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. Your policy is simple: one more set, then decide it was the last one.`,
    motivate: (ctx, label, sets) =>
      `Stick to the plan on ${label}. ${sets} sets is enough today if the reps stay honest.`,
  },
  {
    word: 'Loophole',
    theme: 'Rack',
    criticize: (ctx, label, sets) =>
      `You logged ${sets} sets of ${label} and called the walk to the water fountain cardio.`,
    motivate: (ctx, label, sets) =>
      `${label} does not need a trick. Do ${sets} sets, rest, and skip the extra junk volume.`,
  },
  {
    word: 'Receipt',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You want credit for the warmup too, but the log only counts what you did.`,
    motivate: (ctx, label, sets) =>
      `${sets} sets of ${label} is on the receipt. That is enough to build on.`,
  },
  {
    word: 'Paperwork',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You spend more time picking the playlist than picking the weight.`,
    motivate: (ctx, label, sets) =>
      `Do the paperwork: log ${label}, note the weight, and repeat it next week.`,
  },
  {
    word: 'Warmup',
    theme: 'Bar',
    criticize: (ctx, label, sets) =>
      `${label}, ${sets} sets. You call the first three a warmup and the last one a max.`,
    motivate: (ctx, label, sets) =>
      `Warm up, then do ${label} like you plan to. Stop when the reps get ugly.`,
  },
  {
    word: 'Regular',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You are officially a regular. Nobody is impressed. That is how you know it is working.`,
    motivate: (ctx, label, sets) =>
      `You are a regular now. ${sets} sets of ${label} is what consistency looks like.`,
  },
  {
    word: 'Curfew',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You stay late enough that the cleaning staff knows your program.`,
    motivate: (ctx, label, sets) =>
      `Finish ${label} at ${sets} sets and go home. Recovery is part of the plan too.`,
  },
  {
    word: 'Bias',
    theme: 'Day',
    criticize: (ctx, label, sets) =>
      `${label} gets ${sets} sets and everything else gets excuses. That is a clear bias.`,
    motivate: (ctx, label, sets) =>
      `${label} gets your attention. Give the rest of the plan the same fair treatment.`,
  },
  {
    word: 'Invoice',
    theme: 'Gym',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. The invoice arrives tomorrow in your joints.`,
    motivate: (ctx, label, sets) =>
      `You have paid for ${label} with ${sets} sets. Now eat, sleep, and let it count.`,
  },
  {
    word: 'Clause',
    theme: 'Bar',
    criticize: (ctx, label, sets) =>
      `${sets} sets of ${label}. You read the part of the program you like and skipped the fine print.`,
    motivate: (ctx, label, sets) =>
      `Read the fine print on ${label}: controlled reps, full range, then rest. That is the whole trick.`,
  },
];

const REST_ENDINGS = [
  {
    word: 'Habit',
    criticize: () => 'No sets logged. Rest day is a habit. A training habit would also be nice.',
    motivate: () => 'Rest is fine. One workout turns rest day into a recovery day.',
  },
  {
    word: 'Problem',
    criticize: () => 'No sets yet. Rest is not the problem. The empty log is.',
    motivate: () => 'Start small. One exercise, two sets, then log it.',
  },
  {
    word: 'Incident',
    criticize: () => 'Zero sets. Nothing happened today, and the log proves it.',
    motivate: () => 'Make one small thing happen. Warm up and do a single lift.',
  },
  {
    word: 'Denial',
    criticize: () => 'No workouts logged. You can call it a deload, but there is nothing to deload from.',
    motivate: () => 'No need to explain. Do one short workout and the log will speak for itself.',
  },
  {
    word: 'Excuse',
    criticize: () => 'No sets yet. The excuse is ready before the workout is.',
    motivate: () => 'Skip the speech. Pick one lift and do an easy set.',
  },
  {
    word: 'Apology',
    criticize: () => 'Zero sets. No apology needed, but the bar would like a word.',
    motivate: () => 'No apology. Just show up for one short session when you can.',
  },
  {
    word: 'Policy',
    criticize: () => 'No sets logged. Your policy of waiting for motivation is not working.',
    motivate: () => 'Do not wait for motivation. Put on shoes and do ten minutes.',
  },
  {
    word: 'Loophole',
    criticize: () => 'Zero sets. You found a loophole in the plan called doing nothing.',
    motivate: () => 'Close the loophole. One set counts as a start.',
  },
  {
    word: 'Receipt',
    criticize: () => 'No workouts. The only receipt today is for the couch.',
    motivate: () => 'Get a receipt for one workout. The log is happy to hold it.',
  },
  {
    word: 'Warmup',
    criticize: () => 'Zero sets. You are still warming up to the idea.',
    motivate: () => 'Warm up for real. One easy set is enough to begin.',
  },
  {
    word: 'Regular',
    criticize: () => 'No sets yet. Hard to be a regular with an empty log.',
    motivate: () => 'Become a regular one session at a time. Start today if you can.',
  },
  {
    word: 'Curfew',
    criticize: () => 'No sets logged. The gym cannot miss you if you never arrive.',
    motivate: () => 'Set a curfew for excuses. Short workout, then home.',
  },
];

// Three-word muscle titles with dry Criticize and Motivate lines.
const MUSCLE_TEMPLATES = [
  {
    build: (word, day) => `${day} Day Regular`,
    anchor: (word, day) => day,
    criticize: (ctx, label, sets, share) =>
      `${sets} sets for ${label}. You are consistent, which is the polite way of saying predictable.`,
    motivate: (ctx, label, sets, share) =>
      `${sets} sets on ${label} is a solid baseline. Keep it boring and repeat it weekly.`,
  },
  {
    build: (word, day) => `${day} Day Excuse`,
    anchor: (word, day) => day,
    criticize: (ctx, label, sets, share) =>
      `${label} has ${sets} sets. You never skip it, so the excuses are getting creative.`,
    motivate: (ctx, label, sets, share) =>
      `You made time for ${label}. Do the same next week. Showing up is the main job.`,
  },
  {
    build: (word, day) => `${day} Day Apology`,
    anchor: (word, day) => day,
    criticize: (ctx, label, sets, share) =>
      `${label}, ${sets} sets. You apologize to the mirror, then do another set anyway.`,
    motivate: (ctx, label, sets, share) =>
      `${sets} sets of ${label}. No apology needed. It is supposed to feel like work.`,
  },
  {
    build: (word, day) => `${day} Day Default`,
    anchor: (word, day) => day,
    criticize: (ctx, label, sets, share) =>
      `${sets} sets of ${label}. You call it a balanced routine. Your log says otherwise.`,
    motivate: (ctx, label, sets, share) =>
      `Default to ${label} when the plan is unclear. ${sets} sets is a good start.`,
  },
  {
    build: (word, day) => `Every ${day} Day`,
    anchor: (word, day) => day,
    criticize: (ctx, label, sets, share) =>
      `${label} day keeps getting your time. ${sets} sets is a choice, and it is not a secret.`,
    motivate: (ctx, label, sets, share) =>
      `${sets} sets for ${label}. Keep the pace steady next week, and leave one day for rest.`,
  },
  {
    build: (word) => `${word} Bad Habit`,
    anchor: (word) => word,
    criticize: (ctx, label, sets, share) =>
      `${label} has ${sets} sets. It is not the worst habit, but it is definitely a habit.`,
    motivate: (ctx, label, sets, share) =>
      `${sets} sets of ${label} is a habit worth keeping. Keep the weight honest and the reps clean.`,
  },
  {
    build: (word) => `${word} Standing Appointment`,
    anchor: (word) => word,
    criticize: (ctx, label, sets, share) =>
      `${label}, ${sets} sets. You never miss it, even when your body asks you to.`,
    motivate: (ctx, label, sets, share) =>
      `${label} is on the calendar. ${sets} sets is enough to count as a real session.`,
  },
  {
    build: (word) => `${word} Scheduled Maintenance`,
    anchor: (word) => word,
    criticize: (ctx, label, sets, share) =>
      `${label} has ${sets} sets. The rest of your body filed for scheduled maintenance.`,
    motivate: (ctx, label, sets, share) =>
      `${sets} sets for ${label}. Now book some recovery so the next one is not a grind.`,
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

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getMonthKey(workout) {
  const raw = workout && workout.start_time;
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Unknown';
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// Raw keys stay YYYY-MM for sorting and lookup. The UI shows Month Year.
function formatMonthLabel(monthKey) {
  if (monthKey === 'Unknown') return 'Unknown dates';
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
  if (!match) return String(monthKey || 'Unknown dates');
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return String(monthKey);
  return `${MONTH_NAMES[monthIndex]} ${match[1]}`;
}

// Newest valid month first. "Unknown" dates always go last.
function compareMonthsDesc(a, b) {
  if (a === 'Unknown' && b === 'Unknown') return 0;
  if (a === 'Unknown') return 1;
  if (b === 'Unknown') return -1;
  return b.localeCompare(a);
}

function createAccumulator() {
  return { weightKg: 0, sets: 0, reps: 0, topWeightKg: 0, topWeightReps: 0, maxReps: 0 };
}

function addSet(acc, set) {
  acc.sets += 1;

  const reps = Number(set && set.reps);
  if (Number.isFinite(reps) && reps > 0) {
    acc.reps += reps;
    if (reps > acc.maxReps) acc.maxReps = reps;
  }

  // Heaviest single set. Bodyweight (0 kg) and missing weights stay at 0.
  const weight = Number(set && set.weight_kg);
  if (Number.isFinite(weight) && weight > acc.topWeightKg) {
    acc.topWeightKg = weight;
    acc.topWeightReps = Number.isFinite(reps) && reps > 0 ? reps : 0;
  } else if (
    Number.isFinite(weight) &&
    weight > 0 &&
    weight === acc.topWeightKg &&
    Number.isFinite(reps) &&
    reps > acc.topWeightReps
  ) {
    acc.topWeightReps = reps;
  }

  acc.weightKg += getSetWeight(set);
}

function getWorkoutTimestamp(workout) {
  const raw = workout && workout.start_time;
  if (!raw) return null;
  const time = new Date(raw).getTime();
  return Number.isFinite(time) ? time : null;
}

function isVerifiedPrSet(set) {
  if (!set || typeof set !== 'object') return false;
  return (
    set.pr === true ||
    set.is_pr === true ||
    set.personal_record === true ||
    set.is_personal_record === true
  );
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

// Match each user to one of the 10 tiers. Bodyweight unlocks the strength
// ratio. Without bodyweight, top lift and total volume are the fallback.
function getRank(options) {
  const workoutCount = Math.max(0, Number(options.workoutCount) || 0);
  const inactiveDays = Math.max(0, Number(options.inactiveDays) || 0);
  const monthsActive = Math.max(0, Number(options.monthsActive) || 0);
  const workoutsPerWeek = Math.max(0, Number(options.workoutsPerWeek) || 0);
  const workoutsPerMonth = Math.max(0, Number(options.workoutsPerMonth) || 0);
  const topLiftKg = Math.max(0, Number(options.topLiftKg) || 0);
  const totalVolumeKg = Math.max(0, Number(options.totalVolumeKg) || 0);
  const bodyweightKg = Number(options.bodyweightKg);
  const hasBodyweight = Number.isFinite(bodyweightKg) && bodyweightKg > 0;
  const verifiedPr = Boolean(options.verifiedPr);

  function pick(tier, basis) {
    return { ...RANK_TIERS[tier - 1], basis };
  }

  if (workoutCount === 0) return pick(1, 'inactive');
  if (inactiveDays >= 30) return pick(1, 'inactive');
  if (verifiedPr) return pick(10, 'verified PR');

  // Tiers 6-10 need 3+ months of history plus strength.
  if (monthsActive >= 3) {
    if (hasBodyweight) {
      const ratio = topLiftKg / bodyweightKg;
      if (ratio >= 2.0) return pick(10, 'bodyweight ratio');
      if (ratio >= 1.5) return pick(9, 'bodyweight ratio');
      if (ratio >= 1.25) return pick(8, 'bodyweight ratio');
      if (ratio >= 1.0) return pick(7, 'bodyweight ratio');
      if (ratio >= 0.75) return pick(6, 'bodyweight ratio');
    } else {
      if (topLiftKg >= 160 || totalVolumeKg >= 80000) return pick(10, 'weight fallback');
      if (topLiftKg >= 125 || totalVolumeKg >= 50000) return pick(9, 'weight fallback');
      if (topLiftKg >= 100 || totalVolumeKg >= 30000) return pick(8, 'weight fallback');
      if (topLiftKg >= 80 || totalVolumeKg >= 18000) return pick(7, 'weight fallback');
      if (topLiftKg >= 60 || totalVolumeKg >= 8000) return pick(6, 'weight fallback');
    }
  }

  if (monthsActive >= 2 && workoutsPerWeek >= 2) return pick(5, 'time');
  if (workoutsPerWeek >= 2) return pick(4, 'time');
  if (workoutsPerWeek >= 1) return pick(3, 'time');
  if (workoutsPerMonth >= 1) return pick(2, 'time');
  return pick(2, 'time');
}

function areAdjacentMonths(a, b) {
  const left = /^(\d{4})-(\d{2})$/.exec(String(a || ''));
  const right = /^(\d{4})-(\d{2})$/.exec(String(b || ''));
  if (!left || !right) return false;
  const leftIndex = Number(left[1]) * 12 + Number(left[2]);
  const rightIndex = Number(right[1]) * 12 + Number(right[2]);
  return rightIndex - leftIndex === 1;
}

// Find real workout patterns that can drive targeted quotes.
function detectInsights({
  overall,
  topExercises,
  perExercise,
  inactiveDays,
  pushSets,
  legSets,
  verifiedPr,
}) {
  const insights = {
    stall: [],
    rising: [],
    gap: null,
    imbalance: null,
    lowVolume: null,
    hasAny: false,
  };

  const byName = new Map(perExercise.map((item) => [item.name.toLowerCase(), item]));
  const topItems = (topExercises || [])
    .map((item) => byName.get(String(item.name || '').toLowerCase()))
    .filter(Boolean);

  for (const item of topItems) {
    const sessions = (item.sessions || [])
      .filter((session) => session.month !== 'Unknown')
      .slice()
      .sort((a, b) => a.month.localeCompare(b.month));
    if (sessions.length < 2) continue;

    // Stall: same top weight or same top reps across 2+ adjacent months.
    let bestRun = null;
    for (let i = 0; i < sessions.length; i += 1) {
      const run = [sessions[i]];
      for (let j = i + 1; j < sessions.length; j += 1) {
        const prev = run[run.length - 1];
        const next = sessions[j];
        if (!areAdjacentMonths(prev.month, next.month)) break;
        const sameWeight = prev.topWeightKg > 0 && prev.topWeightKg === next.topWeightKg;
        const sameReps = prev.topReps > 0 && prev.topReps === next.topReps;
        if (!sameWeight && !sameReps) break;
        run.push(next);
      }
      if (run.length >= 2 && (!bestRun || run.length > bestRun.length)) bestRun = run;
    }
    if (bestRun) {
      const last = bestRun[bestRun.length - 1];
      insights.stall.push({
        exercise: getExerciseLabel(item.name),
        reps: last.topReps || last.topWeightKg || 0,
        months: bestRun.length,
        topWeightKg: last.topWeightKg,
      });
    }

    // Rising top weight: the latest month beat the best earlier month.
    const latest = sessions[sessions.length - 1];
    const previousBest = sessions
      .slice(0, -1)
      .reduce((max, session) => Math.max(max, session.topWeightKg || 0), 0);
    if (latest.topWeightKg > 0 && latest.topWeightKg > previousBest) {
      insights.rising.push({
        exercise: getExerciseLabel(item.name),
        topWeightKg: latest.topWeightKg,
        previousBestKg: previousBest,
      });
    }
  }

  if (inactiveDays >= 7) insights.gap = { days: inactiveDays };
  if (pushSets >= 6 && pushSets >= legSets * 1.5) {
    insights.imbalance = { pushSets, legSets };
  }
  const setsPerWorkout =
    overall.workoutCount > 0 ? overall.totalSets / overall.workoutCount : 0;
  if (overall.workoutCount > 0 && setsPerWorkout < 9) {
    insights.lowVolume = { setsPerWorkout };
  }

  insights.hasAny = Boolean(
    insights.stall.length ||
      insights.rising.length ||
      insights.gap ||
      insights.imbalance ||
      insights.lowVolume ||
      verifiedPr
  );
  return insights;
}

function getTitleEndings(ctx) {
  if (ctx.totalSets === 0) return REST_ENDINGS;
  return TITLE_ENDINGS;
}

function titleCaseWord(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// Short exercise phrase with one or two words. Equipment and punctuation are removed.
function getExercisePhrase(name) {
  const short = getExerciseLabel(name)
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = short ? short.split(' ') : [];
  if (!tokens.length) return 'Rest Day';
  if (tokens.length > 2) {
    const leadingModifier = /^(incline|decline|close|wide|single|alternating|reverse|bulgarian|sumo|front)$/i.test(
      tokens[0]
    );
    const picked = leadingModifier
      ? [tokens[0], tokens[tokens.length - 1]]
      : tokens.slice(-2);
    return picked.map(titleCaseWord).join(' ');
  }
  return tokens.map(titleCaseWord).join(' ');
}

// Build one strict three-word title with letters and spaces only.
// Two-word exercise: [exercise] [ending]. One-word exercise: [exercise] [theme] [ending].
function composeTitle(exercisePhrase, themeWord, endingWord) {
  const tokens = exercisePhrase.split(' ').filter(Boolean);
  if (tokens.length >= 2) {
    return `${tokens.slice(-2).join(' ')} ${endingWord}`;
  }
  return `${tokens[0]} ${themeWord} ${endingWord}`;
}

function getTitleWords(title) {
  const clean = String(title || '').trim();
  // Strict rule: only letters, numbers, and single spaces. No punctuation or emojis.
  if (!clean || /[^A-Za-z0-9\s]/.test(clean)) return [];
  return clean.split(/\s+/).filter(Boolean);
}

// Build a pool of strict three-word titles from the top 2-4 exercises and
// top 2-4 muscle groups. Each item carries its own Criticize and Motivate line.
function buildNicknamePool({ overall, topExercises, topMuscles, topMuscle, insights }) {
  const overallRarity = getOverallRarity(overall);
  const hasSets = overall.totalSets > 0;

  const exercises =
    hasSets && Array.isArray(topExercises)
      ? topExercises.slice(0, 4).filter((item) => item && item.name)
      : [];
  const muscleSource =
    Array.isArray(topMuscles) && topMuscles.length
      ? topMuscles
      : topMuscle
        ? [topMuscle]
        : [];
  const muscles = hasSets
    ? muscleSource.slice(0, 4).filter((item) => item && item.key)
    : [];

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

  const seen = new Set();
  const anchorGroups = new Map();
  const dataGroups = new Map();
  const dataSeen = new Set();

  function cleanLine(line) {
    return String(line || '').replace(/\b1 sets\b/g, '1 set');
  }

  function addTitle(title, criticize, motivate, anchorKey, anchorWord, target) {
    const words = getTitleWords(title);
    if (words.length !== 3) return;
    const isData = target === 'data';
    const groupMap = isData ? dataGroups : anchorGroups;
    const seenSet = isData ? dataSeen : seen;
    const key = title.toLowerCase();
    if (seenSet.has(key)) return;
    seenSet.add(key);
    const criticizeLine = cleanLine(criticize);
    const motivateLine = cleanLine(motivate);
    if (!groupMap.has(anchorKey)) groupMap.set(anchorKey, []);
    groupMap.get(anchorKey).push({
      title,
      criticize: criticizeLine,
      motivate: motivateLine,
      // Kept for older code that reads subtitle or tagline.
      subtitle: criticizeLine,
      rarity: overallRarity,
      dataDriven: isData,
      words,
      anchorKey,
      anchorWord: String(anchorWord || words[0]).toLowerCase(),
    });
  }

  function addDataTitle(title, criticize, motivate, anchorKey, anchorWord) {
    addTitle(title, criticize, motivate, anchorKey, anchorWord, 'data');
  }

  // Balanced flatten: keep every anchor, but trim a huge group when strict
  // back-to-back anchor rotation would be impossible.
  function collectPool(sourceGroups) {
    const groups = Array.from((sourceGroups || anchorGroups).values()).map((group) =>
      group.slice()
    );
    if (groups.length > 1) {
      let trimmed = true;
      while (trimmed) {
        trimmed = false;
        const total = groups.reduce((sum, group) => sum + group.length, 0);
        const largest = Math.max(...groups.map((group) => group.length));
        const maxAllowed = total - largest + 1;
        if (largest <= maxAllowed) break;
        for (const group of groups) {
          if (group.length > maxAllowed) {
            group.length = maxAllowed;
            trimmed = true;
          }
        }
      }
    }
    return groups.flat();
  }

  if (!hasSets) {
    for (const ending of REST_ENDINGS) {
      addTitle(
        composeTitle('Rest Day', 'Rest', ending.word),
        ending.criticize(ctx),
        ending.motivate(ctx),
        'rest:day',
        'rest'
      );
    }
    return collectPool(anchorGroups);
  }

  // Real-data quotes come first. When a pattern triggers, the card uses these
  // targeted quotes and does not fall back to the general pool.
  if (insights && insights.hasAny) {
    const topExercise = exercises[0] || null;
    const topExerciseLabel = topExercise ? getExerciseLabel(topExercise.name) : '';
    const topExercisePhrase = topExercise ? getExercisePhrase(topExercise.name) : '';
    const topAnchorKey = `exercise:${topExerciseLabel.toLowerCase()}`;
    const topAnchorWord = topExercisePhrase
      ? topExercisePhrase.split(' ')[0].toLowerCase()
      : 'bench';

    for (const stall of (insights.stall || []).slice(0, 3)) {
      const phrase = getExercisePhrase(stall.exercise);
      addDataTitle(
        composeTitle(phrase, 'Gym', 'Plateau'),
        `Same ${stall.reps} reps for ${stall.months} months on ${stall.exercise}. This ain't failure, buddy.`,
        `${stall.months} months locked on ${stall.exercise}. Time to add one more rep and break the wall.`,
        `exercise:${stall.exercise.toLowerCase()}`,
        phrase.split(' ')[0].toLowerCase()
      );
    }

    if (insights.gap && topExercise) {
      addDataTitle(
        composeTitle(topExercisePhrase, 'Gym', 'Hiatus'),
        `${insights.gap.days} days since your last session. Rest day is a workout now, huh?`,
        'Break is over. Get back under the bar and knock out session one.',
        topAnchorKey,
        topAnchorWord
      );
    }

    if (insights.imbalance) {
      const pushMuscle =
        muscles.find((muscle) => muscle.key === 'chest') || muscles[0] || null;
      const key = pushMuscle ? pushMuscle.key : 'other';
      const day = MUSCLE_DAY_WORDS[key] || 'Body';
      addDataTitle(
        `${day} Day Imbalance`,
        'Big chest, small back, and twigs for legs. Leg day is rest day, huh?',
        'Upper body is carrying. Give legs the same energy and watch the numbers jump.',
        `muscle:${key}`,
        day.toLowerCase()
      );
    }

    for (const rise of (insights.rising || []).slice(0, 3)) {
      const phrase = getExercisePhrase(rise.exercise);
      addDataTitle(
        composeTitle(phrase, 'Gym', 'Progress'),
        'Look at you actually adding weight. Took long enough.',
        `New PR on ${rise.exercise}. Looking big, buddy.`,
        `exercise:${rise.exercise.toLowerCase()}`,
        phrase.split(' ')[0].toLowerCase()
      );
    }

    if (insights.lowVolume && topExercise) {
      addDataTitle(
        composeTitle(topExercisePhrase, 'Gym', 'Shortcut'),
        'Showing up for three sets and calling it a day? Bold.',
        'Clean reps, zero excuses. Add one more set next week.',
        topAnchorKey,
        topAnchorWord
      );
    }
  }

  if (dataGroups.size) return collectPool(dataGroups);

  // Exercise anchors: top 2-4 exercises, in set-count order.
  for (const exercise of exercises) {
    const label = getExerciseLabel(exercise.name);
    const phrase = getExercisePhrase(exercise.name);
    const sets = Number(exercise.sets) || 0;
    const anchorKey = `exercise:${label.toLowerCase()}`;
    const anchorWord = phrase.split(' ')[0].toLowerCase();

    for (const ending of TITLE_ENDINGS) {
      const title = composeTitle(phrase, ending.theme, ending.word);
      addTitle(
        title,
        ending.criticize(ctx, label, sets),
        ending.motivate(ctx, label, sets),
        anchorKey,
        anchorWord
      );
    }
  }

  // Muscle anchors: top 2-4 muscle groups, in set-count order.
  for (const muscle of muscles) {
    const word = MUSCLE_HUMOR_WORDS[muscle.key] || 'Iron';
    const day = MUSCLE_DAY_WORDS[muscle.key] || word;
    const label = muscle.label || word;
    const sets = Number(muscle.sets) || 0;
    const share = Math.round((Number(muscle.share) || 0) * 100);
    const anchorKey = `muscle:${muscle.key}`;

    for (const template of MUSCLE_TEMPLATES) {
      if (template.keys && !template.keys.includes(muscle.key)) continue;
      const title = template.build(word, day);
      const anchorWord = template.anchor ? template.anchor(word, day) : word;
      addTitle(
        title,
        template.criticize(ctx, word, sets, share),
        template.motivate(ctx, word, sets, share),
        anchorKey,
        anchorWord
      );
    }
  }

  if (!anchorGroups.size) {
    for (const ending of REST_ENDINGS) {
      addTitle(
        composeTitle('Rest Day', 'Rest', ending.word),
        ending.criticize(ctx),
        ending.motivate(ctx),
        'rest:day',
        'rest'
      );
    }
  }

  return collectPool(anchorGroups);
}

function buildPersonality({ overall, topExercises, topMuscles, insights, rank }) {
  const top = topExercises[0] || null;
  const primaryMuscle = topMuscles[0] || null;
  const pool = buildNicknamePool({ overall, topExercises, topMuscles, insights });
  const chosen = pool[crypto.randomInt(pool.length)];

  return {
    title: chosen.title,
    criticize: chosen.criticize,
    motivate: chosen.motivate,
    subtitle: chosen.criticize,
    // Kept so older code that reads `tagline` still works.
    tagline: chosen.criticize,
    rarity: chosen.rarity,
    badge: rank ? rank.name : '',
    rank: rank || null,
    dataDriven: Boolean(insights && insights.hasAny),
    topExercise: top ? top.name : null,
    topExerciseSets: top ? top.sets : 0,
    topMuscle: primaryMuscle ? primaryMuscle.label : null,
    titleWords: chosen.words,
    pool,
  };
}

/**
 * Calculate stats from an array of Hevy-style workout objects.
 * Each workout has `start_time` and `exercises`.
 * Each exercise has `title` and `sets`. Each set may have `weight_kg` and `reps`.
 */
function calculateGymStats(workouts, options) {
  if (!Array.isArray(workouts)) {
    throw new TypeError('workouts must be an array');
  }

  const rawBodyweight = options && Number(options.bodyweightKg);
  const bodyweightKg =
    Number.isFinite(rawBodyweight) && rawBodyweight > 0 ? rawBodyweight : null;

  const overallAcc = createAccumulator();
  const monthAccs = new Map();
  const monthWorkouts = new Map();
  const exerciseAccs = new Map();
  const exerciseMonthAccs = new Map();
  const setsByMuscle = {};
  const muscleSetsByMonth = new Map();

  let workoutIndex = 0;
  let earliestTs = Infinity;
  let latestTs = 0;
  let overallVerifiedPr = false;

  for (const workout of workouts) {
    const exercises = workout && Array.isArray(workout.exercises) ? workout.exercises : [];
    const monthKey = getMonthKey(workout);
    const workoutTs = getWorkoutTimestamp(workout);
    if (workoutTs !== null) {
      if (workoutTs < earliestTs) earliestTs = workoutTs;
      if (workoutTs > latestTs) latestTs = workoutTs;
    }

    if (!monthAccs.has(monthKey)) {
      monthAccs.set(monthKey, createAccumulator());
      monthWorkouts.set(monthKey, 0);
    }
    monthWorkouts.set(monthKey, monthWorkouts.get(monthKey) + 1);
    const monthAcc = monthAccs.get(monthKey);

    if (!muscleSetsByMonth.has(monthKey)) {
      muscleSetsByMonth.set(monthKey, {});
    }
    const monthMuscleSets = muscleSetsByMonth.get(monthKey);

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
          verifiedPr: false,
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
        if (isVerifiedPrSet(set)) {
          overallVerifiedPr = true;
          entry.verifiedPr = true;
        }
        addSet(overallAcc, set);
        addSet(monthAcc, set);
        addSet(entry.acc, set);
        addSet(entryMonth.acc, set);
        addSet(monthEntry.acc, set);
        setsByMuscle[muscle.key] = (setsByMuscle[muscle.key] || 0) + 1;
        monthMuscleSets[muscle.key] = (monthMuscleSets[muscle.key] || 0) + 1;
      }
    }

    workoutIndex += 1;
  }

  function summarizeMonthSession(month, monthEntry) {
    return {
      month,
      monthLabel: formatMonthLabel(month),
      workoutCount: monthEntry.workouts,
      totalWeightKg: round(monthEntry.acc.weightKg, 1),
      totalSets: monthEntry.acc.sets,
      totalReps: monthEntry.acc.reps,
      topWeightKg: round(monthEntry.acc.topWeightKg, 2),
      topReps: monthEntry.acc.topWeightReps || monthEntry.acc.maxReps,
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
    .map(([month, acc]) => ({
      month,
      monthLabel: formatMonthLabel(month),
      ...summarize(acc, monthWorkouts.get(month) || 0),
    }))
    .sort((a, b) => compareMonthsDesc(a.month, b.month));

  // Newest month that has a real date. "Unknown" never counts.
  const latestMonth = monthly.find((item) => item.month !== 'Unknown')?.month || null;
  const latestMonthLabel = latestMonth ? formatMonthLabel(latestMonth) : null;

  // Timing signals for ranks and real-data quotes.
  const nowTs = Date.now();
  const inactiveDays = latestTs ? Math.max(0, Math.floor((nowTs - latestTs) / 86400000)) : 0;
  const spanDays =
    latestTs && Number.isFinite(earliestTs) ? Math.max(0, (latestTs - earliestTs) / 86400000) : 0;
  const weeksActive = Math.max(1, spanDays / 7);
  const distinctMonths = new Set(
    monthly.filter((item) => item.month !== 'Unknown').map((item) => item.month)
  ).size;
  const monthsActive = Math.max(1, distinctMonths);
  const workoutsPerWeek = overall.workoutCount / weeksActive;
  const workoutsPerMonth =
    monthsActive > 0 ? overall.workoutCount / monthsActive : overall.workoutCount;

  function getExerciseRank(item) {
    return getRank({
      workoutCount: item.workoutCount,
      inactiveDays,
      monthsActive,
      workoutsPerWeek: item.workoutCount / weeksActive,
      workoutsPerMonth: monthsActive > 0 ? item.workoutCount / monthsActive : item.workoutCount,
      topLiftKg: isCompoundExercise(item.name) ? item.topWeightKg : 0,
      totalVolumeKg: item.totalWeightKg,
      bodyweightKg,
      verifiedPr: Boolean(item.verifiedPr),
    });
  }

  const perExercise = sortExercises(
    Array.from(exerciseAccs.values()).map((entry) => {
      const item = {
        name: entry.name,
        ...summarize(entry.acc, entry.workouts),
        sessions: Array.from(entry.months.entries())
          .map(([month, monthEntry]) => summarizeMonthSession(month, monthEntry))
          .sort((a, b) => compareMonthsDesc(a.month, b.month)),
        verifiedPr: Boolean(entry.verifiedPr),
      };
      item.rank = getExerciseRank(item);
      return item;
    })
  );
  const exerciseRankMap = new Map(
    perExercise.map((item) => [item.name.toLowerCase(), item.rank])
  );

  // Exercise lists grouped by month. Used by the "This Month" filter.
  const perExerciseMonthly = {};
  for (const [month, monthExercises] of exerciseMonthAccs.entries()) {
    perExerciseMonthly[month] = sortExercises(
      Array.from(monthExercises.entries()).map(([key, entry]) => ({
        name: entry.name,
        ...summarize(entry.acc, entry.workouts),
        sessions: [summarizeMonthSession(month, entry)],
        rank: exerciseRankMap.get(key.toLowerCase()) || null,
      }))
    );
  }

  // Top-trained muscle groups by set count. Ties follow the rule order.
  const muscleKeys = [...MUSCLE_RULES.map((rule) => rule.key), OTHER_MUSCLE.key];
  const topMuscles = muscleKeys
    .map((key) => ({
      key,
      label: MUSCLE_LABELS[key] || OTHER_MUSCLE.label,
      sets: setsByMuscle[key] || 0,
      share: overall.totalSets > 0 ? (setsByMuscle[key] || 0) / overall.totalSets : 0,
    }))
    .filter((item) => item.sets > 0)
    .sort((a, b) => b.sets - a.sets || muscleKeys.indexOf(a.key) - muscleKeys.indexOf(b.key))
    .slice(0, 4);
  const topMuscle = topMuscles[0] || null;

  // All muscle groups with set counts for the muscle ladder. Sorted by sets.
  function toMuscleRows(setsMap) {
    return muscleKeys
      .map((key) => ({
        key,
        label: MUSCLE_LABELS[key] || OTHER_MUSCLE.label,
        sets: setsMap[key] || 0,
      }))
      .sort((a, b) => b.sets - a.sets || muscleKeys.indexOf(a.key) - muscleKeys.indexOf(b.key));
  }

  const muscleStats = { overall: toMuscleRows(setsByMuscle), monthly: {} };
  for (const [month, setsMap] of muscleSetsByMonth.entries()) {
    muscleStats.monthly[month] = toMuscleRows(setsMap);
  }

  // Top 4 exercises by set count. Ties sort by name for a stable order.
  const topExercises = perExercise
    .slice()
    .sort((a, b) => b.totalSets - a.totalSets || a.name.localeCompare(b.name))
    .slice(0, 4)
    .map((item) => ({ name: item.name, sets: item.totalSets }));

  // Overall rank uses the heaviest compound lift or total volume fallback.
  const compoundTopKg = perExercise.reduce(
    (max, item) =>
      isCompoundExercise(item.name) && item.topWeightKg > max ? item.topWeightKg : max,
    0
  );
  const overallRank = getRank({
    workoutCount: overall.workoutCount,
    inactiveDays,
    monthsActive,
    workoutsPerWeek,
    workoutsPerMonth,
    topLiftKg: compoundTopKg,
    totalVolumeKg: overall.totalWeightKg,
    bodyweightKg,
    verifiedPr: overallVerifiedPr,
  });

  const pushSets =
    (setsByMuscle.chest || 0) + (setsByMuscle.shoulders || 0) + (setsByMuscle.triceps || 0);
  const legSets =
    (setsByMuscle.quads || 0) +
    (setsByMuscle.hamstrings || 0) +
    (setsByMuscle.glutes || 0) +
    (setsByMuscle.calves || 0);
  const insights = detectInsights({
    overall,
    topExercises,
    perExercise,
    inactiveDays,
    pushSets,
    legSets,
    verifiedPr: overallVerifiedPr,
  });

  return {
    // Top-level fields kept for older UI code.
    workoutCount: overall.workoutCount,
    totalSets: overall.totalSets,
    totalReps: overall.totalReps,
    totalWeightKg: overall.totalWeightKg,
    equivalents: overall.equivalents,
    comparers: overall.comparers,
    personality: buildPersonality({ overall, topExercises, topMuscles, insights, rank: overallRank }),
    rank: overallRank,
    topExercises,
    topMuscle,
    topMuscles,

    // Level breakdowns.
    overall,
    monthly,
    perExercise,
    perExerciseMonthly,
    latestMonth,
    latestMonthLabel,
    muscleStats,
    ladderSteps: MUSCLE_LADDER,
  };
}

module.exports = {
  calculateGymStats,
  COMPARERS,
  KG_PER_HONDA_CIVIC,
  KG_PER_GOLDEN_RETRIEVER,
  KG_PER_BANANA,
};
