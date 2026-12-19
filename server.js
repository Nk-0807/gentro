const path = require('path');
const express = require('express');
const { calculateGymStats } = require('./src/calculator');
const demoWorkouts = require('./src/demoWorkouts');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/demo', (req, res) => {
  try {
    const stats = calculateGymStats(demoWorkouts);
    res.json({ demo: true, stats });
  } catch (error) {
    res.status(500).json({ error: 'Could not calculate demo stats.' });
  }
});

app.listen(PORT, () => {
  console.log(`gentro is running at http://localhost:${PORT}`);
});
