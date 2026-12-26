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

// Exact Base 1-3 thresholds shown in badges and the exercise legend.
const BASE_TIER_CRITERIA = {
  1: 'under 8 sets or 40 reps, or below the Base 2 weight threshold',
  2: '8+ sets, 40+ reps, and 2,500+ kg total or 30+ kg top weight (bodyweight: 60+ reps)',
  3: '16+ sets, 100+ reps, and 8,000+ kg total or 60+ kg top weight (bodyweight: 180+ reps)',
};

// View state for the current result.
let currentStats = null;
let allPersonalityPool = [];
let personalityPool = [];
let personalityIndex = 0;
let titleDeck = [];
let currentBadge = '';
let activeTab = 'overall';
let quoteMode = 'criticize';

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

// Raw keys stay YYYY-MM for lookup. The UI always shows Month Year.
function formatMonthLabel(monthKey) {
  if (monthKey === 'Unknown') return 'Unknown dates';
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
  if (!match) return String(monthKey || 'Unknown dates');
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return String(monthKey);
  return `${MONTH_NAMES[monthIndex]} ${match[1]}`;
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
  statusEl.classList.toggle('is-loading', type === 'loading');
}

function setLoading(isLoading) {
  demoBtn.disabled = isLoading;
  connectBtn.disabled = isLoading;
  demoBtn.setAttribute('aria-busy', String(isLoading));
  connectBtn.setAttribute('aria-busy', String(isLoading));
}

function clearResult() {
  currentStats = null;
  allPersonalityPool = [];
  personalityPool = [];
  personalityIndex = 0;
  titleDeck = [];
  currentBadge = '';
  activeTab = 'overall';
  quoteMode = 'criticize';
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
  const totalWorkouts = monthly.reduce((sum, item) => sum + (item.workoutCount || 0), 0);

  return `
    <div class="filter-bar">
      <span class="control-label">All-time monthly log</span>
      <span class="filter-note">${monthly.length} ${monthly.length === 1 ? 'month' : 'months'} · ${totalWorkouts} ${totalWorkouts === 1 ? 'workout' : 'workouts'}</span>
    </div>
    <div class="row-list">
      ${visible
        .map(
          (item) => `
            <article class="stat-row">
              <div class="row-body">
                <div class="stat-row-head">
                  <h3 class="stat-row-title">${escapeHtml(item.monthLabel || formatMonthLabel(item.month))}</h3>
                  <span class="stat-row-total" title="Total weight lifted"><span class="row-total-label">Total</span> ${formatKg(item.totalWeightKg)}</span>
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

function formatTopWeight(kg) {
  return kg > 0 ? `${formatNumber(kg, 2)} kg` : 'Bodyweight';
}

function formatRankTitle(rank) {
  if (!rank) return '';
  const parts = [rank.name];
  if (rank.tag) parts.push(rank.tag);
  if (rank.criteria) parts.push(rank.criteria);
  return parts.filter(Boolean).join(' · ');
}

function formatRankCriteria(rank) {
  if (!rank) return '';
  const parts = [];
  if (rank.tag) parts.push(rank.tag);
  if (rank.criteria) parts.push(rank.criteria);
  if (rank.basis) parts.push(`Earned: ${rank.basis}`);
  return parts.join(' · ');
}

// Short plain-English summary shown beside the big rank name.
function getRankSummary(rank) {
  if (!rank) return 'Add workouts to build an all-time rank.';
  const tier = Math.max(1, Math.min(10, Number(rank.tier) || 1));
  if (tier <= 5) {
    return 'Low tiers weight showing up: 65% consistency, 25% volume, 10% strength.';
  }
  if (tier <= 7) {
    return 'Middle tiers add strength: 40% consistency, 25% volume, 35% strength.';
  }
  return 'Top tiers require strength: 25% consistency, 20% volume, 55% strength.';
}

function renderRankLadder() {
  const tiers = (currentStats && currentStats.rankTiers) || [];
  if (!tiers.length) return '';
  return `
    <details class="rank-ladder">
      <summary>All 10 tiers: Discord Mod to Chief Lifting Officer</summary>
      <ul class="rank-ladder-list">
        ${tiers
          .map(
            (tier) => `
              <li>
                <strong>${tier.tier}. ${escapeHtml(tier.name)}</strong>
                <span>${escapeHtml(`${tier.tag ? `${tier.tag} · ` : ''}${tier.criteria}`)}</span>
              </li>`
          )
          .join('')}
      </ul>
    </details>
  `;
}

// Exercise rows use Base 1-3 from that exercise's own sets, reps, weight, and volume.
function renderBaseBadge(baseTier) {
  if (!baseTier || !baseTier.name) return '';
  const tier = Number(baseTier.tier) || 1;
  const criteria = BASE_TIER_CRITERIA[tier] || '';
  const title = criteria ? `Base ${tier}: ${criteria}` : `Base ${tier}`;
  return `<span class="milestone-badge base-badge" title="${escapeHtml(title)}">${escapeHtml(baseTier.name)}</span>`;
}

function renderSessions(sessions) {
  if (!Array.isArray(sessions) || !sessions.length) return '';

  return `
    <p class="detail-label">By month</p>
    <ul class="session-list">
      ${sessions
        .map(
          (session) => `
            <li>
              <span class="session-month">${escapeHtml(session.monthLabel || formatMonthLabel(session.month))}</span>
              <span class="session-stats">
                <span>${session.totalWeightKg > 0 ? formatKg(session.totalWeightKg) : '0 kg'}</span>
                <span>${session.workoutCount} ${session.workoutCount === 1 ? 'workout' : 'workouts'}</span>
                <span>${session.totalSets} sets</span>
                <span>${session.totalReps} reps</span>
                <span>top ${formatTopWeight(session.topWeightKg)}</span>
              </span>
            </li>`
        )
        .join('')}
    </ul>
  `;
}

function renderExerciseDetail(item) {
  const comparers = item.comparers || [];

  return `
    <div class="exercise-detail">
      <dl class="detail-grid">
        <div><dt>Total volume</dt><dd>${formatKg(item.totalWeightKg)}</dd></div>
        <div><dt>Top weight</dt><dd>${formatTopWeight(item.topWeightKg)}</dd></div>
        <div><dt>Sets</dt><dd>${item.totalSets}</dd></div>
        <div><dt>Reps</dt><dd>${item.totalReps}</dd></div>
      </dl>
      ${renderSessions(item.sessions)}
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

// Always returns the all-time exercise list. No monthly ranking filter.
function getExerciseView() {
  const all = (currentStats && currentStats.perExercise) || [];
  return {
    list: all,
    emptyMessage: 'No exercises yet.',
    note: `${all.length} ${all.length === 1 ? 'exercise' : 'exercises'} across all time`,
  };
}

function renderExercisePanel() {
  const view = getExerciseView();
  const headerBar = `
    <div class="filter-bar">
      <span class="control-label">All-time exercise log</span>
      <span class="filter-note">${escapeHtml(view.note)}</span>
    </div>
  `;

  if (!view.list.length) {
    return `${headerBar}<p class="panel-empty">${escapeHtml(view.emptyMessage)}</p>`;
  }

  const perExercise = view.list;
  const limit = PREVIEW_LIMITS.exercise;
  const expanded = showAll.exercise;
  const visible = expanded ? perExercise : perExercise.slice(0, limit);

  return `
    ${headerBar}
    <p class="ladder-legend exercise-legend">
      <span><strong>Base 1</strong> under 8 sets or 40 reps, or below Base 2 weight</span>
      <span><strong>Base 2</strong> 8+ sets, 40+ reps, and 2,500+ kg total or 30+ kg top</span>
      <span><strong>Base 3</strong> 16+ sets, 100+ reps, and 8,000+ kg total or 60+ kg top</span>
      <span><strong>Bodyweight</strong> 60+ reps for Base 2, 180+ reps for Base 3</span>
    </p>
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
                    <span class="stat-row-head">
                      <span class="stat-row-title">${escapeHtml(item.name)}</span>
                      ${renderBaseBadge(item.baseTier)}
                    </span>
                    <span class="row-toggle-meta">${item.totalSets} sets · ${item.totalReps} reps · top ${formatTopWeight(item.topWeightKg)}</span>
                  </span>
                  <span class="row-toggle-side">
                    <span class="stat-row-total" title="Total weight lifted"><span class="row-total-label">Total</span> ${formatKg(item.totalWeightKg)}</span>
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
    panelEl.innerHTML = renderExercisePanel();
  } else {
    panelEl.innerHTML = renderOverallPanel(overall);
  }

  resultEl.querySelectorAll('[data-tab]').forEach((tab) => {
    const isActive = tab.dataset.tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
  });
  panelEl.setAttribute('aria-labelledby', `tab-${activeTab}`);
}

function getActiveLine(item) {
  if (!item) return '';
  const modeLine = quoteMode === 'motivate' ? item.motivate : item.criticize;
  return typeof modeLine === 'string' ? modeLine : '';
}

function syncQuoteButtons() {
  resultEl.querySelectorAll('[data-action="quote-mode"]').forEach((button) => {
    const isActive = button.dataset.mode === quoteMode;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
}

function setPersonalityView(item) {
  const titleEl = document.getElementById('nickname-title');
  const subEl = document.getElementById('nickname-sub');
  const badgeEl = document.getElementById('rarity-badge');
  const cardEl = document.getElementById('identity-card');
  if (!titleEl || !subEl || !badgeEl || !cardEl) return;

  titleEl.textContent = item.title;
  subEl.textContent = getActiveLine(item);
  subEl.dataset.mode = quoteMode;
  badgeEl.textContent = item.rarity;
  badgeEl.className = `rarity-badge rarity-${item.rarity.toLowerCase()}`;
  cardEl.dataset.rarity = item.rarity;
  cardEl.dataset.mode = quoteMode;
  const quoteTagEl = document.getElementById('quote-tag');
  if (quoteTagEl) quoteTagEl.textContent = quoteMode === 'motivate' ? 'Motivate' : 'Criticize';
  syncQuoteButtons();
}

// Muscle ladder state. Thresholds are total logged sets per muscle, all time.
function getLadderState(sets) {
  const steps = (currentStats && currentStats.ladderSteps) || [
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
  const value = Math.max(0, Number(sets) || 0);
  let index = 0;
  for (let i = 0; i < steps.length; i += 1) {
    if (value >= steps[i].sets) index = i;
  }
  const current = steps[index];
  const next = steps[index + 1] || null;
  const currentLabel = current.tag ? `${current.step} (${current.tag})` : current.step;

  if (!next) {
    return {
      currentStep: currentLabel,
      currentStepName: current.step,
      nextStep: 'Top 0.1% reached',
      nextStepName: null,
      nextAt: null,
      percent: 100,
    };
  }

  const span = next.sets - current.sets;
  const gained = Math.min(Math.max(value - current.sets, 0), span);
  const percent = span > 0 ? Math.round((gained / span) * 100) : 100;
  const nextLabel = next.tag ? `${next.step} (${next.tag})` : next.step;
  return {
    currentStep: currentLabel,
    currentStepName: current.step,
    nextStep: nextLabel,
    nextStepName: next.step,
    nextAt: next.sets,
    percent,
  };
}

function getMuscleRows() {
  const stats = currentStats || {};
  const pack = stats.muscleStats || {};
  const overallRows = Array.isArray(pack.overall) ? pack.overall : [];
  return { rows: overallRows, scope: 'All Time' };
}

function renderLadderLegend() {
  const steps = (currentStats && currentStats.ladderSteps) || [];
  if (!steps.length) return '';
  return steps
    .map(
      (step) =>
        `<span><strong>${escapeHtml(step.step)}</strong> ${step.sets}+ sets${step.tag ? ` (${escapeHtml(step.tag)})` : ''}</span>`
    )
    .join('');
}

// One milestone row per muscle group, with its own progress bar and exact next threshold.
function renderMilestoneView() {
  if (!currentStats) return;
  const { rows, scope } = getMuscleRows();
  const scopeEl = document.getElementById('milestone-scope');
  const ladderEl = document.getElementById('muscle-ladder');

  if (scopeEl) scopeEl.textContent = scope;
  if (!ladderEl) return;

  if (!rows.length) {
    ladderEl.innerHTML = '<p class="panel-empty">No muscle data yet.</p>';
    return;
  }

  ladderEl.innerHTML = rows
    .map((row) => {
      const ladder = getLadderState(row.sets);
      const readout =
        ladder.nextAt !== null
          ? `${row.sets} ${row.sets === 1 ? 'set' : 'sets'} · next ${ladder.nextStepName} at ${ladder.nextAt} sets`
          : `${row.sets} ${row.sets === 1 ? 'set' : 'sets'} · Top 0.1% reached`;
      return `
        <div class="muscle-ladder-row" data-muscle="${escapeHtml(row.key)}">
          <span class="muscle-ladder-name">${escapeHtml(row.label)}</span>
          <span class="muscle-ladder-step" title="Current step">${escapeHtml(ladder.currentStep)}</span>
          <span class="milestone-track" aria-hidden="true"><i style="width: ${ladder.percent}%"></i></span>
          <span class="muscle-ladder-readout">${escapeHtml(readout)}</span>
        </div>
      `;
    })
    .join('');
}

function renderResults(stats, isDemo) {
  currentStats = stats;
  activeTab = 'overall';
  showAll = { comparers: false, monthly: false, exercise: false };
  expandedExercises = new Set();
  titleDeck = [];
  quoteMode = 'criticize';

  const overall = stats.overall || stats;
  const personality = stats.personality || {};
  const chipLabel = isDemo ? 'Demo Mode' : 'Hevy Account';
  const rank = stats.rank || personality.rank || null;
  currentBadge = rank && rank.name
    ? rank.name
    : typeof personality.badge === 'string'
      ? personality.badge
      : '';
  const rankBadgeTitle = formatRankTitle(rank);
  const rankCriteria = formatRankCriteria(rank);
  const rankTier = Math.max(1, Math.min(10, Number(rank && rank.tier) || 1));
  const rankSummary = getRankSummary(rank);

  const normalizedPool =
    Array.isArray(personality.pool) && personality.pool.length
      ? personality.pool
      : [
          {
            title: personality.title || 'Certified Gym Rat',
            subtitle: personality.subtitle || personality.tagline || '',
            criticize: personality.criticize || personality.subtitle || personality.tagline || '',
            motivate: personality.motivate || personality.subtitle || personality.tagline || '',
            rarity: personality.rarity || 'COMMON',
          },
        ];

  allPersonalityPool = normalizedPool;
  personalityIndex = -1;
  const preferredItem =
    allPersonalityPool.find((item) => item.title === personality.title) || allPersonalityPool[0];
  setModePool(preferredItem);
  const shown = personalityPool[personalityIndex];
  const canReroll = personalityPool.length > 1;

  const bodyweightNote =
    overall.totalWeightKg === 0 && overall.totalSets > 0
      ? '<p class="card-note">Bodyweight only. Your sets added 0 kg. Still counts as work.</p>'
      : '';

  resultEl.innerHTML = `
    <article class="trading-card identity-card" id="identity-card" data-rarity="${escapeHtml(shown.rarity)}" data-mode="${quoteMode}">
      <div class="rank-block" id="rank-block">
        <div class="rank-block-main">
          <span class="rank-block-label">Overall rank · All time · Tier ${rankTier} of 10</span>
          <strong class="rank-block-name"${rankBadgeTitle ? ` title="${escapeHtml(rankBadgeTitle)}"` : ''}>${escapeHtml(currentBadge || 'Unranked')}</strong>
          <span class="rank-block-range">Discord Mod &rarr; Chief Lifting Officer</span>
        </div>
        <div class="rank-block-side">
          ${rank && rank.tag ? `<span class="rank-block-tag">${escapeHtml(rank.tag)}</span>` : ''}
          <p class="rank-block-summary">${escapeHtml(rankSummary)}</p>
          ${rankCriteria ? `<p class="rank-block-criteria">${escapeHtml(rankCriteria)}</p>` : ''}
        </div>
        ${renderRankLadder()}
      </div>

      <div class="card-top">
        <div class="card-badges">
          <span class="rarity-badge rarity-${escapeHtml(shown.rarity.toLowerCase())}" id="rarity-badge">${escapeHtml(shown.rarity)}</span>
        </div>
        <span class="card-source">${chipLabel}</span>
      </div>

      <div class="identity-main">
        <div class="identity-text">
          <p class="card-kicker">Gym Personality <span class="quote-tag" id="quote-tag">${quoteMode === 'motivate' ? 'Motivate' : 'Criticize'}</span></p>
          <h2 class="nickname" id="nickname-title" aria-live="polite" aria-atomic="true">${escapeHtml(shown.title)}</h2>
          <p class="nickname-sub" id="nickname-sub">${escapeHtml(shown.subtitle)}</p>
        </div>
        <button type="button" class="btn btn-reroll" id="reroll-btn"${canReroll ? '' : ' disabled title="No other titles for this data"'}>
          ${ICONS.reroll}
          <span>Reroll Title</span>
        </button>
      </div>

      <div class="card-controls">
        <div class="control-field">
          <span class="control-label" id="quote-mode-label">Quote mode</span>
          <div class="segmented" role="group" aria-labelledby="quote-mode-label">
            <button type="button" class="seg-btn${quoteMode === 'criticize' ? ' is-active' : ''}" data-action="quote-mode" data-mode="criticize" aria-pressed="${quoteMode === 'criticize'}">Criticize</button>
            <button type="button" class="seg-btn${quoteMode === 'motivate' ? ' is-active' : ''}" data-action="quote-mode" data-mode="motivate" aria-pressed="${quoteMode === 'motivate'}">Motivate</button>
          </div>
        </div>
        <div class="milestone-box" id="milestone-box" aria-live="polite">
          <span class="control-label">Muscle milestones. <span id="milestone-scope">All Time</span></span>
          <div class="muscle-ladder" id="muscle-ladder"></div>
          <p class="ladder-legend" id="ladder-legend">${renderLadderLegend()}</p>
          <span class="milestone-note">Thresholds are total logged sets per muscle, all time. Apex 3 is Top 0.1%.</span>
        </div>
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
        <button type="button" class="tab is-active" role="tab" id="tab-overall" data-tab="overall" aria-controls="tab-panel" aria-selected="true">Overall</button>
        <button type="button" class="tab" role="tab" id="tab-monthly" data-tab="monthly" aria-controls="tab-panel" aria-selected="false" tabindex="-1">Monthly</button>
        <button type="button" class="tab" role="tab" id="tab-exercise" data-tab="exercise" aria-controls="tab-panel" aria-selected="false" tabindex="-1">Per-Exercise</button>
      </div>
      <div class="tab-panel" id="tab-panel" role="tabpanel" aria-labelledby="tab-overall"></div>
    </section>
  `;

  // Sync the badge and card state for the chosen title.
  setPersonalityView(shown);
  renderMilestoneView();
  renderTabPanel();

  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function shuffleIndices(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function getTitleAnchorKey(item) {
  if (item && item.anchorKey) return String(item.anchorKey);
  if (item && item.title) return String(item.title).toLowerCase();
  return '';
}

function getTitleAnchorWord(item) {
  if (item && item.anchorWord) return String(item.anchorWord).toLowerCase();
  const words = item && item.title ? String(item.title).trim().split(/\s+/) : [];
  return words[0] ? words[0].toLowerCase() : '';
}

function itemSupportsMode(item, mode) {
  if (!item) return false;
  const line = mode === 'motivate' ? item.motivate : item.criticize;
  return typeof line === 'string' && line.trim() !== '';
}

// Keep only titles that have a real line for the active mode.
function setModePool(preferred) {
  const filtered = allPersonalityPool.filter((item) => itemSupportsMode(item, quoteMode));
  personalityPool = filtered.length ? filtered : allPersonalityPool;

  let index = -1;
  if (preferred) {
    const preferredAnchor = getTitleAnchorKey(preferred);
    index = personalityPool.findIndex(
      (item) => item.title === preferred.title && getTitleAnchorKey(item) === preferredAnchor
    );
  }
  if (index < 0 && personalityIndex >= 0 && personalityIndex < personalityPool.length) {
    index = personalityIndex;
  }
  if (index < 0) index = 0;
  personalityIndex = index;
  resetTitleDeck();
}

function titleCanFollow(item, prev) {
  if (!item) return false;
  if (!prev) return true;
  if (item.title === prev.title) return false;
  const line = getActiveLine(item);
  if (!line || line === getActiveLine(prev)) return false;
  return true;
}

// Build an ordered full-cycle deck. Every title is grouped by anchor (exercise
// or muscle). The next pick is the largest remaining group that avoids the
// previous anchor key, anchor word, title, and one-liner.
function buildTitleDeck(fromIndex) {
  const groups = new Map();
  for (let i = 0; i < personalityPool.length; i += 1) {
    const key = getTitleAnchorKey(personalityPool[i]) || `title:${i}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  }

  const groupKeys = shuffleIndices(Array.from(groups.keys()));
  for (const key of groupKeys) shuffleIndices(groups.get(key));
  const multipleAnchors = groupKeys.length > 1;

  const deck = [];
  let prevIndex = fromIndex >= 0 ? fromIndex : -1;
  let prev = prevIndex >= 0 ? personalityPool[prevIndex] : null;

  function findCandidate(key, enforceAnchors) {
    const list = groups.get(key);
    for (let pos = list.length - 1; pos >= 0; pos -= 1) {
      const idx = list[pos];
      if (idx === prevIndex) continue;
      const item = personalityPool[idx];
      if (!titleCanFollow(item, prev)) continue;
      if (enforceAnchors && multipleAnchors && prev) {
        if (getTitleAnchorKey(item) === getTitleAnchorKey(prev)) continue;
        if (getTitleAnchorWord(item) === getTitleAnchorWord(prev)) continue;
      }
      return pos;
    }
    return -1;
  }

  while (groupKeys.some((key) => groups.get(key).length)) {
    const available = groupKeys.filter((key) => groups.get(key).length);
    let chosenKey = null;
    let chosenPos = -1;
    let bestCount = -1;

    const pickLargest = (enforceAnchors) => {
      let bestKey = null;
      let bestPos = -1;
      let best = -1;
      for (const key of available) {
        const pos = findCandidate(key, enforceAnchors);
        if (pos === -1) continue;
        const count = groups.get(key).length;
        if (count > best) {
          best = count;
          bestKey = key;
          bestPos = pos;
        }
      }
      return { key: bestKey, pos: bestPos };
    };

    let picked = pickLargest(true);
    if (picked.pos === -1) picked = pickLargest(false);
    chosenKey = picked.key;
    chosenPos = picked.pos;
    if (chosenKey === null || chosenPos === -1) break;

    const [nextIndex] = groups.get(chosenKey).splice(chosenPos, 1);
    deck.push(nextIndex);
    prevIndex = nextIndex;
    prev = personalityPool[nextIndex];
  }

  return deck;
}

function resetTitleDeck() {
  titleDeck = buildTitleDeck(personalityIndex);
}

function rerollTitle() {
  if (personalityPool.length < 2) return;

  if (!titleDeck.length) resetTitleDeck();
  if (!titleDeck.length) return;

  const current = personalityPool[personalityIndex];
  const multipleAnchors =
    new Set(personalityPool.map((item) => getTitleAnchorKey(item))).size > 1;
  const activeLine = getActiveLine(current);

  let pickPos = titleDeck.findIndex((index) => {
    if (index === personalityIndex) return false;
    const item = personalityPool[index];
    if (!item || !titleCanFollow(item, current)) return false;
    if (getActiveLine(item) === activeLine) return false;
    if (!multipleAnchors) return true;
    return (
      getTitleAnchorKey(item) !== getTitleAnchorKey(current) &&
      getTitleAnchorWord(item) !== getTitleAnchorWord(current)
    );
  });

  if (pickPos === -1) {
    // Refill only from the current title if no safe item is left in this deck.
    resetTitleDeck();
    pickPos = titleDeck.findIndex((index) => {
      if (index === personalityIndex) return false;
      const item = personalityPool[index];
      if (!item || !titleCanFollow(item, current)) return false;
      if (!multipleAnchors) return true;
      return (
        getTitleAnchorKey(item) !== getTitleAnchorKey(current) &&
        getTitleAnchorWord(item) !== getTitleAnchorWord(current)
      );
    });
  }
  if (pickPos === -1) return;

  const [nextIndex] = titleDeck.splice(pickPos, 1);
  personalityIndex = nextIndex;
  const chosen = personalityPool[personalityIndex];
  setPersonalityView(chosen);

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
  setStatus('Loading demo data...', 'loading');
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
  setStatus('Connected. Loading your workouts...', 'loading');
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
      const message =
        typeof data.message === 'string' && data.message
          ? data.message
          : 'Could not load your Hevy workouts. Please try again.';
      clearResult();
      setStatus(message, 'error');
      return;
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
    const message =
      error instanceof TypeError
        ? 'Could not reach the server. Check your connection and try again.'
        : 'Could not load your Hevy workouts. Please try again.';
    setStatus(message, 'error');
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

function toggleMoreGroup(group) {
  if (!(group in showAll)) return;
  showAll[group] = !showAll[group];
  renderTabPanel();
  const button = resultEl.querySelector(
    `[data-action="toggle-more"][data-group="${group}"]`
  );
  if (button) button.focus();
}

function setQuoteMode(next) {
  if (next !== 'criticize' && next !== 'motivate') return;
  if (next === quoteMode) return;
  const current = personalityPool[personalityIndex];
  quoteMode = next;
  setModePool(current);
  const nextItem = personalityPool[personalityIndex];
  if (nextItem) setPersonalityView(nextItem);
  const rerollBtn = document.getElementById('reroll-btn');
  if (rerollBtn) {
    rerollBtn.disabled = personalityPool.length < 2;
    rerollBtn.title = personalityPool.length < 2 ? 'No other titles for this data' : '';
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
    toggleMoreGroup(moreBtn.dataset.group);
    return;
  }

  const quoteBtn = event.target.closest('[data-action="quote-mode"]');
  if (quoteBtn) {
    setQuoteMode(quoteBtn.dataset.mode);
    return;
  }

  const exerciseToggle = event.target.closest('[data-action="toggle-exercise"]');
  if (exerciseToggle) {
    const key = exerciseToggle.dataset.key;
    const row = exerciseToggle.closest('.exercise-row');
    const item = getExerciseView().list.find(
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

resultEl.addEventListener('keydown', (event) => {
  const tab = event.target.closest('[data-tab]');
  if (tab) {
    const tabs = ['overall', 'monthly', 'exercise'];
    const index = tabs.indexOf(activeTab);
    let nextIndex = -1;

    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === -1) return;

    event.preventDefault();
    activeTab = tabs[nextIndex];
    renderTabPanel();
    const activeTabEl = resultEl.querySelector(`[data-tab="${activeTab}"]`);
    if (activeTabEl) activeTabEl.focus();
    return;
  }

});

demoBtn.addEventListener('click', loadDemo);

connectBtn.addEventListener('click', () => {
  setStatus('Redirecting to Hevy...');
  setLoading(true);
  window.location.href = '/api/auth/login';
});

handleReturnQuery();
