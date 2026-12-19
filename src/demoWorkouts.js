// Fake Hevy-style workouts for Demo Mode. No real user data.
const demoWorkouts = [
  {
    id: 'demo-1',
    title: 'Push Day',
    start_time: '2026-12-01T17:30:00Z',
    exercises: [
      {
        title: 'Bench Press (Barbell)',
        sets: [
          { weight_kg: 60, reps: 10 },
          { weight_kg: 70, reps: 8 },
          { weight_kg: 80, reps: 6 },
          { weight_kg: 80, reps: 6 },
          { weight_kg: 75, reps: 8 },
        ],
      },
      {
        title: 'Incline Dumbbell Press',
        sets: [
          { weight_kg: 22, reps: 10 },
          { weight_kg: 24, reps: 9 },
          { weight_kg: 24, reps: 8 },
        ],
      },
      {
        title: 'Overhead Press (Barbell)',
        sets: [
          { weight_kg: 40, reps: 8 },
          { weight_kg: 40, reps: 8 },
          { weight_kg: 45, reps: 6 },
        ],
      },
      {
        title: 'Triceps Pushdown',
        sets: [
          { weight_kg: 25, reps: 12 },
          { weight_kg: 25, reps: 12 },
        ],
      },
    ],
  },
  {
    id: 'demo-2',
    title: 'Pull Day',
    start_time: '2026-12-03T18:00:00Z',
    exercises: [
      {
        title: 'Deadlift (Barbell)',
        sets: [
          { weight_kg: 100, reps: 5 },
          { weight_kg: 110, reps: 5 },
          { weight_kg: 120, reps: 3 },
          { weight_kg: 120, reps: 3 },
        ],
      },
      {
        title: 'Lat Pulldown (Cable)',
        sets: [
          { weight_kg: 55, reps: 10 },
          { weight_kg: 60, reps: 8 },
          { weight_kg: 60, reps: 8 },
        ],
      },
      {
        title: 'Barbell Row',
        sets: [
          { weight_kg: 60, reps: 8 },
          { weight_kg: 60, reps: 8 },
          { weight_kg: 65, reps: 6 },
        ],
      },
      {
        title: 'Bicep Curl (Barbell)',
        sets: [
          { weight_kg: 30, reps: 10 },
          { weight_kg: 30, reps: 10 },
          { weight_kg: 35, reps: 8 },
        ],
      },
    ],
  },
  {
    id: 'demo-3',
    title: 'Push Day',
    start_time: '2026-12-06T17:45:00Z',
    exercises: [
      {
        title: 'Bench Press (Barbell)',
        sets: [
          { weight_kg: 65, reps: 10 },
          { weight_kg: 75, reps: 8 },
          { weight_kg: 85, reps: 5 },
          { weight_kg: 85, reps: 5 },
        ],
      },
      {
        title: 'Overhead Press (Barbell)',
        sets: [
          { weight_kg: 42.5, reps: 8 },
          { weight_kg: 45, reps: 6 },
          { weight_kg: 45, reps: 6 },
        ],
      },
      {
        title: 'Lateral Raise (Dumbbell)',
        sets: [
          { weight_kg: 12, reps: 12 },
          { weight_kg: 12, reps: 12 },
          { weight_kg: 14, reps: 10 },
        ],
      },
    ],
  },
  {
    id: 'demo-4',
    title: 'Leg Day',
    start_time: '2026-12-09T18:15:00Z',
    exercises: [
      {
        title: 'Squat (Barbell)',
        sets: [
          { weight_kg: 70, reps: 8 },
          { weight_kg: 80, reps: 8 },
          { weight_kg: 90, reps: 6 },
          { weight_kg: 90, reps: 6 },
        ],
      },
      {
        title: 'Leg Press',
        sets: [
          { weight_kg: 140, reps: 10 },
          { weight_kg: 160, reps: 10 },
          { weight_kg: 180, reps: 8 },
        ],
      },
      {
        title: 'Romanian Deadlift (Barbell)',
        sets: [
          { weight_kg: 80, reps: 10 },
          { weight_kg: 90, reps: 8 },
          { weight_kg: 90, reps: 8 },
        ],
      },
      {
        title: 'Standing Calf Raise',
        sets: [
          { weight_kg: 60, reps: 15 },
          { weight_kg: 60, reps: 15 },
        ],
      },
    ],
  },
  {
    id: 'demo-5',
    title: 'Upper Body',
    start_time: '2026-12-12T17:00:00Z',
    exercises: [
      {
        title: 'Bench Press (Barbell)',
        sets: [
          { weight_kg: 70, reps: 8 },
          { weight_kg: 80, reps: 6 },
          { weight_kg: 85, reps: 5 },
          { weight_kg: 85, reps: 5 },
        ],
      },
      {
        title: 'Lat Pulldown (Cable)',
        sets: [
          { weight_kg: 60, reps: 10 },
          { weight_kg: 65, reps: 8 },
        ],
      },
      {
        title: 'Incline Dumbbell Press',
        sets: [
          { weight_kg: 26, reps: 8 },
          { weight_kg: 26, reps: 8 },
          { weight_kg: 28, reps: 6 },
        ],
      },
    ],
  },
];

module.exports = demoWorkouts;
