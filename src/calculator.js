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

// 10-tier rank ladder. Lower tiers weight showing up and consistency. Higher
// tiers add strict gates for sets, compound work, progression, and strength.
// Bodyweight unlocks a strength ratio. Without bodyweight, tiers 6-10 need a
// heavy compound working weight plus progression, not total volume alone.
const RANK_TIERS = [
  {
    tier: 1,
    name: 'Discord Mod',
    tag: '',
    criteria: '0-1 workout total; or under 0.25 workouts/week and 30+ days off',
  },
  {
    tier: 2,
    name: 'Rest Day Is A Workout',
    tag: '',
    criteria: 'under 1 workout per week, or under the tier 3 gates',
  },
  {
    tier: 3,
    name: 'Annual Donation',
    tag: '',
    criteria: '1+ workout/week, 1+ active month, 3+ sets, score 15+, active in last 6 months',
  },
  {
    tier: 4,
    name: 'Just Furniture',
    tag: '',
    criteria: '1.5+ workouts/week, 2+ active months, 15+ sets, score 30+, active in last 4 months',
  },
  {
    tier: 5,
    name: 'Getting There',
    tag: '',
    criteria: '2+ workouts/week, 3+ active months, 30+ sets, score 45+, active in last 60 days',
  },
  {
    tier: 6,
    name: 'Barbell Tourist',
    tag: 'Top 40%',
    criteria: '3+ active months, 1.5+/week, 35+ sets, 15+ compound working sets, 0.75x BW compound (or 60 kg + progress), score 48+, last 45 days',
  },
  {
    tier: 7,
    name: 'Big Boy',
    tag: 'Top 25%',
    criteria: '4+ active months, 1.75+/week, 60+ sets, 25+ compound working sets, 1.0x BW compound (or 80 kg) + 1 progressed lift, score 56+, last 35 days',
  },
  {
    tier: 8,
    name: 'Safety Hazard',
    tag: 'Top 10%',
    criteria: '6+ active months, 2+/week, 90+ sets, 40+ compound working sets, 1.25x BW compound (or 100 kg) + 2 progressed lifts, score 66+, last 30 days',
  },
  {
    tier: 9,
    name: 'Beast',
    tag: 'Top 5%',
    criteria: '9+ active months, 2.25+/week, 130+ sets, 60+ compound working sets, 1.5x BW compound (or 130 kg) + 2 progressed lifts, score 74+, last 21 days',
  },
  {
    tier: 10,
    name: 'Chief Lifting Officer',
    tag: 'Top 1%',
    criteria: '12+ active months, 2.5+/week, 180+ sets, 80+ compound working sets, 2.0x BW compound (or 170 kg) + 3 progressed lifts and 50% progression, score 82+, last 14 days',
  },
];

// Gates for tiers 2-10. Weights shift from consistency in low tiers to strength
// in the top tiers. Tier 1 is handled separately to keep it rare.
const RANK_RULES = [
  null,
  null,
  {
    minMonths: 1,
    minPerWeek: 0,
    minSets: 0,
    minCompoundSets: 0,
    minScore: 0,
    maxInactiveDays: Infinity,
    minRatio: 0,
    minCompoundKg: 0,
    minProgressed: 0,
    minProgressionRate: 0,
    fallbackProgressed: 0,
    fallbackRate: 0,
  },
  {
    minMonths: 1,
    minPerWeek: 1,
    minSets: 3,
    minCompoundSets: 0,
    minScore: 15,
    maxInactiveDays: 180,
    minRatio: 0,
    minCompoundKg: 0,
    minProgressed: 0,
    minProgressionRate: 0,
    fallbackProgressed: 0,
    fallbackRate: 0,
  },
  {
    minMonths: 2,
    minPerWeek: 1.5,
    minSets: 15,
    minCompoundSets: 0,
    minScore: 30,
    maxInactiveDays: 120,
    minRatio: 0,
    minCompoundKg: 0,
    minProgressed: 0,
    minProgressionRate: 0,
    fallbackProgressed: 0,
    fallbackRate: 0,
  },
  {
    minMonths: 3,
    minPerWeek: 2,
    minSets: 30,
    minCompoundSets: 0,
    minScore: 45,
    maxInactiveDays: 60,
    minRatio: 0,
    minCompoundKg: 0,
    minProgressed: 0,
    minProgressionRate: 0,
    fallbackProgressed: 0,
    fallbackRate: 0,
  },
  {
    minMonths: 3,
    minPerWeek: 1.5,
    minSets: 35,
    minCompoundSets: 15,
    minScore: 48,
    maxInactiveDays: 45,
    minRatio: 0.75,
    minCompoundKg: 60,
    minProgressed: 0,
    minProgressionRate: 0,
    fallbackProgressed: 1,
    fallbackRate: 0,
  },
  {
    minMonths: 4,
    minPerWeek: 1.75,
    minSets: 60,
    minCompoundSets: 25,
    minScore: 56,
    maxInactiveDays: 35,
    minRatio: 1.0,
    minCompoundKg: 80,
    minProgressed: 1,
    minProgressionRate: 0,
    fallbackProgressed: 1,
    fallbackRate: 0,
  },
  {
    minMonths: 6,
    minPerWeek: 2,
    minSets: 90,
    minCompoundSets: 40,
    minScore: 66,
    maxInactiveDays: 30,
    minRatio: 1.25,
    minCompoundKg: 100,
    minProgressed: 2,
    minProgressionRate: 0.25,
    fallbackProgressed: 2,
    fallbackRate: 0.25,
  },
  {
    minMonths: 9,
    minPerWeek: 2.25,
    minSets: 130,
    minCompoundSets: 60,
    minScore: 74,
    maxInactiveDays: 21,
    minRatio: 1.5,
    minCompoundKg: 130,
    minProgressed: 2,
    minProgressionRate: 0.35,
    fallbackProgressed: 2,
    fallbackRate: 0.35,
  },
  {
    minMonths: 12,
    minPerWeek: 2.5,
    minSets: 180,
    minCompoundSets: 80,
    minScore: 82,
    maxInactiveDays: 14,
    minRatio: 2.0,
    minCompoundKg: 170,
    minProgressed: 3,
    minProgressionRate: 0.5,
    fallbackProgressed: 3,
    fallbackRate: 0.5,
  },
];

// Weights move from showing up in low tiers to strength in top tiers.
function getRankBandWeights(tier) {
  if (tier <= 5) return { consistency: 0.65, volume: 0.25, strength: 0.1 };
  if (tier <= 7) return { consistency: 0.4, volume: 0.25, strength: 0.35 };
  return { consistency: 0.25, volume: 0.2, strength: 0.55 };
}

function clampScore(value) {
  return Math.max(0, Math.min(100, value));
}

function percentScore(value, target) {
  return target > 0 ? clampScore((value / target) * 100) : 0;
}

// Count lifts where the newest month improved on the oldest month's top weight
// or total volume. A verified PR also counts as one progressed lift.
function getProgressionStats(perExercise) {
  let eligible = 0;
  let progressed = 0;

  for (const item of perExercise || []) {
    const sessions = (item.sessions || [])
      .filter((session) => session.month !== 'Unknown' && session.totalSets > 0)
      .slice()
      .sort((a, b) => compareMonthsDesc(a.month, b.month));
    if (sessions.length < 2) continue;
    eligible += 1;

    const newest = sessions[0];
    const oldest = sessions[sessions.length - 1];
    const topGrew =
      newest.topWeightKg > oldest.topWeightKg &&
      (newest.topWeightKg - oldest.topWeightKg) / Math.max(oldest.topWeightKg, 1) >= 0.02;
    const volumeGrew =
      newest.totalWeightKg > oldest.totalWeightKg &&
      (newest.totalWeightKg - oldest.totalWeightKg) / Math.max(oldest.totalWeightKg, 1) >= 0.05;
    if (topGrew || volumeGrew || item.verifiedPr) progressed += 1;
  }

  return { eligible, progressed, rate: eligible > 0 ? progressed / eligible : 0 };
}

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

// Match each user to one of the 10 tiers with a deterministic score and strict
// gates. Lower tiers favor showing up. Top tiers require strength, volume,
// compound work, progression, recent activity, and sustained history.
function getRank(options) {
  const workoutCount = Math.max(0, Number(options.workoutCount) || 0);
  const inactiveDays = Math.max(0, Number(options.inactiveDays) || 0);
  const monthsActive = Math.max(0, Number(options.monthsActive) || 0);
  const spanDays = Math.max(0, Number(options.spanDays) || 0);
  const workoutsPerWeek = Math.max(0, Number(options.workoutsPerWeek) || 0);
  const workoutsPerMonth = Math.max(0, Number(options.workoutsPerMonth) || 0);
  const topLiftKg = Math.max(0, Number(options.topLiftKg) || 0);
  const totalVolumeKg = Math.max(0, Number(options.totalVolumeKg) || 0);
  const totalSets = Math.max(0, Number(options.totalSets) || 0);
  const workingSets = Math.max(0, Number(options.workingSets) || 0);
  const compoundWorkingSets = Math.max(0, Number(options.compoundWorkingSets) || 0);
  const progression = options.progression || { eligible: 0, progressed: 0, rate: 0 };
  const progressionEligible = Math.max(0, Number(progression.eligible) || 0);
  const progressed = Math.max(0, Number(progression.progressed) || 0);
  const progressionRate = progressionEligible > 0 ? progressed / progressionEligible : 0;
  const bodyweightKg = Number(options.bodyweightKg);
  const hasBodyweight = Number.isFinite(bodyweightKg) && bodyweightKg > 0;
  const verifiedPr = Boolean(options.verifiedPr);

  function pick(tier, basis, score) {
    return { ...RANK_TIERS[tier - 1], basis, ...(score ? { score } : {}) };
  }

  // Discord Mod stays rare: zero workouts, one workout total, or minimal
  // logging with a long gap. A short break alone does not drop a strong lifter here.
  if (workoutCount === 0) return pick(1, 'no workouts logged');
  if (workoutCount <= 1) return pick(1, 'near-zero logging: 1 workout total');
  if (workoutsPerWeek < 0.25 && inactiveDays >= 30) {
    return pick(1, 'minimal logging with a long gap');
  }

  const spanMonths = Math.max(1, spanDays / 30.44);
  const timeScore = percentScore(monthsActive, 12);
  const frequencyScore = percentScore(workoutsPerWeek, 3);
  const sustainedScore = clampScore((monthsActive / spanMonths) * 100);
  const recentScore =
    inactiveDays <= 14 ? 100 : inactiveDays <= 30 ? 80 : inactiveDays <= 60 ? 50 : inactiveDays <= 90 ? 20 : 0;
  const consistency = clampScore(
    0.35 * timeScore + 0.25 * frequencyScore + 0.25 * sustainedScore + 0.15 * recentScore
  );

  const setsScore = percentScore(totalSets, 240);
  const volumeLoadScore = percentScore(totalVolumeKg, 60000);
  const workingScore = percentScore(workingSets, 180);
  const volume = clampScore(0.45 * setsScore + 0.35 * volumeLoadScore + 0.2 * workingScore);

  const ratio = hasBodyweight ? topLiftKg / bodyweightKg : 0;
  const ratioScore = hasBodyweight ? percentScore(ratio, 2.0) : 0;
  const compoundScore = percentScore(topLiftKg, 170);
  const progressionScore = clampScore(
    50 * Math.min(1, progressed / 3) + 50 * progressionRate + (verifiedPr ? 5 : 0)
  );
  const strength = clampScore(
    hasBodyweight
      ? 0.75 * ratioScore + 0.15 * compoundScore + 0.1 * progressionScore
      : 0.7 * compoundScore + 0.3 * progressionScore
  );

  const scores = {
    consistency: round(consistency, 1),
    volume: round(volume, 1),
    strength: round(strength, 1),
  };

  function scoreFor(tier) {
    const weights = getRankBandWeights(tier);
    return {
      weights,
      index: round(
        weights.consistency * consistency + weights.volume * volume + weights.strength * strength,
        1
      ),
    };
  }

  function buildBasis(tier, scoreInfo) {
    const parts = [
      `score ${scoreInfo.index}/100 (consistency ${scores.consistency}, volume ${scores.volume}, strength ${scores.strength})`,
      `${monthsActive} active ${monthsActive === 1 ? 'month' : 'months'}`,
      `${workoutCount} ${workoutCount === 1 ? 'workout' : 'workouts'}`,
      `${totalSets} sets`,
      `${compoundWorkingSets} compound working sets`,
    ];
    if (hasBodyweight) {
      parts.push(
        `${formatNumber(ratio, 2)}x BW compound (${formatNumber(topLiftKg, 1)} kg / ${formatNumber(bodyweightKg, 1)} kg)`
      );
    } else {
      parts.push(`${formatNumber(topLiftKg, 1)} kg compound (no bodyweight)`);
    }
    if (progressionEligible > 0) {
      parts.push(`${progressed}/${progressionEligible} lifts progressed`);
    } else {
      parts.push('no repeat-session progression yet');
    }
    parts.push(`last workout ${inactiveDays}d ago`);
    return parts.join(' · ');
  }

  for (let tier = 10; tier >= 2; tier -= 1) {
    const rule = RANK_RULES[tier];
    if (!rule) continue;
    if (monthsActive < rule.minMonths) continue;
    if (workoutsPerWeek < rule.minPerWeek) continue;
    if (totalSets < rule.minSets) continue;
    if (compoundWorkingSets < rule.minCompoundSets) continue;
    if (inactiveDays > rule.maxInactiveDays) continue;
    if (progressed < rule.minProgressed || progressionRate < rule.minProgressionRate) continue;

    const scoreInfo = scoreFor(tier);
    if (scoreInfo.index < rule.minScore) continue;

    if (rule.minRatio > 0) {
      if (hasBodyweight) {
        if (ratio < rule.minRatio) continue;
      } else {
        const fallbackPass =
          topLiftKg >= rule.minCompoundKg &&
          progressed >= rule.fallbackProgressed &&
          progressionRate >= rule.fallbackRate;
        if (!fallbackPass) continue;
      }
    }

    return pick(tier, buildBasis(tier, scoreInfo), {
      index: scoreInfo.index,
      ...scores,
      weights: scoreInfo.weights,
    });
  }

  const fallbackScore = scoreFor(2);
  return pick(2, buildBasis(2, fallbackScore), {
    index: fallbackScore.index,
    ...scores,
    weights: fallbackScore.weights,
  });
}

function monthIndex(monthKey) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return Number(match[1]) * 12 + (month - 1);
}

// Per-exercise Base 1-3 tier. Uses only that exercise's own sets, reps,
// weight, and volume. The 10-tier ladder is for the overall rank only.
function getExerciseBaseTier(item) {
  const sets = Math.max(0, Number(item && item.totalSets) || 0);
  const reps = Math.max(0, Number(item && item.totalReps) || 0);
  const volume = Math.max(0, Number(item && item.totalWeightKg) || 0);
  const top = Math.max(0, Number(item && item.topWeightKg) || 0);

  if (
    sets >= 16 &&
    reps >= 100 &&
    (volume >= 8000 || top >= 60 || (volume === 0 && reps >= 180))
  ) {
    return { tier: 3, name: 'Base 3' };
  }
  if (
    sets >= 8 &&
    reps >= 40 &&
    (volume >= 2500 || top >= 30 || (volume === 0 && reps >= 60))
  ) {
    return { tier: 2, name: 'Base 2' };
  }
  return { tier: 1, name: 'Base 1' };
}

function areAdjacentMonths(a, b) {
  const leftIndex = monthIndex(a);
  const rightIndex = monthIndex(b);
  if (leftIndex === null || rightIndex === null) return false;
  return rightIndex - leftIndex === 1;
}

const MAIN_MUSCLE_GROUPS = [
  { key: 'legs', day: 'Leg', label: 'Legs', keys: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { key: 'back', day: 'Back', label: 'Back', keys: ['back'] },
  { key: 'chest', day: 'Chest', label: 'Chest', keys: ['chest'] },
  { key: 'shoulders', day: 'Shoulder', label: 'Shoulders', keys: ['shoulders'] },
  { key: 'arms', day: 'Arm', label: 'Arms', keys: ['biceps', 'triceps'] },
  { key: 'core', day: 'Core', label: 'Core', keys: ['core'] },
];

// Find real workout patterns that drive targeted quotes. Each bucket uses
// actual logged numbers. Progress in reps, weight, or volume blocks a stall.
function detectInsights({
  overall,
  topExercises,
  perExercise,
  inactiveDays,
  pushSets,
  legSets,
  backSets,
  latestMonth,
  setsByMuscle,
  verifiedPr,
}) {
  const insights = {
    neverHit: [],
    onOff: [],
    recentRegular: [],
    rising: [],
    stall: [],
    gap: null,
    imbalance: null,
    lowVolume: null,
    hasAny: false,
  };

  const byName = new Map(perExercise.map((item) => [item.name.toLowerCase(), item]));
  const topItems = (topExercises || [])
    .map((item) => byName.get(String(item.name || '').toLowerCase()))
    .filter(Boolean);
  const muscleTotals = setsByMuscle || {};
  const latestIdx = monthIndex(latestMonth);

  // Never hit yet: a main muscle group with 0 logged sets.
  if (overall.totalSets > 0) {
    for (const group of MAIN_MUSCLE_GROUPS) {
      const groupSets = group.keys.reduce((sum, key) => sum + (muscleTotals[key] || 0), 0);
      if (groupSets === 0) {
        insights.neverHit.push({ key: group.key, day: group.day, label: group.label });
      }
    }
  }

  for (const item of topItems) {
    const exercise = getExerciseLabel(item.name);
    const sessions = (item.sessions || [])
      .filter((session) => session.month !== 'Unknown')
      .slice()
      .sort((a, b) => a.month.localeCompare(b.month));
    if (sessions.length < 2) continue;

    const firstIdx = monthIndex(sessions[0].month);
    const lastIdx = monthIndex(sessions[sessions.length - 1].month);
    const hasGap =
      firstIdx !== null && lastIdx !== null && lastIdx - firstIdx + 1 > sessions.length;
    const hasMonthJump = sessions.some((session, index) => {
      if (index === 0) return false;
      const prevIdx = monthIndex(sessions[index - 1].month);
      const nextIdx = monthIndex(session.month);
      return prevIdx !== null && nextIdx !== null && nextIdx - prevIdx > 1;
    });

    if (hasGap || hasMonthJump) {
      insights.onOff.push({
        exercise,
        months: sessions.length,
        span: firstIdx !== null && lastIdx !== null ? lastIdx - firstIdx + 1 : sessions.length,
      });
    }

    // Recently started hitting regularly: no gaps, all sessions in the last two months.
    if (!hasGap && !hasMonthJump && latestIdx !== null) {
      const allRecent = sessions.every((session) => {
        const idx = monthIndex(session.month);
        return idx !== null && idx >= latestIdx - 1 && idx <= latestIdx;
      });
      const workoutCount = sessions.reduce(
        (sum, session) => sum + (session.workoutCount || 0),
        0
      );
      if (allRecent && workoutCount >= 2) {
        insights.recentRegular.push({ exercise, months: sessions.length, workoutCount });
      }
    }

    const latest = sessions[sessions.length - 1];
    const earlier = sessions.slice(0, -1);
    let risingThisExercise = false;

    // Actively progressing: more weight, more reps at the same weight, or more volume.
    if (earlier.length) {
      const previousBestKg = earlier.reduce(
        (max, session) => Math.max(max, session.topWeightKg || 0),
        0
      );
      const previousBestVolume = earlier.reduce(
        (max, session) => Math.max(max, session.totalWeightKg || 0),
        0
      );
      const sameWeightEarlier = earlier.filter(
        (session) => session.topWeightKg === latest.topWeightKg
      );
      const previousTopReps = sameWeightEarlier.reduce(
        (max, session) => Math.max(max, session.topReps || 0),
        0
      );

      if (latest.topWeightKg > previousBestKg) {
        risingThisExercise = true;
        insights.rising.push({
          exercise,
          type: 'weight',
          topWeightKg: latest.topWeightKg,
          previousBestKg,
          topReps: latest.topReps,
          previousTopReps,
        });
      } else if (sameWeightEarlier.length && latest.topReps > previousTopReps) {
        risingThisExercise = true;
        insights.rising.push({
          exercise,
          type: 'reps',
          topWeightKg: latest.topWeightKg,
          previousBestKg,
          topReps: latest.topReps,
          previousTopReps,
        });
      } else if (
        latest.totalWeightKg > previousBestVolume &&
        latest.topWeightKg >= previousBestKg &&
        latest.topReps >= previousTopReps
      ) {
        risingThisExercise = true;
        insights.rising.push({
          exercise,
          type: 'volume',
          topWeightKg: latest.topWeightKg,
          previousBestKg,
          topReps: latest.topReps,
          previousTopReps,
          totalWeightKg: latest.totalWeightKg,
          previousBestVolume,
        });
      }
    }

    // Genuine stall: same top weight, no more reps, and no more volume for 2+ months.
    let bestRun = null;
    let run = [sessions[0]];
    for (let i = 1; i < sessions.length; i += 1) {
      const prev = sessions[i - 1];
      const current = sessions[i];
      if (!areAdjacentMonths(prev.month, current.month)) {
        run = [current];
        continue;
      }
      const sameWeight = current.topWeightKg === prev.topWeightKg;
      const repsNotUp = current.topReps <= prev.topReps;
      const volumeNotUp = current.totalWeightKg <= prev.totalWeightKg;
      if (sameWeight && repsNotUp && volumeNotUp) {
        run.push(current);
      } else {
        run = [current];
      }
      if (run.length >= 2 && (!bestRun || run.length > bestRun.length)) {
        bestRun = run.slice();
      }
    }
    if (bestRun && !risingThisExercise) {
      const last = bestRun[bestRun.length - 1];
      insights.stall.push({
        exercise,
        reps: last.topReps || 0,
        months: bestRun.length,
        topWeightKg: last.topWeightKg,
      });
    }
  }

  if (inactiveDays >= 7) insights.gap = { days: inactiveDays };
  if (pushSets >= 6 && pushSets >= legSets * 1.5) {
    insights.imbalance = { pushSets, legSets, backSets };
  }
  const setsPerWorkout =
    overall.workoutCount > 0 ? overall.totalSets / overall.workoutCount : 0;
  if (overall.workoutCount > 0 && setsPerWorkout < 9) {
    insights.lowVolume = { setsPerWorkout };
  }

  insights.hasAny = Boolean(
    insights.neverHit.length ||
      insights.onOff.length ||
      insights.recentRegular.length ||
      insights.rising.length ||
      insights.stall.length ||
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

// Stable hash for deterministic joke picks from actual workout metrics.
function hashString(value) {
  let hash = 2166136261;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickSeeded(list, seed) {
  if (!Array.isArray(list) || !list.length) return null;
  return list[hashString(seed) % list.length];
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
    const criticizeLine = cleanLine(criticize);
    const motivateLine = cleanLine(motivate);
    if (!criticizeLine && !motivateLine) return;
    seenSet.add(key);
    if (!groupMap.has(anchorKey)) groupMap.set(anchorKey, []);
    const modes = [];
    if (criticizeLine) modes.push('criticize');
    if (motivateLine) modes.push('motivate');
    groupMap.get(anchorKey).push({
      title,
      criticize: criticizeLine,
      motivate: motivateLine,
      modes,
      // Kept for older code that reads subtitle or tagline.
      subtitle: criticizeLine || motivateLine,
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

  // Real-data quotes come first. Each bucket uses a deterministic data-to-joke
  // pick: the observation comes from the log, and the punchline is selected from
  // a small list by a hash of the actual numbers. Criticize items exist only for
  // real gaps or fallacies. Positive progress is Motivate-only.
  if (insights && insights.hasAny) {
    const topExercise = exercises[0] || null;
    const topExerciseLabel = topExercise ? getExerciseLabel(topExercise.name) : '';
    const topExercisePhrase = topExercise ? getExercisePhrase(topExercise.name) : '';
    const topAnchorKey = `exercise:${topExerciseLabel.toLowerCase()}`;
    const topAnchorWord = topExercisePhrase
      ? topExercisePhrase.split(' ')[0].toLowerCase()
      : 'bench';
    let hasCriticizeData = false;

    // Never hit yet: a main muscle group with 0 sets.
    for (const miss of (insights.neverHit || []).slice(0, 3)) {
      const seed = `neverHit|${miss.key}|${overall.totalSets}|${topExerciseLabel}`;
      const jokes = [
        {
          ending: 'Ghost',
          criticize: `0 sets for ${miss.label} so far. ${miss.label} has filed a missing person report.`,
          motivate: `0 sets for ${miss.label}. One exercise and two sets this week ends the silence.`,
        },
        {
          ending: 'Vacancy',
          criticize: `0 sets for ${miss.label} in the whole log. The ${miss.label.toLowerCase()} slot is still waiting for a tenant.`,
          motivate: `The ${miss.label.toLowerCase()} slot is empty. Book one exercise and two sets this week.`,
        },
        {
          ending: 'Inbox',
          criticize: `0 sets for ${miss.label}. The ${miss.label.toLowerCase()} workout is still sitting unread in your inbox.`,
          motivate: `Open the ${miss.label.toLowerCase()} workout. One exercise and two sets is enough to start.`,
        },
      ];
      const joke = pickSeeded(jokes, seed);
      hasCriticizeData = true;
      addDataTitle(
        `${miss.day} Day ${joke.ending}`,
        joke.criticize,
        joke.motivate,
        `muscle:${miss.key}`,
        miss.day.toLowerCase()
      );
    }

    // Hit on-and-off: gaps between logged months for the same exercise.
    for (const item of (insights.onOff || []).slice(0, 3)) {
      const phrase = getExercisePhrase(item.exercise);
      const seed = `onOff|${item.exercise}|${item.months}|${item.span}|${overall.workoutCount}`;
      const jokes = [
        {
          ending: 'Cameo',
          criticize: `${item.exercise} appears in ${item.months} months with gaps between. The bar cannot tell if you are dating or just passing through.`,
          motivate: `Two fixed days for ${item.exercise} would turn the cameo into a real habit.`,
        },
        {
          ending: 'Sightseer',
          criticize: `${item.exercise} shows up in ${item.months} months and vanishes in between. The bar has started charging tourist rates.`,
          motivate: `Give ${item.exercise} a fixed weekly slot and the bar will stop asking for a passport.`,
        },
        {
          ending: 'Rotation',
          criticize: `${item.exercise} rotates in and out of ${item.months} months. The bar would like a fixed weekly appointment.`,
          motivate: `Put ${item.exercise} on the same two days each week and keep the appointment.`,
        },
      ];
      const joke = pickSeeded(jokes, seed);
      hasCriticizeData = true;
      addDataTitle(
        composeTitle(phrase, 'Gym', joke.ending),
        joke.criticize,
        joke.motivate,
        `exercise:${item.exercise.toLowerCase()}`,
        phrase.split(' ')[0].toLowerCase()
      );
    }

    // Recently started hitting regularly: positive habit, Motivate-only.
    for (const item of (insights.recentRegular || []).slice(0, 3)) {
      const phrase = getExercisePhrase(item.exercise);
      const seed = `recent|${item.exercise}|${item.months}|${item.workoutCount}|${overall.workoutCount}`;
      const jokes = [
        {
          ending: 'Honeymoon',
          motivate: `${item.exercise} logged ${item.workoutCount} workouts over ${item.months} months. The honeymoon phase is still in beta, so keep the streak.`,
        },
        {
          ending: 'Streak',
          motivate: `${item.months} months of ${item.exercise} in a row with ${item.workoutCount} workouts. Keep the streak and add one rep when it feels easy.`,
        },
        {
          ending: 'Rhythm',
          motivate: `${item.exercise} has ${item.months} clean months in a row and ${item.workoutCount} workouts. That is a rhythm. Protect it.`,
        },
      ];
      const joke = pickSeeded(jokes, seed);
      addDataTitle(
        composeTitle(phrase, 'Gym', joke.ending),
        '',
        joke.motivate,
        `exercise:${item.exercise.toLowerCase()}`,
        phrase.split(' ')[0].toLowerCase()
      );
    }

    // Genuinely stalled: same weight, reps, and volume for 2+ months.
    for (const stall of (insights.stall || []).slice(0, 3)) {
      const phrase = getExercisePhrase(stall.exercise);
      const topLabel =
        stall.topWeightKg > 0
          ? `${formatNumber(stall.topWeightKg, 1)} kg for ${stall.reps} reps`
          : `${stall.reps} reps`;
      const seed = `stall|${stall.exercise}|${stall.topWeightKg}|${stall.reps}|${stall.months}`;
      const jokes = [
        {
          ending: 'Rerun',
          criticize: `Same ${topLabel} on ${stall.exercise}, ${stall.months} months in a row. The bar has seen this rerun before.`,
          motivate: `${stall.months} months locked on ${stall.exercise}. Add one rep or a small plate to break the rerun.`,
        },
        {
          ending: 'Wall',
          criticize: `Same ${topLabel} on ${stall.exercise} for ${stall.months} months. The wall is not moving, and neither are the plates.`,
          motivate: `${stall.months} months on the same ${stall.exercise} numbers. Change one thing this week: one rep or a small plate.`,
        },
        {
          ending: 'Loop',
          criticize: `Same ${topLabel} on ${stall.exercise} for ${stall.months} months. The log has entered a loop.`,
          motivate: `${stall.months} months in the same ${stall.exercise} loop. Break it with one extra rep.`,
        },
      ];
      const joke = pickSeeded(jokes, seed);
      hasCriticizeData = true;
      addDataTitle(
        composeTitle(phrase, 'Gym', joke.ending),
        joke.criticize,
        joke.motivate,
        `exercise:${stall.exercise.toLowerCase()}`,
        phrase.split(' ')[0].toLowerCase()
      );
    }

    if (insights.gap && topExercise) {
      const seed = `gap|${insights.gap.days}|${topExerciseLabel}|${overall.workoutCount}`;
      const jokes = [
        {
          ending: 'MIA',
          criticize: `${insights.gap.days} days since your last session. The rack has started charging rent.`,
          motivate: 'Break is over. Get back under the bar and knock out session one.',
        },
        {
          ending: 'Dust',
          criticize: `${insights.gap.days} days since your last session. The bar has a light layer of dust and a strong opinion.`,
          motivate: 'Dust off the bar. One short session is enough to restart the habit.',
        },
        {
          ending: 'Notice',
          criticize: `${insights.gap.days} days since your last session. The gym has sent a wellness check.`,
          motivate: 'Answer the check-in with one short session this week.',
        },
      ];
      const joke = pickSeeded(jokes, seed);
      hasCriticizeData = true;
      addDataTitle(
        composeTitle(topExercisePhrase, 'Gym', joke.ending),
        joke.criticize,
        joke.motivate,
        topAnchorKey,
        topAnchorWord
      );
    }

    // Honest imbalance: uses exact push and leg set counts, and mentions back
    // only when back sets are also low.
    if (insights.imbalance) {
      const { pushSets, legSets, backSets } = insights.imbalance;
      const backLow = typeof backSets === 'number' && backSets < pushSets * 0.6;
      const backNote = backLow ? ` Back has ${backSets} sets too.` : '';
      const seed = `imbalance|${pushSets}|${legSets}|${backSets}|${overall.workoutCount}`;
      const jokes = [
        {
          ending: 'Strike',
          criticize: `You logged ${pushSets} push sets and ${legSets} leg sets.${backNote} Legs have filed for a union rep.`,
          motivate: `Push work is ahead of legs: ${pushSets} sets to ${legSets}.${backLow ? ` Back has ${backSets} sets.` : ''} Give each gap two more sets this week.`,
        },
        {
          ending: 'Memo',
          criticize: `You logged ${pushSets} push sets and ${legSets} leg sets.${backNote} Legs missed the memo and the workout.`,
          motivate: `Push work is ahead of legs: ${pushSets} sets to ${legSets}.${backLow ? ` Back has ${backSets} sets.` : ''} Put legs on the calendar twice this week.`,
        },
        {
          ending: 'Invoice',
          criticize: `You logged ${pushSets} push sets and ${legSets} leg sets.${backNote} The leg bill is past due.`,
          motivate: `Push work is ahead of legs: ${pushSets} sets to ${legSets}.${backLow ? ` Back has ${backSets} sets.` : ''} Pay the leg bill with two extra sets.`,
        },
      ];
      const joke = pickSeeded(jokes, seed);
      hasCriticizeData = true;
      addDataTitle(`Leg Day ${joke.ending}`, joke.criticize, joke.motivate, 'muscle:legs', 'leg');
    }

    // Actively progressing: positive progress, Motivate-only.
    for (const rise of (insights.rising || []).slice(0, 3)) {
      const phrase = getExercisePhrase(rise.exercise);
      const seed = `rising|${rise.exercise}|${rise.type}|${rise.topWeightKg}|${rise.previousBestKg}|${rise.topReps}|${rise.previousTopReps}|${rise.totalWeightKg || 0}|${rise.previousBestVolume || 0}`;
      let jokes;
      if (rise.type === 'reps') {
        const atWeight =
          rise.topWeightKg > 0
            ? `at ${formatNumber(rise.topWeightKg, 1)} kg`
            : 'at the same weight';
        jokes = [
          {
            ending: 'Inflation',
            motivate: `Reps on ${rise.exercise} went from ${rise.previousTopReps} to ${rise.topReps} ${atWeight}. That is real progress, buddy. Keep the weight and add one more.`,
          },
          {
            ending: 'Bonus',
            motivate: `${rise.topReps} reps on ${rise.exercise} ${atWeight}, up from ${rise.previousTopReps}. That is real progress, buddy. Add one more rep next time.`,
          },
          {
            ending: 'Multiplier',
            motivate: `More reps on ${rise.exercise}: ${rise.previousTopReps} to ${rise.topReps} ${atWeight}. That is real progress, buddy. Keep the weight steady.`,
          },
        ];
      } else if (rise.type === 'volume') {
        jokes = [
          {
            ending: 'Escalation',
            motivate: `Total weight on ${rise.exercise} grew from ${formatNumber(rise.previousBestVolume, 1)} kg to ${formatNumber(rise.totalWeightKg, 1)} kg. That is real progress, buddy. Keep the reps clean.`,
          },
          {
            ending: 'Payload',
            motivate: `More total weight on ${rise.exercise}: ${formatNumber(rise.previousBestVolume, 1)} kg to ${formatNumber(rise.totalWeightKg, 1)} kg. That is real progress, buddy. Keep building.`,
          },
          {
            ending: 'Freight',
            motivate: `The ${rise.exercise} tonnage rose to ${formatNumber(rise.totalWeightKg, 1)} kg from ${formatNumber(rise.previousBestVolume, 1)} kg. That is real progress, buddy. Keep the form sharp.`,
          },
        ];
      } else {
        const from =
          rise.previousBestKg > 0
            ? `${formatNumber(rise.previousBestKg, 1)} kg`
            : 'your old best';
        jokes = [
          {
            ending: 'Crawl',
            motivate: `Top weight on ${rise.exercise} moved from ${from} to ${formatNumber(rise.topWeightKg, 1)} kg. That is real progress, buddy. Add a rep before more plates.`,
          },
          {
            ending: 'Climb',
            motivate: `New top weight on ${rise.exercise}: ${from} to ${formatNumber(rise.topWeightKg, 1)} kg. That is real progress, buddy. Now own that weight for a full set.`,
          },
          {
            ending: 'Uptick',
            motivate: `${rise.exercise} top weight rose from ${from} to ${formatNumber(rise.topWeightKg, 1)} kg. That is real progress, buddy. Add a rep before more plates.`,
          },
        ];
      }
      const joke = pickSeeded(jokes, seed);
      addDataTitle(
        composeTitle(phrase, 'Gym', joke.ending),
        '',
        joke.motivate,
        `exercise:${rise.exercise.toLowerCase()}`,
        phrase.split(' ')[0].toLowerCase()
      );
    }

    if (insights.lowVolume && topExercise) {
      const avgSets = formatNumber(insights.lowVolume.setsPerWorkout, 1);
      const seed = `lowVolume|${avgSets}|${overall.totalSets}|${overall.workoutCount}|${topExerciseLabel}`;
      const jokes = [
        {
          ending: 'Appetizer',
          criticize: `You average ${avgSets} sets per workout. The warm-up got top billing.`,
          motivate: 'You already show up. Add one set to your next session and let the log grow.',
        },
        {
          ending: 'Sample',
          criticize: `You average ${avgSets} sets per workout. The gym is starting to call this a free trial.`,
          motivate: 'Add one set to your next session. Clean reps, then go home.',
        },
        {
          ending: 'Teaser',
          criticize: `You average ${avgSets} sets per workout. The workout ends before the intro finishes.`,
          motivate: 'Give the next session one more set. Small extra work adds up.',
        },
      ];
      const joke = pickSeeded(jokes, seed);
      hasCriticizeData = true;
      addDataTitle(
        composeTitle(topExercisePhrase, 'Gym', joke.ending),
        joke.criticize,
        joke.motivate,
        topAnchorKey,
        topAnchorWord
      );
    }

    // If the log has positive patterns but no real gap, do not invent a roast.
    if (!hasCriticizeData) {
      const seed = `clean|${overall.workoutCount}|${overall.totalSets}|${overall.totalReps}|${overall.totalWeightKg}|${topExerciseLabel}`;
      const jokes = [
        {
          ending: 'Complete',
          criticize: 'All main muscle groups are present and nothing is stalled. There is no gap to roast. The log is annoyingly complete.',
          motivate: 'Everything is present and moving. Keep the routine boring and repeat it weekly.',
        },
        {
          ending: 'Detected',
          criticize: 'Every main muscle group is in the log and no lift is stalled. There is no real gap here. The bar is mildly disappointed.',
          motivate: 'The log is balanced. Keep the same schedule and add one rep where it feels easy.',
        },
        {
          ending: 'Boring',
          criticize: 'No missing muscle group, no stall, and no break. There is nothing to roast. Your log is boring in the best way.',
          motivate: 'Boring and consistent is a good sign. Keep the same days and protect the streak.',
        },
      ];
      const joke = pickSeeded(jokes, seed);
      addDataTitle(`Full Log ${joke.ending}`, joke.criticize, joke.motivate, 'user:log', 'full');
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
  const seed = [
    overall.workoutCount,
    overall.totalSets,
    overall.totalReps,
    overall.totalWeightKg,
    topExercises.map((item) => `${item.name}:${item.sets}`).join(','),
    topMuscles.map((item) => `${item.key}:${item.sets}`).join(','),
    insights ? JSON.stringify(insights) : '',
  ].join('|');
  const chosen = pool[hashString(seed) % pool.length];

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
  let distinctWorkoutCount = 0;
  let earliestTs = Infinity;
  let latestTs = 0;
  let overallVerifiedPr = false;
  let workingSets = 0;
  let compoundWorkingSets = 0;
  const seenWorkoutIds = new Set();

  for (const workout of workouts) {
    if (!workout || typeof workout !== 'object') continue;
    const workoutId = workout.id ?? workout.workout_id ?? null;
    if (workoutId !== null && workoutId !== undefined && workoutId !== '') {
      const idKey = String(workoutId);
      if (seenWorkoutIds.has(idKey)) continue;
      seenWorkoutIds.add(idKey);
    }
    const exercises = Array.isArray(workout.exercises) ? workout.exercises : [];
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
      const isCompound = isCompoundExercise(name);

      for (const set of sets) {
        if (isVerifiedPrSet(set)) {
          overallVerifiedPr = true;
          entry.verifiedPr = true;
        }
        const setWeight = Number(set && set.weight_kg);
        const setReps = Number(set && set.reps);
        if (
          Number.isFinite(setWeight) &&
          setWeight > 0 &&
          Number.isFinite(setReps) &&
          setReps > 0
        ) {
          workingSets += 1;
          if (isCompound) compoundWorkingSets += 1;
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
    distinctWorkoutCount += 1;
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

  const overall = summarize(overallAcc, distinctWorkoutCount);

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
      item.baseTier = getExerciseBaseTier(item);
      return item;
    })
  );

  // Exercise lists grouped by month. Used by the "This Month" filter.
  const perExerciseMonthly = {};
  for (const [month, monthExercises] of exerciseMonthAccs.entries()) {
    perExerciseMonthly[month] = sortExercises(
      Array.from(monthExercises.entries()).map(([key, entry]) => {
        const item = {
          name: entry.name,
          ...summarize(entry.acc, entry.workouts),
          sessions: [summarizeMonthSession(month, entry)],
        };
        item.baseTier = getExerciseBaseTier(item);
        return item;
      })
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

  // Overall rank uses all-time consistency, volume, compound work, progression,
  // and bodyweight strength. No total-volume-only fallback for top tiers.
  const compoundTopKg = perExercise.reduce(
    (max, item) =>
      isCompoundExercise(item.name) && item.topWeightKg > max ? item.topWeightKg : max,
    0
  );
  const progressionStats = getProgressionStats(perExercise);
  const overallRank = getRank({
    workoutCount: overall.workoutCount,
    inactiveDays,
    monthsActive,
    spanDays,
    workoutsPerWeek,
    workoutsPerMonth,
    topLiftKg: compoundTopKg,
    totalVolumeKg: overall.totalWeightKg,
    totalSets: overall.totalSets,
    workingSets,
    compoundWorkingSets,
    progression: progressionStats,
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
    backSets: setsByMuscle.back || 0,
    latestMonth,
    setsByMuscle,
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
    rankTiers: RANK_TIERS,
  };
}

module.exports = {
  calculateGymStats,
  COMPARERS,
  KG_PER_HONDA_CIVIC,
  KG_PER_GOLDEN_RETRIEVER,
  KG_PER_BANANA,
};
