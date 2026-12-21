// HTTP client for the Python NBA service, with a MongoDB cache in front of it.
const env = require('../config/env');
const Cache = require('../models/Cache');
const HttpError = require('../utils/HttpError');
const { currentSeason } = require('../utils/season');

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const KEEP_STALE = 7 * 24 * HOUR; // how long an expired entry is kept as a fallback

const FINISHED_SEASON_TTL = 30 * 24 * HOUR;

// A finished season's numbers no longer change, so cache them far longer than the current season's.
// (No season given means the service's default, the current one.)
const seasonTtl = (season, currentTtl) =>
  season && season < currentSeason() ? FINISHED_SEASON_TTL : currentTtl;

const inflight = new Map(); // de-duplicates identical concurrent requests

async function callService(path, params) {
  const url = new URL(path, env.NBA_SERVICE_URL);
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(90 * 1000) });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new HttpError(503, 'NBA data service timed out (NBA.com may be slow or blocking requests)');
    throw new HttpError(503, `NBA data service unreachable at ${env.NBA_SERVICE_URL}: is it running? (cd nba-service && uvicorn app.main:app --port 8000)`);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch { /* not JSON */ }
    throw new HttpError(res.status === 404 ? 404 : 502, detail || 'NBA data service error');
  }
  return res.json();
}

/**
 * Returns { data, lastUpdated, stale }.
 * Fresh cache -> cache. Otherwise fetch; if that fails, fall back to a stale cache entry.
 */
async function cached(path, params, ttlMs) {
  const key = `${path}?${new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v != null && v !== '')).toString()}`;
  const hit = await Cache.findOne({ key }).lean();
  if (hit && Date.now() - hit.fetchedAt.getTime() < ttlMs) {
    return { data: hit.data, lastUpdated: hit.fetchedAt, stale: false };
  }

  if (!inflight.has(key)) {
    inflight.set(key, (async () => {
      try {
        const data = await callService(path, params);
        const fetchedAt = new Date();
        await Cache.updateOne(
          { key },
          { key, data, fetchedAt, expiresAt: new Date(fetchedAt.getTime() + ttlMs + KEEP_STALE) },
          { upsert: true }
        );
        return { data, lastUpdated: fetchedAt, stale: false };
      } finally {
        inflight.delete(key);
      }
    })());
  }

  try {
    return await inflight.get(key);
  } catch (err) {
    if (hit && err.status !== 404) {
      console.warn(`NBA service failed for ${key}; serving stale cache from ${hit.fetchedAt.toISOString()}`);
      return { data: hit.data, lastUpdated: hit.fetchedAt, stale: true };
    }
    throw err;
  }
}

module.exports = {
  // Player search uses nba_api's bundled static list, so it is fast and not cached.
  searchPlayers: (q, limit) => callService('/players/search', { q, limit }),
  // Every player in NBA history with last team and G/F/C positions (one NBA.com call).
  getPlayerIndex: () => cached('/players/index', {}, 24 * HOUR),
  getPlayerInfo: (id) => cached(`/players/${id}`, {}, 24 * HOUR),
  // Awards change a few times a season at most.
  getPlayerAwards: (id) => cached(`/players/${id}/awards`, { v: 2 }, 24 * HOUR),
  getPlayerCareer: (id) => cached(`/players/${id}/career`, {}, 6 * HOUR),
  getPlayerGames: (id, season, seasonType) =>
    cached(`/players/${id}/games`, { season, season_type: seasonType }, 1 * HOUR),
  getPlayerShots: (id, season, seasonType) =>
    // v: bump when the response shape changes so old cache entries are not reused.
    cached(`/players/${id}/shots`, { season, season_type: seasonType, v: 2 }, 1 * HOUR),
  // perMode 'Totals' gives season totals for the basic stats; per-game is the default (and keeps its old cache key).
  getLeaguePlayers: (season, seasonType, perMode) =>
    cached('/league/players', { season, season_type: seasonType, per_mode: perMode === 'Totals' ? 'Totals' : undefined },
      seasonTtl(season, 3 * HOUR)),
  getLeagueTeams: (season, seasonType, perMode) =>
    cached('/league/teams', { season, season_type: seasonType, per_mode: perMode === 'Totals' ? 'Totals' : undefined },
      seasonTtl(season, 3 * HOUR)),
  getStandings: (season) => cached('/standings', { season }, seasonTtl(season, 1 * HOUR)),
  getTeams: () => cached('/teams', { v: 2 }, 7 * 24 * HOUR),
  getTeamStats: (id, season, seasonType) =>
    cached(`/teams/${id}/stats`, { season, season_type: seasonType, v: 3 }, 3 * HOUR),
  getTeamRoster: (id, season, seasonType) =>
    cached(`/teams/${id}/roster`, { season, season_type: seasonType }, 3 * HOUR),
  getTeamGames: (id, season, seasonType) =>
    cached(`/teams/${id}/games`, { season, season_type: seasonType }, 1 * HOUR),
};
