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

// Short comparers for compact rows. Full list shows in the Overall card.
const COMPACT_COMPARER_IDS = ['bananas', 'labradors', 'hondaCivics'];

function formatNumber(value, maxDecimals) {
  return Number(value).toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  });
}

// Small values (like Eiffel Towers) print with clean short decimals.
function formatComparable(count) {
  if (!Number.isFinite(count) || count <= 0) return '0';
  const abs = Math.abs(count);
  if (abs >= 1000) return formatNumber(count, 0);
  if (abs >= 1) return formatNumber(count, 2);
  if (abs >= 0.01) return formatNumber(count, 3);
  return Number(count.toPrecision(2)).toLocaleString('en-US', { maximumFractionDigits: 6 });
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

function renderCompactComparers(comparers) {
  const byId = new Map((comparers || []).map((item) => [item.id, item]));

  return COMPACT_COMPARER_IDS.map((id) => byId.get(id))
    .filter(Boolean)
    .map(
      (item) =>
        `<span class="mini-comparer"><span aria-hidden="true">${item.emoji}</span> ${escapeHtml(
          item.name
        )}: <strong>${formatComparable(item.count)}</strong></span>`
    )
    .join('');
}

function renderStats(stats, isDemo) {
  const overall = stats.overall || stats;
  const monthly = stats.monthly || [];
  const perExercise = stats.perExercise || [];
  const { personality } = stats;
  const comparers = overall.comparers || stats.comparers || [];
  const equivalents = overall.equivalents || stats.equivalents || {};

  const chipLabel = isDemo ? 'Demo Mode' : 'Hevy Account';
  const bodyweightNote =
    overall.totalWeightKg === 0 && overall.totalSets > 0
      ? '<p class="tc-note">Bodyweight only: your sets added 0 kg. Still counts as work.</p>'
      : '';

  // Full comparer list for Overall. Fall back to the old 3 keys if comparers are missing.
  const comparerRows = comparers.length
    ? comparers
        .map(
          (item) =>
            `<li><span class="tc-emoji" aria-hidden="true">${item.emoji}</span><span>${escapeHtml(
              item.name
            )}</span><strong>${formatComparable(item.count)}</strong></li>`
        )
        .join('')
    : `
        <li><span class="tc-emoji" aria-hidden="true">🚗</span><span>Honda Civics</span><strong>${formatNumber(equivalents.hondaCivics || 0, 2)}</strong></li>
        <li><span class="tc-emoji" aria-hidden="true">🐕</span><span>Labradors / Golden Retrievers</span><strong>${formatNumber(equivalents.goldenRetrievers || 0, 1)}</strong></li>
        <li><span class="tc-emoji" aria-hidden="true">🍌</span><span>Bananas</span><strong>${formatNumber(equivalents.bananas || 0, 0)}</strong></li>
      `;

  const monthlyHtml = monthly.length
    ? monthly
        .map(
          (item) => `
            <div class="stat-row">
              <div class="stat-row-head">
                <strong>${escapeHtml(item.month)}</strong>
                <span>${formatNumber(item.totalWeightKg, 1)} kg · ${item.workoutCount} ${
                  item.workoutCount === 1 ? 'workout' : 'workouts'
                } · ${item.totalSets} sets</span>
              </div>
              <div class="mini-comparers">${renderCompactComparers(item.comparers)}</div>
            </div>`
        )
        .join('')
    : '<p class="panel-empty">No monthly data yet.</p>';

  const exerciseHtml = perExercise.length
    ? perExercise
        .map(
          (item) => `
            <div class="stat-row">
              <div class="stat-row-head">
                <strong>${escapeHtml(item.name)}</strong>
                <span>${formatNumber(item.totalWeightKg, 1)} kg · ${item.totalSets} sets · ${
                  item.totalReps
                } reps</span>
              </div>
              <div class="mini-comparers">${renderCompactComparers(item.comparers)}</div>
            </div>`
        )
        .join('')
    : '<p class="panel-empty">No exercises yet.</p>';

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

      <h3 class="section-label">Overall</h3>
      <div class="tc-total">
        <span class="tc-total-label">Total weight lifted</span>
        <strong class="tc-total-value">${formatNumber(overall.totalWeightKg, 1)} kg</strong>
      </div>
      ${bodyweightNote}

      <ul class="tc-compare">${comparerRows}</ul>

      <dl class="tc-stats">
        <div><dt>Workouts</dt><dd>${overall.workoutCount}</dd></div>
        <div><dt>Sets</dt><dd>${overall.totalSets}</dd></div>
        <div><dt>Reps</dt><dd>${overall.totalReps}</dd></div>
      </dl>
    </article>

    <article class="trading-card panel">
      <h3 class="section-label">Monthly</h3>
      ${monthlyHtml}
    </article>

    <article class="trading-card panel">
      <h3 class="section-label">Per-Exercise</h3>
      ${exerciseHtml}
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
    renderStats(data.stats, true);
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

    renderStats(data.stats, false);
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
