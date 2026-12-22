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

const CATEGORY_LABELS = {
  bodyweight: 'Bodyweight',
  legs: 'Leg Day',
  push: 'Push Day',
  pull: 'Pull Day',
  upper: 'Upper Body',
  lower: 'Lower Body',
  cardio: 'Cardio',
  other: 'Everything',
};

// Nickname groups. Each group has a test on the stats context. Items can have
// one subtitle or a list of subtitles. Prefixes make extra titled variants.
const NICKNAME_GROUPS = [
  {
    key: 'rest',
    test: (ctx) => ctx.workoutCount === 0 || ctx.totalSets === 0,
    prefixes: ['Certified', 'Self-Appointed', 'Undefeated', 'Low-Key'],
    items: [
      {
        title: 'Professional Rest Day',
        subtitles: [
          'Zero sets logged. The couch remains undefeated.',
          'A masterclass in doing nothing on purpose.',
        ],
      },
      { title: "The Couch's MVP", subtitle: 'No workouts found. Recovery is still training, allegedly.' },
      { title: 'Ghost of the Gym', subtitle: 'Membership active. Presence unconfirmed.' },
      { title: 'Deload Specialist', subtitle: 'Your body needed a break. Your log took one too.' },
      { title: 'Benchwarmer Emeritus', subtitle: 'A lifetime of watching. Zero sets of doing.' },
      { title: 'Loaded With Potential', subtitle: 'The weights are ready when you are.' },
      { title: 'Horizontal Recovery Analyst', subtitle: 'Heart rate: resting. Outlook: horizontal.' },
      { title: 'Sofa Strength Coach', subtitle: 'You critique form from a seated position.' },
    ],
  },
  {
    key: 'starter',
    test: (ctx) => ctx.totalSets > 0 && (ctx.workoutCount <= 2 || ctx.totalWeightKg < 3000),
    prefixes: ['Fresh', 'Self-Appointed', 'Part-Time', 'Semi-Pro'],
    items: [
      { title: 'Fresh Meat With a Plan', subtitle: 'A few workouts in. The barbell is still deciding.' },
      { title: 'Rookie With a Notebook', subtitle: 'Every set gets written down. Every rep gets counted.' },
      { title: 'The Warm-Up Warrior', subtitle: 'Small numbers now. Big numbers later.' },
      { title: "New Year's Resolution", subtitle: 'The gym bag is packed. The habit is forming.' },
      { title: 'One Rep at a Time', subtitle: 'Early days, real effort.' },
      { title: 'Pre-Rookie', subtitle: 'Technically no longer a beginner. Technically.' },
      { title: 'Form Check Fanatic', subtitle: 'The bar is light. The standards are high.' },
    ],
  },
  {
    key: 'legendary',
    test: (ctx) => ctx.totalWeightKg >= 100000,
    prefixes: ['Certified', 'Undisputed', 'Industrial-Grade', 'Union-Approved'],
    items: [
      { title: 'Blueprint for a Landfill', subtitle: 'You lift in units that need an engineering review.' },
      { title: 'Mayor of Plate City', subtitle: 'The plates hold a meeting when you walk in.' },
      { title: 'Human Forklift', subtitle: 'Certified in three warehouses and one garage.' },
      { title: 'The Tonnage Truth', subtitle: 'Your warm-up has its own warm-up.' },
      { title: 'Iron Baron', subtitle: 'Your log reads like a shipping manifest.' },
      { title: 'Cargo Manifest', subtitle: 'Every workout needs a freight code.' },
      { title: 'The Load Limit', subtitle: 'Gym equipment files for hazard pay.' },
      { title: 'Freight Train With Feelings', subtitle: 'Slow to stop. Hard to forget.' },
    ],
  },
  {
    key: 'highVolume',
    test: (ctx) => ctx.totalWeightKg >= 25000,
    prefixes: ['Certified', 'Structural', 'Regional', 'Load-Bearing'],
    items: [
      { title: 'Freight Elevator', subtitle: 'People take the stairs when you are on the machine.' },
      { title: 'Load-Bearing Pillar', subtitle: 'The building code now includes your training log.' },
      { title: 'Crane Operator', subtitle: 'No license required. Just a log full of plates.' },
      { title: 'Structural Hazard', subtitle: 'Your total weight has its own permit requirements.' },
      { title: 'Dump Truck in Human Form', subtitle: 'The scale reads your total and asks for a raise.' },
      { title: 'Plate Cartel Boss', subtitle: 'You do not move weights. You relocate them.' },
      { title: 'Tonnage Technician', subtitle: 'Precision matters when the numbers get this big.' },
      { title: 'Warehouse Whisperer', subtitle: 'Inventory checks itself when you leave.' },
      { title: 'Stacked Ledger', subtitle: 'Every session adds another line to the heavy column.' },
    ],
  },
  {
    key: 'highReps',
    test: (ctx) => ctx.totalSets >= 50 || ctx.totalReps >= 400,
    prefixes: ['Certified', 'Serial', 'Turbo', 'Weekend'],
    items: [
      { title: 'Volume Dealer', subtitles: ['Sets stacked like plates. Reps counted like savings.', 'The counter files a complaint at the end of each week.'] },
      { title: 'Repetition Menace', subtitle: 'One more set is a threat and a promise.' },
      { title: 'The Repetition Machine', subtitle: 'Someone should check your counter for wear.' },
      { title: 'Set Counter', subtitle: 'The log just keeps going.' },
      { title: 'Ten More Reps', subtitle: 'Five more minutes is a lie you enjoy.' },
      { title: 'Rep Economy', subtitle: 'You spend them freely and never go broke.' },
      { title: 'The Second Set Curse', subtitle: 'It always turns into five.' },
      { title: 'Endless Encore', subtitle: 'The last set is only a suggestion.' },
    ],
  },
  {
    key: 'highSets',
    test: (ctx) => ctx.totalSets >= 120,
    prefixes: ['Veteran', 'Relentless', 'Double-Shift'],
    items: [
      { title: 'Set Collector', subtitle: 'You never leave a set behind.' },
      { title: 'The Long Grind', subtitle: 'Momentum built from one tidy rep at a time.' },
      { title: 'Session Marathoner', subtitle: 'Other people finish. You keep going.' },
      { title: 'Rack Time Landlord', subtitle: 'You hold the equipment by the hour.' },
    ],
  },
  {
    key: 'marathon',
    test: (ctx) => ctx.workoutCount >= 20,
    prefixes: ['Lifer', 'Perpetual', 'Founding'],
    items: [
      { title: 'Gym Regular', subtitles: ['The staff knows your order and your shoe squeak.', 'Other members assume you work there.'] },
      { title: 'Calendar Enforcer', subtitle: 'Gym days are blocked in bold.' },
      { title: 'Streak Keeper', subtitle: 'Rest days need a written excuse.' },
      { title: 'The Routine', subtitle: 'Same time. Same rack. Same focus.' },
    ],
  },
  {
    key: 'consistent',
    test: (ctx) => ctx.workoutCount >= 8,
    prefixes: ['Regular', 'Scheduled', 'Habitual', 'Reliable'],
    items: [
      { title: 'Habit Builder', subtitle: 'Showing up is the main lift.' },
      { title: 'Weekly Fixture', subtitle: 'The calendar expects you and you deliver.' },
      { title: 'Momentum Merchant', subtitle: 'One good session pays for the next.' },
      { title: 'The Repeat Offender', subtitle: 'Back again, with the same plan and more weight.' },
    ],
  },
  {
    key: 'heavyLift',
    test: (ctx) => ctx.topLiftKg >= 140,
    prefixes: ['Certified', 'Three-Plate', 'Heavy-Iron'],
    items: [
      { title: 'Three-Plate Diplomat', subtitle: 'Negotiations start at 140 kg.' },
      { title: 'Bar Bender', subtitle: 'The bar has a slight bow. It is fine.' },
      { title: 'Heavy Set', subtitle: 'Warm-ups make onlookers nervous.' },
      { title: 'The Loadmaster', subtitle: 'You know exactly which plates fit before you load them.' },
      { title: 'Plate Whisperer', subtitle: 'Every plate has a first name and a job.' },
    ],
  },
  {
    key: 'bigLift',
    test: (ctx) => ctx.topLiftKg >= 80,
    prefixes: ['Certified', 'Respectable', 'One-Plate'],
    items: [
      { title: 'Respectable Heavy', subtitle: 'The big plates have started to notice you.' },
      { title: 'Bar Tamer', subtitle: 'The bend is small, but it is there.' },
      { title: 'Heavy Lifter in Training', subtitle: 'Big plates now share the bar with you.' },
      { title: 'The Loading Zone', subtitle: 'Chalk, plates, focus. In that order.' },
    ],
  },
  {
    key: 'legs',
    test: (ctx) => ctx.share('legs') >= 0.35,
    prefixes: ['Certified', 'Serial', 'Resident'],
    items: [
      { title: 'Quad Father', subtitle: 'Leg day is not a day. It is a lifestyle.' },
      { title: 'Squat Rack Sovereign', subtitle: 'The rack is yours. You have the chalk to prove it.' },
      { title: 'Leg Day Loyalist', subtitle: 'No skipped sessions. No excuses accepted.' },
      { title: 'Hamstring Historian', subtitle: 'You know exactly when the soreness arrives. To the hour.' },
      { title: 'Calf Raise Connoisseur', subtitle: 'Small muscle. Big opinions.' },
      { title: 'The Kneecap Whisperer', subtitle: 'Your knees have a direct line to your calendar.' },
      { title: 'Staircase Conqueror', subtitle: 'Elevators feel like cheating now.' },
      { title: 'Foundation Inspector', subtitle: 'Everything starts from the floor up.' },
    ],
  },
  {
    key: 'push',
    test: (ctx) => ctx.share('push') >= 0.35,
    prefixes: ['Certified', 'Serial', 'Resident'],
    items: [
      { title: 'Bench Press Baron', subtitle: 'The bench is yours. The rest of the gym is just waiting.' },
      { title: 'Push Day Prophet', subtitle: 'Chest, shoulders, triceps. The holy trinity of your week.' },
      { title: 'Shoulder Shelf', subtitle: 'Lateral raises until the T-shirts fit differently.' },
      { title: 'Triceps With a Side of Person', subtitle: 'Arms first. Everything else is a supporting character.' },
      { title: 'Overhead Optimist', subtitle: 'You press things up and expect them to stay.' },
      { title: 'Pressing Issue', subtitle: 'Every problem looks like a bench set.' },
      { title: 'Lockout Specialist', subtitle: 'The top of the rep is home.' },
    ],
  },
  {
    key: 'pull',
    test: (ctx) => ctx.share('pull') >= 0.35,
    prefixes: ['Certified', 'Serial', 'Resident'],
    items: [
      { title: 'Back Architect', subtitle: 'You build backs. And the occasional excuse to skip cardio.' },
      { title: 'Lat Pulldown Loyalist', subtitle: 'The cable stack knows your name and your grip.' },
      { title: 'Row Boat Captain', subtitle: 'You pull heavy. You row steady.' },
      { title: 'Deadlift Goblin', subtitle: 'You pick heavy things up and put them back down. Then repeat.' },
      { title: 'Grip Strength Gremlin', subtitle: 'Holding on is the whole personality.' },
      { title: 'Hinge Mechanic', subtitle: 'Hips back, chest proud, bar close.' },
      { title: 'Cable Stack Regular', subtitle: 'The pulldown pin never moves far from your weight.' },
    ],
  },
  {
    key: 'upper',
    test: (ctx) => ctx.share('upper') >= 0.35,
    prefixes: ['Certified', 'Serial', 'Resident'],
    items: [
      { title: 'Upper Body Specialist', subtitle: 'The lower half has filed a complaint.' },
      { title: 'Mirror Muscle Curator', subtitle: 'Just the muscles you can see in a selfie.' },
      { title: 'All Upper, No Lower', subtitle: 'Leg day is a rumour you choose not to confirm.' },
      { title: 'Sleeve Filler', subtitle: 'The T-shirt fit improved. The squat did not.' },
    ],
  },
  {
    key: 'lower',
    test: (ctx) => ctx.share('lower') >= 0.35,
    prefixes: ['Certified', 'Serial', 'Resident'],
    items: [
      { title: 'Lower Body Loyalist', subtitle: 'The floor gets more attention than the mirror.' },
      { title: 'Posterior Chain Gang', subtitle: 'Hinge, drive, repeat.' },
      { title: 'The Foundation', subtitle: 'Everything above is decorative.' },
      { title: 'Ground Floor Specialist', subtitle: 'Legs first. The view is fine from down here.' },
    ],
  },
  {
    key: 'bodyweight',
    test: (ctx) =>
      ctx.share('bodyweight') >= 0.35 || (ctx.totalWeightKg === 0 && ctx.totalSets > 0),
    prefixes: ['Certified', 'Undefeated', 'Freestyle'],
    items: [
      { title: "Gravity's Personal Enemy", subtitle: 'No plates needed. Just you and the floor.' },
      { title: 'Bodyweight Bandit', subtitle: 'Zero kilograms added. All kilograms of effort.' },
      { title: 'Pull-Up Purist', subtitle: 'The bar is the whole gym.' },
      { title: 'No Iron, No Problem', subtitle: 'Your body is the barbell.' },
      { title: 'Push-Up Philosopher', subtitle: 'Down is easy. Up has questions.' },
      { title: 'Floor Routine', subtitle: 'The mat knows your name.' },
      { title: 'Bar Hang Specialist', subtitle: 'Hanging on is a legitimate hobby.' },
    ],
  },
  {
    key: 'lowVolume',
    test: (ctx) =>
      ctx.workoutCount >= 1 &&
      ctx.workoutCount <= 3 &&
      ctx.totalWeightKg > 0 &&
      ctx.totalWeightKg < 10000,
    prefixes: ['Certified', 'Self-Appointed', 'Low-Key'],
    items: [
      { title: 'Minimalist With a Membership', subtitle: 'Few workouts, full intent.' },
      { title: 'Three Sets and a Dream', subtitle: 'Short sessions. Long term plan.' },
      { title: 'Efficiency Expert', subtitle: 'In and out. No small talk. Some lifting.' },
      { title: 'Lightweight Legend', subtitle: 'The numbers are small. The attitude is not.' },
    ],
  },
  {
    key: 'general',
    test: (ctx) => ctx.totalSets > 0,
    prefixes: ['Certified', 'Serial', 'Reliable', 'Low-Key'],
    items: [
      { title: 'Gym Rat', subtitles: ['No single obsession. Just a healthy love of lifting.', 'A balanced diet of iron and good intentions.'] },
      { title: 'Iron Enthusiast', subtitle: 'The gym is a habit, not a phase.' },
      { title: 'Barbell Believer', subtitle: 'Steel does not lie.' },
      { title: 'Plate Collector', subtitle: 'They see plates. You see a plan.' },
      { title: 'Rack Regular', subtitle: 'Same corner. Same effort. More weight.' },
      { title: 'All-Rounder', subtitle: 'A little of everything. A lot of effort.' },
      { title: 'General Practitioner of Gains', subtitle: 'Every muscle gets a fair hearing.' },
      { title: 'The Balanced Lifter', subtitle: 'No favourite muscle. Every set gets a vote.' },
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

const NO_PREFIX_PATTERN = /^(The|A|An|Certified|One|Two|Three|Ten|No|Zero|All)\s|^[^ ]+'s\s/i;

function expandGroup(group, overallRarity) {
  const prefixes = group.prefixes || [];
  const out = [];

  for (const raw of group.items) {
    const subs =
      Array.isArray(raw.subtitles) && raw.subtitles.length
        ? raw.subtitles
        : [raw.subtitle || ''];
    const rarity = raw.rarity ? maxRarity(raw.rarity, overallRarity) : overallRarity;

    out.push({ title: raw.title, subtitle: subs[0], rarity });

    if (NO_PREFIX_PATTERN.test(raw.title)) continue;

    prefixes.forEach((prefix, index) => {
      out.push({
        title: `${prefix} ${raw.title}`,
        subtitle: subs[(index + 1) % subs.length],
        rarity,
      });
    });
  }

  return out;
}

// Titles built from the user's top exercise and top muscle group.
function buildTraitItems(ctx, overallRarity) {
  if (ctx.totalSets === 0) return [];

  const items = [];
  const top = ctx.topExercise;

  if (top && top.name !== 'Unknown Exercise' && top.sets >= 3) {
    const name = top.name;
    const prefixes = ['Certified', 'Serial', 'Resident'];

    items.push({
      title: `Devotee of ${name}`,
      subtitles: [
        `${top.sets} sets of ${name}. The gym is basically a museum for it.`,
        `${name} first. Everything else is an accessory.`,
      ],
      rarity: overallRarity,
    });
    items.push({
      title: `${name} Specialist`,
      subtitle: `If it is not ${name}, you need a good reason.`,
      rarity: overallRarity,
    });
    for (const prefix of prefixes) {
      items.push({
        title: `${prefix} ${name} Specialist`,
        subtitle: `If it is not ${name}, you need a good reason.`,
        rarity: overallRarity,
      });
    }
  }

  // Top muscle titles only when no high milestone is met.
  if (!ctx.hasHighMilestone && ctx.topMuscle && ctx.topMuscle.share >= 0.2) {
    const label = ctx.topMuscle.label;
    const percent = Math.round(ctx.topMuscle.share * 100);
    const prefixes = ['Certified', 'Serial', 'Self-Appointed'];

    const muscleItems = [
      {
        title: `${label} Loyalist`,
        subtitle: `${percent}% of your sets live in ${label} territory.`,
      },
      {
        title: `The ${label} Department`,
        subtitle: 'Other muscle groups file requests here.',
      },
      {
        title: `${label} Ambassador`,
        subtitle: `You represent ${label} in every session.`,
      },
    ];

    for (const raw of muscleItems) {
      items.push({ title: raw.title, subtitle: raw.subtitle, rarity: overallRarity });
      for (const prefix of prefixes) {
        items.push({
          title: `${prefix} ${raw.title}`,
          subtitle: raw.subtitle,
          rarity: overallRarity,
        });
      }
    }
  }

  return items;
}

function buildNicknamePool({ overall, setsByCategory, topExercises }) {
  const { workoutCount, totalWeightKg, totalSets, totalReps, topWeightKg } = overall;
  const safeTotalSets = totalSets > 0 ? totalSets : 0;

  let topMuscle = null;
  for (const [key, count] of Object.entries(setsByCategory)) {
    if (count <= 0) continue;
    if (!topMuscle || count > topMuscle.sets) {
      topMuscle = {
        key,
        label: CATEGORY_LABELS[key] || 'Everything',
        sets: count,
        share: safeTotalSets > 0 ? count / safeTotalSets : 0,
      };
    }
  }

  const topExercise = topExercises[0]
    ? { name: topExercises[0].name, sets: topExercises[0].sets }
    : null;

  const ctx = {
    workoutCount,
    totalWeightKg,
    totalSets,
    totalReps,
    topLiftKg: topWeightKg || 0,
    topExercise,
    topMuscle,
    hasHighMilestone:
      totalWeightKg >= 40000 || (topWeightKg || 0) >= 140 || workoutCount >= 15,
    share: (key) => (safeTotalSets > 0 ? (setsByCategory[key] || 0) / safeTotalSets : 0),
  };

  const overallRarity = getOverallRarity(overall);
  const seen = new Set();
  const pool = [];

  function addItem(item) {
    if (!item || !item.title || seen.has(item.title)) return;
    const subtitle =
      Array.isArray(item.subtitles) && item.subtitles.length
        ? item.subtitles[0]
        : item.subtitle || '';
    if (!subtitle) return;
    seen.add(item.title);
    pool.push({ title: item.title, subtitle, rarity: item.rarity || overallRarity });
  }

  for (const group of NICKNAME_GROUPS) {
    if (!group.test(ctx)) continue;
    for (const item of expandGroup(group, overallRarity)) {
      addItem(item);
    }
  }

  for (const item of buildTraitItems(ctx, overallRarity)) {
    addItem(item);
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
    badge: getMilestoneBadge({ overall, topLiftKg: overall.topWeightKg || 0 }),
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
  const exerciseMonthAccs = new Map();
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

      const category = classifyExercise(name, sets);

      for (const set of sets) {
        addSet(overallAcc, set);
        addSet(monthAcc, set);
        addSet(entry.acc, set);
        addSet(entryMonth.acc, set);
        addSet(monthEntry.acc, set);
        setsByCategory[category] = (setsByCategory[category] || 0) + 1;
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
