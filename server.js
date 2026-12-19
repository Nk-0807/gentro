require('dotenv').config();

const path = require('path');
const express = require('express');
const { calculateGymStats } = require('./src/calculator');
const demoWorkouts = require('./src/demoWorkouts');
const hevyAuth = require('./src/hevyAuth');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/auth/login', hevyAuth.login);
app.get('/api/auth/callback', hevyAuth.callback);
app.get('/api/stats', hevyAuth.stats);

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
