const crypto = require('crypto');

const HEVY_AUTHORIZE_URL = 'https://hevy.com/oauth/authorize';
const HEVY_TOKEN_URL = 'https://hevy.com/api/token';
const HEVY_WORKOUTS_URL = 'https://api.hevyapp.com/v1/workouts';
const WORKOUT_PAGE_SIZE = 10;
const MAX_WORKOUT_PAGES = 100;

const SESSION_COOKIE = 'gentro_sid';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const STATE_TTL_MS = 10 * 60 * 1000;
const UPSTREAM_TIMEOUT_MS = 15000;

// Server-side only. Tokens never leave this module.
const sessions = new Map();

function getConfig() {
  const clientId = process.env.HEVY_CLIENT_ID;
  const clientSecret = process.env.HEVY_CLIENT_SECRET;
  const redirectUri = process.env.HEVY_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

function parseCookies(header) {
  const cookies = {};
  if (typeof header !== 'string') return cookies;

  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    if (!key) continue;

    // A bad cookie value must not crash the server. Keep it raw so the
    // session ID check rejects it cleanly.
    try {
      cookies[key] = decodeURIComponent(raw);
    } catch (err) {
      cookies[key] = raw;
    }
  }
  return cookies;
}

function getSessionId(req) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE];
  if (typeof sid !== 'string' || !/^[a-f0-9]{64}$/.test(sid)) return null;
  return sid;
}

function getSession(req) {
  const sid = getSessionId(req);
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    sessions.delete(sid);
    return null;
  }
  return session;
}

function createSession(res) {
  const sid = crypto.randomBytes(32).toString('hex');
  const session = {
    state: null,
    stateExpiresAt: 0,
    accessToken: null,
    tokenExpiresAt: 0,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  sessions.set(sid, session);

  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  );
  return session;
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function redirectToApp(res, query) {
  res.redirect(302, `/?${new URLSearchParams(query).toString()}`);
}

// GET /api/auth/login
function login(req, res) {
  const config = getConfig();
  if (!config) {
    return redirectToApp(res, { error: 'config' });
  }

  const session = createSession(res);
  const state = crypto.randomBytes(24).toString('hex');
  session.state = state;
  session.stateExpiresAt = Date.now() + STATE_TTL_MS;

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    state,
  });

  res.redirect(302, `${HEVY_AUTHORIZE_URL}?${params.toString()}`);
}

// GET /api/auth/callback
async function callback(req, res) {
  const { code, state, error } = req.query;

  if (error) {
    const session = getSession(req);
    if (session) {
      session.state = null;
      session.stateExpiresAt = 0;
    }
    const codeName = error === 'access_denied' ? 'access_denied' : 'login_failed';
    return redirectToApp(res, { error: codeName });
  }

  const session = getSession(req);
  if (!session) {
    return redirectToApp(res, { error: 'session' });
  }

  // The state works once and expires after 10 minutes.
  const expectedState = session.state;
  const stateValid =
    typeof state === 'string' &&
    expectedState &&
    session.stateExpiresAt > Date.now() &&
    safeEqual(state, expectedState);

  session.state = null;
  session.stateExpiresAt = 0;

  if (!stateValid) {
    return redirectToApp(res, { error: 'state' });
  }

  if (typeof code !== 'string' || !code) {
    return redirectToApp(res, { error: 'login_failed' });
  }

  const config = getConfig();
  if (!config) {
    return redirectToApp(res, { error: 'config' });
  }

  try {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });

    const response = await fetch(HEVY_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      return redirectToApp(res, { error: 'token_exchange' });
    }

    const data = await response.json();
    if (!data || typeof data.access_token !== 'string' || !data.access_token) {
      return redirectToApp(res, { error: 'token_exchange' });
    }

    const expiresInSeconds = Number(data.expires_in);
    session.accessToken = data.access_token;
    session.tokenExpiresAt =
      Date.now() + (Number.isFinite(expiresInSeconds) && expiresInSeconds > 0 ? expiresInSeconds * 1000 : 3600 * 1000);

    return redirectToApp(res, { connected: '1' });
  } catch (err) {
    return redirectToApp(res, { error: 'token_exchange' });
  }
}

// Fetch every page so all-time totals use the full workout history.
async function fetchAllWorkouts(accessToken) {
  const workouts = [];
  const seen = new Set();
  let page = 1;
  let pageCount = null;

  while (page <= MAX_WORKOUT_PAGES) {
    const url = `${HEVY_WORKOUTS_URL}?page=${page}&pageSize=${WORKOUT_PAGE_SIZE}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (response.status === 401) return { unauthorized: true };
    if (!response.ok) return { failed: true };

    const data = await response.json();
    const batch = Array.isArray(data && data.workouts) ? data.workouts : [];
    if (typeof data?.page_count === 'number' && Number.isFinite(data.page_count)) {
      pageCount = data.page_count;
    } else if (typeof data?.pageCount === 'number' && Number.isFinite(data.pageCount)) {
      pageCount = data.pageCount;
    }

    for (const workout of batch) {
      const id = workout && (workout.id ?? workout.workout_id);
      if (id !== undefined && id !== null && id !== '') {
        const key = String(id);
        if (seen.has(key)) continue;
        seen.add(key);
      }
      workouts.push(workout);
    }

    if (!batch.length) break;
    if (pageCount !== null && page >= pageCount) break;
    if (pageCount === null && batch.length < WORKOUT_PAGE_SIZE) break;
    page += 1;
  }

  return { workouts };
}

// GET /api/stats
async function stats(req, res) {
  const session = getSession(req);

  if (!session || !session.accessToken) {
    return res.status(401).json({
      error: 'not_connected',
      message: 'Connect with Hevy first.',
    });
  }

  if (session.tokenExpiresAt <= Date.now()) {
    session.accessToken = null;
    return res.status(401).json({
      error: 'expired',
      message: 'Your Hevy session expired. Connect with Hevy again.',
    });
  }

  try {
    const fetched = await fetchAllWorkouts(session.accessToken);

    if (fetched.unauthorized) {
      session.accessToken = null;
      return res.status(401).json({
        error: 'expired',
        message: 'Your Hevy session expired. Connect with Hevy again.',
      });
    }

    if (fetched.failed) {
      return res.status(502).json({
        error: 'hevy_unavailable',
        message: 'Hevy did not return your workouts. Please try again.',
      });
    }

    const { calculateGymStats } = require('./calculator');
    const result = calculateGymStats(fetched.workouts);

    return res.json({ demo: false, stats: result });
  } catch (err) {
    return res.status(502).json({
      error: 'hevy_unavailable',
      message: 'Could not reach Hevy. Please try again.',
    });
  }
}

module.exports = { login, callback, stats };
