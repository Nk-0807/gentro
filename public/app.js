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

// Short comparers for compact monthly rows. Full list shows in the Overall tab
// and in each expanded exercise.
const COMPACT_COMPARER_IDS = ['bananas', 'labradors', 'hondaCivics'];

// Preview sizes before "Show all".
const PREVIEW_LIMITS = {
  comparers: 6,
  monthly: 3,
  exercise: 5,
};

const ICONS = {
  reroll:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>',
  chevron:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>',
};

// View state for the current result.
let currentStats = null;
let personalityPool = [];
let personalityIndex = 0;
let activeTab = 'overall';

// Toggle and expansion state. Reset on each new result.
let showAll = { comparers: false, monthly: false, exercise: false };
let expandedExercises = new Set();

// Guards against stale responses when the user switches mode quickly.
let requestSeq = 0;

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

function formatUnitWeight(kgEach) {
  if (kgEach >= 1) return `${formatNumber(kgEach, 2)} kg each`;
  return `${Number(kgEach.toPrecision(2)).toLocaleString('en-US', { maximumFractionDigits: 6 })} kg each`;
}

function formatKg(value) {
  return `${formatNumber(value, 1)} kg`;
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

function clearResult() {
  currentStats = null;
  personalityPool = [];
  personalityIndex = 0;
  expandedExercises = new Set();
  showAll = { comparers: false, monthly: false, exercise: false };
  resultEl.hidden = true;
  resultEl.innerHTML = '';
}

function renderMessage({ kicker, title, text }) {
  resultEl.innerHTML = `
    <article class="empty-card">
      <p class="card-kicker">${escapeHtml(kicker)}</p>
      <h2>${escapeHtml(title)}</h2>
      <p class="empty-copy">${escapeHtml(text)}</p>
    </article>
  `;
  resultEl.hidden = false;
}

function renderCompactComparers(comparers) {
  const byId = new Map((comparers || []).map((item) => [item.id, item]));
  const picked = COMPACT_COMPARER_IDS.map((id) => byId.get(id)).filter(Boolean);

  return `
    <dl class="mini-comparers">
      ${picked
        .map(
          (item) => `
            <div>
              <dt>${escapeHtml(item.name)}</dt>
              <dd>${formatComparable(item.count)}</dd>
            </div>`
        )
        .join('')}
    </dl>
  `;
}

function renderMoreButton(group, total, limit, expanded) {
  if (total <= limit) return '';

  const label = expanded ? 'Show less' : `Show all (${total})`;
  return `
    <div class="more-row">
      <button type="button" class="more-btn" data-action="toggle-more" data-group="${group}" aria-expanded="${expanded}">
        <span>${label}</span>
        ${ICONS.chevron}
      </button>
    </div>
  `;
}

function renderOverallPanel(overall) {
  const comparers = overall.comparers || [];

  if (!comparers.length) {
    return '<p class="panel-empty">No comparisons yet.</p>';
  }

  const limit = PREVIEW_LIMITS.comparers;
  const expanded = showAll.comparers;
  const visible = expanded ? comparers : comparers.slice(0, limit);

  return `
    <ul class="equiv-grid">
      ${visible
        .map(
          (item, index) => `
            <li class="equiv-card">
              <span class="equiv-index">${String(index + 1).padStart(2, '0')}</span>
              <span class="equiv-name">${escapeHtml(item.name)}</span>
              <strong class="equiv-value">${formatComparable(item.count)}</strong>
              <span class="equiv-meta">${formatUnitWeight(item.kgEach)}</span>
            </li>`
        )
        .join('')}
    </ul>
    ${renderMoreButton('comparers', comparers.length, limit, expanded)}
  `;
}

function renderMonthlyPanel(monthly) {
  if (!monthly.length) {
    return '<p class="panel-empty">No monthly data yet.</p>';
  }

  const limit = PREVIEW_LIMITS.monthly;
  const expanded = showAll.monthly;
  const visible = expanded ? monthly : monthly.slice(0, limit);

  return `
    <div class="row-list">
      ${visible
        .map(
          (item) => `
            <article class="stat-row">
              <div class="row-body">
                <div class="stat-row-head">
                  <h3 class="stat-row-title">${escapeHtml(item.month)}</h3>
                  <span class="stat-row-total">${formatKg(item.totalWeightKg)}</span>
                </div>
                <p class="stat-row-meta">
                  <span>${item.workoutCount} ${item.workoutCount === 1 ? 'workout' : 'workouts'}</span>
                  <span>${item.totalSets} sets</span>
                  <span>${item.totalReps} reps</span>
                </p>
                ${renderCompactComparers(item.comparers)}
              </div>
            </article>`
        )
        .join('')}
    </div>
    ${renderMoreButton('monthly', monthly.length, limit, expanded)}
  `;
}

function renderExerciseDetail(item) {
  const comparers = item.comparers || [];
  const hasTopWeight = item.topWeightKg > 0;

  return `
    <div class="exercise-detail">
      <dl class="detail-grid">
        <div><dt>Total lifted</dt><dd>${formatKg(item.totalWeightKg)}</dd></div>
        <div><dt>Top weight</dt><dd>${hasTopWeight ? `${formatNumber(item.topWeightKg, 2)} kg` : 'Bodyweight'}</dd></div>
        <div><dt>Sets</dt><dd>${item.totalSets}</dd></div>
        <div><dt>Reps</dt><dd>${item.totalReps}</dd></div>
      </dl>
      <p class="detail-label">Equivalents</p>
      <ul class="detail-comparers">
        ${comparers
          .map(
            (entry) => `
              <li>
                <span class="detail-comparer-name">${escapeHtml(entry.name)}</span>
                <strong>${formatComparable(entry.count)}</strong>
              </li>`
          )
          .join('')}
      </ul>
    </div>
  `;
}

function renderExercisePanel(perExercise) {
  if (!perExercise.length) {
    return '<p class="panel-empty">No exercises yet.</p>';
  }

  const limit = PREVIEW_LIMITS.exercise;
  const expanded = showAll.exercise;
  const visible = expanded ? perExercise : perExercise.slice(0, limit);

  return `
    <div class="row-list">
      ${visible
        .map((item, index) => {
          const key = item.name.toLowerCase();
          const isOpen = expandedExercises.has(key);

          return `
            <article class="stat-row exercise-row${isOpen ? ' is-open' : ''}">
              <span class="row-rank">${String(index + 1).padStart(2, '0')}</span>
              <div class="row-body">
                <button type="button" class="row-toggle" data-action="toggle-exercise" data-key="${escapeHtml(key)}" aria-expanded="${isOpen}">
                  <span class="row-toggle-main">
                    <span class="stat-row-title">${escapeHtml(item.name)}</span>
                    <span class="row-toggle-meta">${item.totalSets} sets · ${item.totalReps} reps</span>
                  </span>
                  <span class="row-toggle-side">
                    <span class="stat-row-total">${formatKg(item.totalWeightKg)}</span>
                    <span class="row-chevron">${ICONS.chevron}</span>
                  </span>
                </button>
                ${isOpen ? renderExerciseDetail(item) : ''}
              </div>
            </article>`;
        })
        .join('')}
    </div>
    ${renderMoreButton('exercise', perExercise.length, limit, expanded)}
  `;
}

function renderTabPanel() {
  const panelEl = document.getElementById('tab-panel');
  if (!panelEl || !currentStats) return;

  const overall = currentStats.overall || currentStats;

  if (activeTab === 'monthly') {
    panelEl.innerHTML = renderMonthlyPanel(currentStats.monthly || []);
  } else if (activeTab === 'exercise') {
    panelEl.innerHTML = renderExercisePanel(currentStats.perExercise || []);
  } else {
    panelEl.innerHTML = renderOverallPanel(overall);
  }

  resultEl.querySelectorAll('[data-tab]').forEach((tab) => {
    const isActive = tab.dataset.tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
  });
}

function setPersonalityView(item) {
  const titleEl = document.getElementById('nickname-title');
  const subEl = document.getElementById('nickname-sub');
  const badgeEl = document.getElementById('rarity-badge');
  const cardEl = document.getElementById('identity-card');
  if (!titleEl || !subEl || !badgeEl || !cardEl) return;

  titleEl.textContent = item.title;
  subEl.textContent = item.subtitle;
  badgeEl.textContent = item.rarity;
  badgeEl.className = `rarity-badge rarity-${item.rarity.toLowerCase()}`;
  cardEl.dataset.rarity = item.rarity;
}

function renderResults(stats, isDemo) {
  currentStats = stats;
  activeTab = 'overall';
  showAll = { comparers: false, monthly: false, exercise: false };
  expandedExercises = new Set();

  const overall = stats.overall || stats;
  const personality = stats.personality || {};
  const chipLabel = isDemo ? 'Demo Mode' : 'Hevy Account';

  personalityPool =
    Array.isArray(personality.pool) && personality.pool.length
      ? personality.pool
      : [
          {
            title: personality.title || 'Certified Gym Rat',
            subtitle: personality.subtitle || personality.tagline || '',
            rarity: personality.rarity || 'COMMON',
          },
        ];

  personalityIndex = Math.max(
    0,
    personalityPool.findIndex((item) => item.title === personality.title)
  );
  const shown = personalityPool[personalityIndex];

  const bodyweightNote =
    overall.totalWeightKg === 0 && overall.totalSets > 0
      ? '<p class="card-note">Bodyweight only. Your sets added 0 kg. Still counts as work.</p>'
      : '';

  resultEl.innerHTML = `
    <article class="trading-card identity-card" id="identity-card" data-rarity="${escapeHtml(shown.rarity)}">
      <div class="card-top">
        <span class="rarity-badge rarity-${escapeHtml(shown.rarity.toLowerCase())}" id="rarity-badge">${escapeHtml(shown.rarity)}</span>
        <span class="card-source">${chipLabel}</span>
      </div>

      <div class="identity-main">
        <div class="identity-text">
          <p class="card-kicker">Gym Personality</p>
          <h2 class="nickname" id="nickname-title">${escapeHtml(shown.title)}</h2>
          <p class="nickname-sub" id="nickname-sub">${escapeHtml(shown.subtitle)}</p>
        </div>
        <button type="button" class="btn btn-reroll" id="reroll-btn">
          ${ICONS.reroll}
          <span>Reroll Title</span>
        </button>
      </div>

      <div class="metric-strip">
        <div class="metric metric-main">
          <span class="metric-label">Total lifted</span>
          <strong class="metric-value">${formatNumber(overall.totalWeightKg, 1)}<small> kg</small></strong>
        </div>
        <div class="metric">
          <span class="metric-label">Workouts</span>
          <strong class="metric-value">${overall.workoutCount}</strong>
        </div>
        <div class="metric">
          <span class="metric-label">Sets</span>
          <strong class="metric-value">${overall.totalSets}</strong>
        </div>
        <div class="metric">
          <span class="metric-label">Reps</span>
          <strong class="metric-value">${overall.totalReps}</strong>
        </div>
      </div>
      ${bodyweightNote}
    </article>

    <section class="tabs-wrap" aria-label="Breakdown">
      <div class="tabs" role="tablist" aria-label="Breakdown views">
        <button type="button" class="tab is-active" role="tab" data-tab="overall" aria-selected="true">Overall</button>
        <button type="button" class="tab" role="tab" data-tab="monthly" aria-selected="false" tabindex="-1">Monthly</button>
        <button type="button" class="tab" role="tab" data-tab="exercise" aria-selected="false" tabindex="-1">Per-Exercise</button>
      </div>
      <div class="tab-panel" id="tab-panel" role="tabpanel"></div>
    </section>
  `;

  // Sync the badge and card state for the chosen title.
  setPersonalityView(shown);
  renderTabPanel();

  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function rerollTitle() {
  if (personalityPool.length < 2) return;

  let nextIndex = personalityIndex;
  while (nextIndex === personalityIndex) {
    nextIndex = Math.floor(Math.random() * personalityPool.length);
  }
  personalityIndex = nextIndex;
  setPersonalityView(personalityPool[personalityIndex]);

  const titleEl = document.getElementById('nickname-title');
  if (titleEl) {
    titleEl.classList.remove('is-rerolled');
    // Restart the small CSS transition.
    void titleEl.offsetWidth;
    titleEl.classList.add('is-rerolled');
  }
}

function renderEmpty(isDemo) {
  clearResult();
  renderMessage({
    kicker: 'No workouts yet',
    title: 'Professional Rest Day',
    text: isDemo
      ? 'This demo data has 0 workouts.'
      : 'Hevy returned 0 workouts. Log your first workout in Hevy, then reconnect to see your card.',
  });
}

async function loadDemo() {
  const seq = ++requestSeq;
  clearResult();
  setStatus('Loading demo...');
  setLoading(true);

  try {
    const response = await fetch('/api/demo', { cache: 'no-store' });
    if (seq !== requestSeq) return;

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    const data = await response.json();
    if (seq !== requestSeq) return;

    if (!data.stats || data.stats.workoutCount === 0) {
      renderEmpty(true);
      setStatus('');
      return;
    }

    renderResults(data.stats, true);
    setStatus('');
  } catch (error) {
    if (seq !== requestSeq) return;
    clearResult();
    setStatus('Could not load demo data. Please try again.', 'error');
  } finally {
    if (seq === requestSeq) setLoading(false);
  }
}

async function loadStats() {
  const seq = ++requestSeq;
  clearResult();
  setStatus('Connected. Loading your workouts...');
  setLoading(true);

  try {
    const response = await fetch('/api/stats', { cache: 'no-store' });
    if (seq !== requestSeq) return;

    const data = await response.json().catch(() => ({}));
    if (seq !== requestSeq) return;

    if (!response.ok) {
      if (response.status === 401) {
        const message =
          data.error === 'not_connected'
            ? 'Not connected to Hevy. Click Connect with Hevy to sign in.'
            : 'Your Hevy session expired. Click Connect with Hevy to sign in again.';
        clearResult();
        setStatus(message, 'error');
        return;
      }
      throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    if (!data.stats || data.stats.workoutCount === 0) {
      renderEmpty(false);
      setStatus('');
      return;
    }

    renderResults(data.stats, false);
    setStatus('Connected to Hevy.', 'ok');
  } catch (error) {
    if (seq !== requestSeq) return;
    clearResult();
    setStatus('Could not load your Hevy workouts. Please try again.', 'error');
  } finally {
    if (seq === requestSeq) setLoading(false);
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
    clearResult();
    const message = LOGIN_ERROR_MESSAGES[error] || 'Hevy login failed. Please try again.';
    setStatus(message, 'error');
    return;
  }

  if (connected === '1') {
    loadStats();
  }
}

resultEl.addEventListener('click', (event) => {
  const rerollBtn = event.target.closest('#reroll-btn');
  if (rerollBtn) {
    rerollTitle();
    return;
  }

  const tab = event.target.closest('[data-tab]');
  if (tab) {
    activeTab = tab.dataset.tab;
    renderTabPanel();
    return;
  }

  const moreBtn = event.target.closest('[data-action="toggle-more"]');
  if (moreBtn) {
    const group = moreBtn.dataset.group;
    if (group in showAll) {
      showAll[group] = !showAll[group];
      renderTabPanel();
    }
    return;
  }

  const exerciseToggle = event.target.closest('[data-action="toggle-exercise"]');
  if (exerciseToggle) {
    const key = exerciseToggle.dataset.key;
    const row = exerciseToggle.closest('.exercise-row');
    const item = (currentStats.perExercise || []).find(
      (entry) => entry.name.toLowerCase() === key
    );

    if (!row || !item) return;

    const isOpen = expandedExercises.has(key);
    if (isOpen) {
      expandedExercises.delete(key);
    } else {
      expandedExercises.add(key);
    }

    row.classList.toggle('is-open', !isOpen);
    exerciseToggle.setAttribute('aria-expanded', String(!isOpen));

    const existingDetail = row.querySelector('.exercise-detail');
    if (!isOpen) {
      if (!existingDetail) {
        row.querySelector('.row-body').insertAdjacentHTML('beforeend', renderExerciseDetail(item));
      }
    } else if (existingDetail) {
      existingDetail.remove();
    }
  }
});

demoBtn.addEventListener('click', loadDemo);

connectBtn.addEventListener('click', () => {
  setStatus('Redirecting to Hevy...');
  setLoading(true);
  window.location.href = '/api/auth/login';
});

handleReturnQuery();
