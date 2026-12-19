const demoBtn = document.getElementById('demo-btn');
const statusEl = document.getElementById('status');
const resultEl = document.getElementById('result');
const connectBtn = document.getElementById('connect-btn');

function formatNumber(value, maxDecimals) {
  return Number(value).toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderCard(stats) {
  const { personality, equivalents, totalWeightKg, workoutCount, totalSets, totalReps, topExercises } = stats;

  const topList = (topExercises || [])
    .map((item) => `<li><span>${escapeHtml(item.name)}</span><span>${item.sets} sets</span></li>`)
    .join('');

  resultEl.innerHTML = `
    <article class="trading-card">
      <header class="tc-header">
        <span class="tc-chip">Demo Mode</span>
        <span class="tc-rarity">Gym Personality</span>
      </header>

      <div class="tc-portrait" aria-hidden="true">
        <span class="tc-glyph">${escapeHtml(personality.title.charAt(0))}</span>
      </div>

      <h2 class="tc-title">${escapeHtml(personality.title)}</h2>
      <p class="tc-tagline">${escapeHtml(personality.tagline)}</p>

      <div class="tc-total">
        <span class="tc-total-label">Total weight lifted</span>
        <strong class="tc-total-value">${formatNumber(totalWeightKg, 1)} kg</strong>
      </div>

      <ul class="tc-compare">
        <li><span class="tc-emoji" aria-hidden="true">🚗</span><span>Honda Civics</span><strong>${formatNumber(equivalents.hondaCivics, 2)}</strong></li>
        <li><span class="tc-emoji" aria-hidden="true">🐕</span><span>Golden Retrievers</span><strong>${formatNumber(equivalents.goldenRetrievers, 1)}</strong></li>
        <li><span class="tc-emoji" aria-hidden="true">🍌</span><span>Bananas</span><strong>${formatNumber(equivalents.bananas, 0)}</strong></li>
      </ul>

      <dl class="tc-stats">
        <div><dt>Workouts</dt><dd>${workoutCount}</dd></div>
        <div><dt>Sets</dt><dd>${totalSets}</dd></div>
        <div><dt>Reps</dt><dd>${totalReps}</dd></div>
      </dl>

      <div class="tc-top">
        <h3>Most frequent exercises</h3>
        <ul>${topList}</ul>
      </div>
    </article>
  `;

  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadDemo() {
  statusEl.textContent = 'Loading demo...';
  statusEl.classList.remove('is-error');
  demoBtn.disabled = true;

  try {
    const response = await fetch('/api/demo');
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    const data = await response.json();
    renderCard(data.stats);
    statusEl.textContent = '';
  } catch (error) {
    resultEl.hidden = true;
    statusEl.textContent = 'Could not load demo data. Please try again.';
    statusEl.classList.add('is-error');
  } finally {
    demoBtn.disabled = false;
  }
}

demoBtn.addEventListener('click', loadDemo);

connectBtn.addEventListener('click', () => {
  statusEl.textContent = 'Hevy login is not connected yet. Try Demo Mode for now.';
  statusEl.classList.remove('is-error');
});
