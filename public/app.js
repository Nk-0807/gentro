const demoBtn = document.getElementById('demo-btn');
const statusEl = document.getElementById('status');
const resultEl = document.getElementById('result');
const connectBtn = document.getElementById('connect-btn');

const LOGIN_ERROR_MESSAGES = {
  access_denied: 'Hevy login was declined. No data was read. You can try again or use Demo Mode.',
  config: 'Hevy login is not set up on this server yet. Try Demo Mode for now.',
  session: 'Your login session expired. Click Connect with Hevy to try again.',
  state: 'The login check did not match. Click Connect with Hevy to try again.',
  token_exchange: 'Could not finish connecting to Hevy. Please try again.',
  login_failed: 'Hevy login did not complete. Please try again.',
};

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

function setStatus(message, type) {
  statusEl.textContent = message || '';
  statusEl.classList.toggle('is-error', type === 'error');
  statusEl.classList.toggle('is-ok', type === 'ok');
}

function setLoading(isLoading) {
  demoBtn.disabled = isLoading;
  connectBtn.disabled = isLoading;
}

function renderMessage({ kicker, title, text }) {
  resultEl.innerHTML = `
    <article class="trading-card empty-state">
      <header class="tc-header">
        <span class="tc-chip">gentro</span>
        <span class="tc-rarity">${escapeHtml(kicker)}</span>
      </header>
      <div class="tc-portrait" aria-hidden="true">
        <span class="tc-glyph">?</span>
      </div>
      <h2 class="tc-title">${escapeHtml(title)}</h2>
      <p class="tc-tagline">${escapeHtml(text)}</p>
    </article>
  `;
  resultEl.hidden = false;
}

function renderCard(stats, isDemo) {
  const { personality, equivalents, totalWeightKg, workoutCount, totalSets, totalReps, topExercises } = stats;

  const topList = (topExercises || [])
    .map((item) => `<li><span>${escapeHtml(item.name)}</span><span>${item.sets} sets</span></li>`)
    .join('');

  const chipLabel = isDemo ? 'Demo Mode' : 'Hevy Account';
  const bodyweightNote =
    totalWeightKg === 0 && totalSets > 0
      ? '<p class="tc-note">Bodyweight only: your sets added 0 kg. Still counts as work.</p>'
      : '';

  resultEl.innerHTML = `
    <article class="trading-card">
      <header class="tc-header">
        <span class="tc-chip">${chipLabel}</span>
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
      ${bodyweightNote}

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

function renderEmpty() {
  renderMessage({
    kicker: 'No workouts yet',
    title: 'Professional Rest Day',
    text: 'Hevy returned 0 workouts. Log your first workout in Hevy, then reconnect to see your card.',
  });
}

async function loadDemo() {
  setStatus('Loading demo...');
  setLoading(true);

  try {
    const response = await fetch('/api/demo');
    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    const data = await response.json();
    renderCard(data.stats, true);
    setStatus('');
  } catch (error) {
    resultEl.hidden = true;
    setStatus('Could not load demo data. Please try again.', 'error');
  } finally {
    setLoading(false);
  }
}

async function loadStats() {
  setStatus('Connected. Loading your workouts...');
  setLoading(true);

  try {
    const response = await fetch('/api/stats');
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401) {
        resultEl.hidden = true;
        setStatus('Your Hevy session expired. Click Connect with Hevy to sign in again.', 'error');
        return;
      }
      throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    if (!data.stats || data.stats.workoutCount === 0) {
      renderEmpty();
      setStatus('');
      return;
    }

    renderCard(data.stats, false);
    setStatus('Connected to Hevy.', 'ok');
  } catch (error) {
    resultEl.hidden = true;
    setStatus('Could not load your Hevy workouts. Please try again.', 'error');
  } finally {
    setLoading(false);
  }
}

function handleReturnQuery() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get('error');
  const connected = params.get('connected');

  if (!error && !connected) return;

  // Remove the query so a refresh does not repeat the action.
  window.history.replaceState({}, '', '/');

  if (error) {
    const message = LOGIN_ERROR_MESSAGES[error] || 'Hevy login failed. Please try again.';
    resultEl.hidden = true;
    setStatus(message, 'error');
    return;
  }

  if (connected === '1') {
    loadStats();
  }
}

demoBtn.addEventListener('click', loadDemo);

connectBtn.addEventListener('click', () => {
  setStatus('Redirecting to Hevy...');
  setLoading(true);
  window.location.href = '/api/auth/login';
});

handleReturnQuery();
