// Business logic shared by the REST controllers and the AI tools.
const nba = require('./nbaService');
const Player = require('../models/Player');
const PlayerStats = require('../models/PlayerStats');
const Cache = require('../models/Cache');
const PlayerAward = require('../models/PlayerAward');
const PlayerTeam = require('../models/PlayerTeam');
const HttpError = require('../utils/HttpError');
const { currentSeason } = require('../utils/season');
const { ADVANCED_STATS, LOWER_IS_BETTER, VOLUME_FLOOR } = require('../utils/stats');

const REGULAR = 'Regular Season';
const meta = (r) => ({ lastUpdated: r.lastUpdated, ...(r.stale ? { stale: true } : {}) });

// ---------- Players ----------

async function searchPlayers(q, limit = 20) {
  const results = await nba.searchPlayers(q, limit);
  // Add current team where we already have this season's league table cached (no extra NBA.com call).
  const league = await Cache.findOne({ key: `/league/players?season=${currentSeason()}&season_type=Regular+Season` }).lean()
    .catch(() => null);
  const teamById = new Map((league?.data?.rows || []).map((r) => [r.id, r.team]));
  return results.map((p) => ({ ...p, team: teamById.get(p.id) ?? null }));
}

// Major career awards (MVP, All-NBA, All-Star, ...), grouped by award, most prestigious first.
// Cached like every NBA service response, and also written to the playerawards collection used for filtering.
async function getPlayerAwards(id) {
  const res = await nba.getPlayerAwards(id);
  if (!res.stale) {
    PlayerAward.updateOne(
      { playerId: Number(id) },
      { accolades: res.data, awards: res.data.map((a) => a.award), updatedAt: res.lastUpdated },
      { upsert: true }
    ).catch((err) => console.warn('Player awards update failed:', err.message));
  }
  return { playerId: Number(id), accolades: res.data, ...meta(res) };
}

// Players who have won every listed award at least `min` times: [{ award, min }]. A single `award` name means once.
// `count` on a stored accolade is the number of times it was won (seasons, titles, selections).
function awardRequests(awards, award) {
  const list = [...(awards || []), ...(award ? [{ award, min: 1 }] : [])];
  return list.length ? list : null;
}

async function awardWinners(requests) {
  const clauses = requests.map(({ award, min = 1 }) => (min > 1
    ? { accolades: { $elemMatch: { award, count: { $gte: min } } } }
    : { awards: award }));
  const ids = await PlayerAward.distinct('playerId', { $and: clauses });
  if (!ids.length && !(await PlayerAward.exists({}))) {
    throw new HttpError(503, 'Award data is not loaded yet: run nba-service/scripts/build_awards.py');
  }
  return new Set(ids);
}

// Paginated player directory. scope: 'current' (on a roster now) or 'all' (all time); position: G, F or C;
// team: abbreviation, matching only players on that team's roster now (retired players' team is just their last one);
// award: an NBA.com award name such as 'NBA Most Valuable Player', matching players who have won it at least once.
// awards: [{ award, min }], players who have won every one of them at least `min` times (e.g. MVP twice and All-Star five times).
// All-time players for one team: every player who played for it at any point, with the stints they spent there.
// Matched by team id, so a franchise that moved (SEA -> OKC) is one team. Returns Map(playerId -> [{ team, from, to }]).
async function teamHistory(abbreviation) {
  const { id } = await resolveTeam(abbreviation);
  const docs = await PlayerTeam.find({ teamIds: id }, 'playerId stints').lean();
  if (!docs.length && !(await PlayerTeam.exists({}))) {
    throw new HttpError(503, 'Team history is not loaded yet: run nba-service/scripts/build_teams.py');
  }
  return new Map(docs.map((d) => [d.playerId, d.stints.filter((x) => x.teamId === id).map(({ from, to }) => ({ from, to }))]));
}

// The directory tags (scope, position, team, award) as one test on a player-index row, so the list and the
// stat query can never disagree about who a tag matches. `history` (from teamHistory) is used for team when
// scope is 'all'; for current players the team is just their roster team.
function directoryTest({ scope = 'current', position, team }, winners, history) {
  const onTeam = (p) => (scope === 'all' && history ? history.has(p.id) : p.is_active && p.team === team);
  return (p) => (scope === 'all' || p.is_active) && (!position || p.positions.includes(position))
    && (!team || onTeam(p)) && (!winners || winners.has(p.id));
}

// sort: undefined (last name A-Z), 'name_desc', 'debut_desc' (newest first) or 'debut_asc' (oldest first); ties keep name order.
const LIST_SORTS = {
  name_desc: (a, b) => 0 - a.order.localeCompare(b.order),
  debut_desc: (a, b) => (Number(b.p.from_year) || 0) - (Number(a.p.from_year) || 0),
  debut_asc: (a, b) => (Number(a.p.from_year) || 9999) - (Number(b.p.from_year) || 9999),
};

async function listPlayers({ scope = 'current', position, team, award, awards, sort, page = 1, limit = 20 } = {}) {
  const requests = awardRequests(awards, award);
  const [res, winners, history] = await Promise.all([
    nba.getPlayerIndex(), requests ? awardWinners(requests) : null, scope === 'all' && team ? teamHistory(team) : null,
  ]);
  let rows = res.data.filter(directoryTest({ scope, position, team }, winners, history));
  if (LIST_SORTS[sort]) {
    // The index is already in last-name order, so the stable sort keeps that order among equal debut years.
    rows = rows.map((p, i) => ({ p, order: String(i).padStart(6, '0') })).sort(LIST_SORTS[sort]).map((x) => x.p);
  }
  const pages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, pages);
  return {
    scope, position: position || null, team: team || null, award: award || null, awards: awards || null, sort: sort || null, page: current, limit, total: rows.length, pages,
    players: rows.slice((current - 1) * limit, current * limit)
      .map(({ last_name, ...p }) => (history ? { ...p, stints: history.get(p.id) } : p)),
    ...meta(res),
  };
}

async function getPlayer(id) {
  const res = await nba.getPlayerInfo(id);
  const p = res.data;
  Player.updateOne(
    { playerId: p.id },
    {
      playerId: p.id, name: p.name, team: p.team, teamName: p.team_name, teamId: p.team_id,
      position: p.position, height: p.height, weight: p.weight, country: p.country,
      birthdate: p.birthdate, school: p.school, jersey: p.jersey, draftYear: p.draft_year,
      draftNumber: p.draft_number, fromYear: p.from_year, toYear: p.to_year, isActive: p.is_active,
      fetchedAt: res.lastUpdated,
    },
    { upsert: true }
  ).catch((err) => console.warn('Player upsert failed:', err.message));
  return { ...p, ...meta(res) };
}

async function getCareer(id) {
  const res = await nba.getPlayerCareer(id);
  const { regular_season: seasons, playoffs, career_regular_season, career_playoffs } = res.data;
  if (!res.stale) {
    const ops = [
      ...seasons.map((s) => ({ ...s, seasonType: REGULAR })),
      ...playoffs.map((s) => ({ ...s, seasonType: 'Playoffs' })),
    ].map((s) => ({
      updateOne: {
        filter: { playerId: id, season: s.season, seasonType: s.seasonType },
        update: { ...s, playerId: id, perMode: 'PerGame', fetchedAt: res.lastUpdated },
        upsert: true,
        // Mongoose 9 otherwise puts a field that is null here (e.g. fg3_pct before the 3-point line) in both
        // $set and $setOnInsert, which MongoDB rejects as a conflict. The schema defaults are null anyway.
        setDefaultsOnInsert: false,
      },
    }));
    if (ops.length) PlayerStats.bulkWrite(ops).catch((err) => console.warn('PlayerStats write failed:', err.message));
  }
  return {
    playerId: id, perMode: 'PerGame', seasons, playoffs,
    career: career_regular_season, careerPlayoffs: career_playoffs, ...meta(res),
  };
}

async function getLeagueRows(season, seasonType = REGULAR, perMode = 'PerGame') {
  const res = await nba.getLeaguePlayers(season || currentSeason(), seasonType, perMode);
  return { rows: res.data.rows, season: res.data.season, seasonType, ...meta(res) };
}

async function getPlayerSeasonStats(id, season, seasonType = REGULAR) {
  const league = await getLeagueRows(season, seasonType);
  const row = league.rows.find((r) => r.id === id);
  if (!row) throw new HttpError(404, `No ${seasonType} stats for player ${id} in ${league.season}`);
  return { ...row, season: league.season, seasonType, perMode: 'PerGame', lastUpdated: league.lastUpdated };
}

async function getGames(id, season, seasonType = REGULAR, lastN) {
  const res = await nba.getPlayerGames(id, season, seasonType);
  const games = lastN ? res.data.games.slice(0, lastN) : res.data.games; // newest first
  return { playerId: id, season: res.data.season, seasonType, games, ...meta(res) };
}

async function getShots(id, season, seasonType = REGULAR) {
  const res = await nba.getPlayerShots(id, season, seasonType);
  return { playerId: id, season: res.data.season, seasonType, shots: res.data.shots, zones: res.data.zones, ...meta(res) };
}

async function comparePlayers(ids, season, seasonType = REGULAR) {
  const league = await getLeagueRows(season, seasonType);
  const byId = new Map(league.rows.map((r) => [r.id, r]));
  return {
    season: league.season, seasonType, perMode: 'PerGame',
    players: ids.filter((id) => byId.has(id)).map((id) => byId.get(id)),
    missing: ids.filter((id) => !byId.has(id)), // no stats that season
    lastUpdated: league.lastUpdated,
  };
}

// ---------- League-wide ----------

// Default qualifier: at least half the games of the most-played player (keeps 2-game samples off the leaderboard).
const defaultMinGames = (rows) => Math.max(1, Math.floor(Math.max(0, ...rows.map((r) => r.gp || 0)) * 0.5));

// perMode 'Totals': the volume floor (a per-game attempt count) is checked against attempts per game.
function qualifies(row, stat, minGames, perMode = 'PerGame') {
  if (row[stat] === null || row[stat] === undefined) return false;
  if ((row.gp || 0) < minGames) return false;
  const floor = VOLUME_FLOOR[stat];
  if (!floor) return true;
  const attempts = row[floor[0]] ?? 0;
  return (perMode === 'Totals' ? attempts / (row.gp || 1) : attempts) >= floor[1];
}

// Season-total leaders of counting stats have no games minimum (like NBA.com); everything else uses the default.
const leaderMinGames = (rows, stat, perMode) =>
  perMode === 'Totals' && !VOLUME_FLOOR[stat] && !ADVANCED_STATS.includes(stat) ? 0 : defaultMinGames(rows);

async function getLeaders({ stat, season, seasonType = REGULAR, perMode = 'PerGame', limit = 10, minGames }) {
  const league = await getLeagueRows(season, seasonType, perMode);
  const min = minGames ?? leaderMinGames(league.rows, stat, perMode);
  const dir = LOWER_IS_BETTER.has(stat) ? 1 : -1;
  const rows = league.rows
    .filter((r) => qualifies(r, stat, min, perMode))
    .sort((a, b) => dir * (a[stat] - b[stat]));
  return {
    stat, season: league.season, seasonType, perMode, minGames: min,
    total: rows.length, rows: rows.slice(0, limit), lastUpdated: league.lastUpdated,
  };
}

// Stats on the player page's percentile radar. For LOWER_IS_BETTER stats (tov) the percentile is inverted.
const PERCENTILE_STATS = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fg_pct', 'fg3_pct', 'ft_pct', 'ts_pct', 'usg_pct'];

// Stats on the career trends chart; percentile mode ranks each season.
const TREND_STATS = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'min', 'fg_pct', 'fg3_pct', 'ft_pct'];
// LeagueDashPlayerStats (the percentile pool) starts in 1996-97.
const FIRST_LEAGUE_SEASON = '1996-97';

// Where a player's stat ranks among qualified players (same qualifiers as the leaderboards), 0-100.
// qualified=false: the player is under the games or volume floor, so the rank is less meaningful.
function percentileOf(player, stat, rows, minGames) {
  const value = player[stat] ?? null;
  const pool = rows.filter((r) => qualifies(r, stat, minGames)).map((r) => r[stat]);
  const base = { stat, value, poolSize: pool.length, qualified: qualifies(player, stat, minGames) };
  if (value === null || !pool.length) return { ...base, percentile: null };
  const lower = LOWER_IS_BETTER.has(stat);
  const worse = pool.filter((v) => (lower ? v > value : v < value)).length;
  const tied = pool.filter((v) => v === value).length;
  return { ...base, percentile: Math.round((100 * (worse + tied / 2)) / pool.length) };
}

// Seasons before the league-wide tables exist: no pool to rank against, so every stat has percentile null (shown as
// 0 / N/A by the client) and the value comes from the player's own career row when NBA.com recorded it.
async function getEarlyPercentiles(id, season, seasonType) {
  const [career, info] = await Promise.all([getCareer(id), getPlayer(id).catch(() => null)]);
  const row = (seasonType === REGULAR ? career.seasons : career.playoffs).find((s) => s.season === season);
  if (!row) throw new HttpError(404, `No ${seasonType} stats for player ${id} in ${season}`);
  const stats = PERCENTILE_STATS.map((stat) => ({
    stat, value: row[stat] ?? null, poolSize: 0, qualified: false, percentile: null,
  }));
  return {
    playerId: id, name: info?.name ?? null, season, seasonType, perMode: 'PerGame',
    minGames: null, gp: row.gp, stats, noLeagueData: true, lastUpdated: career.lastUpdated,
  };
}

async function getPercentiles(id, season, seasonType = REGULAR) {
  if (season && season < FIRST_LEAGUE_SEASON) return getEarlyPercentiles(id, season, seasonType);
  const league = await getLeagueRows(season, seasonType);
  const player = league.rows.find((r) => r.id === id);
  if (!player) throw new HttpError(404, `No ${seasonType} stats for player ${id} in ${league.season}`);
  const minGames = defaultMinGames(league.rows);
  const stats = PERCENTILE_STATS.map((stat) => percentileOf(player, stat, league.rows, minGames));
  return {
    playerId: id, name: player.name, season: league.season, seasonType, perMode: 'PerGame',
    minGames, gp: player.gp, stats, lastUpdated: league.lastUpdated,
  };
}

// Runs fn over items, at most `limit` at a time (uncached league tables each cost an NBA.com call).
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// Regular-season percentiles for every season of a career from 1996-97 on:
// { seasons: [{ season, minGames, gp, percentiles: { pts: 87, ... }, qualified: { pts: true, ... } }] }.
// A season whose league table cannot be loaded is left out.
async function getCareerPercentiles(id) {
  const career = await getCareer(id);
  const seasons = [...new Set(career.seasons.map((s) => s.season))].filter((s) => s >= FIRST_LEAGUE_SEASON);
  let lastUpdated = null;
  const rows = await mapLimit(seasons, 3, async (season) => {
    const league = await getLeagueRows(season, REGULAR).catch(() => null);
    const player = league?.rows.find((r) => r.id === id);
    if (!player) return null;
    if (!lastUpdated || league.lastUpdated > lastUpdated) lastUpdated = league.lastUpdated;
    const minGames = defaultMinGames(league.rows);
    const ranks = TREND_STATS.map((stat) => percentileOf(player, stat, league.rows, minGames));
    return {
      season, minGames, gp: player.gp,
      percentiles: Object.fromEntries(ranks.map((r) => [r.stat, r.percentile])),
      qualified: Object.fromEntries(ranks.map((r) => [r.stat, r.qualified])),
    };
  });
  return { playerId: id, seasonType: REGULAR, seasons: rows.filter(Boolean), lastUpdated };
}

const OPS = { gte: (a, b) => a >= b, gt: (a, b) => a > b, lte: (a, b) => a <= b, lt: (a, b) => a < b, eq: (a, b) => a === b };

// scope / position / team / award narrow the pool to the same players listPlayers would show for those tags.
// Without any of them every player in the season's table is considered.
async function queryPlayers({ conditions, season, seasonType = REGULAR, sortBy, order, limit = 25, minGames, scope, position, team, award, awards }) {
  const requests = awardRequests(awards, award);
  const tagged = !!(scope || position || team || requests);
  const [league, index, winners, history] = await Promise.all([
    getLeagueRows(season, seasonType),
    tagged ? nba.getPlayerIndex() : null,
    requests ? awardWinners(requests) : null,
    scope === 'all' && team ? teamHistory(team) : null,
  ]);
  const allowed = tagged
    ? new Set(index.data.filter(directoryTest({ scope: scope || 'all', position, team }, winners, history)).map((p) => p.id))
    : null;
  const min = minGames ?? 1;
  const matched = league.rows.filter((r) =>
    (!allowed || allowed.has(r.id)) &&
    (r.gp || 0) >= min &&
    conditions.every((c) => r[c.stat] !== null && r[c.stat] !== undefined && OPS[c.op](r[c.stat], c.value))
  );
  const key = sortBy || conditions[0]?.stat || 'pts';
  const dir = (order || (LOWER_IS_BETTER.has(key) ? 'asc' : 'desc')) === 'asc' ? 1 : -1;
  matched.sort((a, b) => dir * ((a[key] ?? -Infinity) - (b[key] ?? -Infinity)));
  return {
    season: league.season, seasonType, perMode: 'PerGame', conditions, minGames: min,
    ...(tagged ? { scope: scope || 'all', position: position || null, team: team || null, awards: requests } : {}),
    total: matched.length,
    rows: matched.slice(0, limit).map((r) => (history ? { ...r, stints: history.get(r.id) } : r)),
    lastUpdated: league.lastUpdated,
  };
}

// ---------- Teams ----------

async function getTeams() {
  return (await nba.getTeams()).data;
}

// Accepts a team id, abbreviation ("DEN"), nickname ("Nuggets") or full name.
async function resolveTeam(query) {
  const teams = await getTeams();
  const q = String(query).trim().toLowerCase();
  const team = teams.find((t) => String(t.id) === q || t.abbreviation.toLowerCase() === q)
    || teams.find((t) => t.name.toLowerCase() === q || t.nickname.toLowerCase() === q || t.city.toLowerCase() === q)
    || teams.find((t) => t.name.toLowerCase().includes(q));
  if (!team) throw new HttpError(404, `Unknown team: ${query}`);
  return team;
}

// Every team's stats for a season (per game or season totals), with each team's abbreviation for its logo.
async function getLeagueTeams(season, seasonType = REGULAR, perMode = 'PerGame') {
  const res = await nba.getLeagueTeams(season || currentSeason(), seasonType, perMode);
  return { season: res.data.season, seasonType, perMode, total: res.data.rows.length, rows: res.data.rows, ...meta(res) };
}

async function getTeamStats(id, season, seasonType = REGULAR) {
  const res = await nba.getTeamStats(id, season, seasonType);
  return { ...res.data, ...meta(res) };
}

// Listed roster plus anyone else who played for the team that season (on_roster: false),
// each with per-game stats for this team only.
async function getTeamRoster(id, season, seasonType = REGULAR) {
  const res = await nba.getTeamRoster(id, season, seasonType);
  const { players, coaches } = res.data;
  return { teamId: id, season: res.data.season, seasonType, players, coaches, ...meta(res) };
}

async function getStandings(season) {
  const res = await nba.getStandings(season);
  return { ...res.data, ...meta(res) };
}

// Every game of a season, newest first, with opponent score, running record and per-game ratings.
async function getTeamGames(id, season, seasonType = REGULAR, lastN) {
  const res = await nba.getTeamGames(id, season, seasonType);
  const games = lastN ? res.data.games.slice(0, lastN) : res.data.games;
  return { teamId: id, season: res.data.season, seasonType, games, ...meta(res) };
}

// ---------- Salaries ----------
// Read from MongoDB, not the NBA service: see salaryService.
const { getPlayerSalaries, getTeamPayroll } = require('./salaryService');

module.exports = {
  getPlayerSalaries, getTeamPayroll,
  getTeamRoster, getTeamGames, getStandings,
  searchPlayers, listPlayers, getPlayer, getPlayerAwards, getCareer, getPlayerSeasonStats, getGames, getShots, comparePlayers,
  getPercentiles, getCareerPercentiles, getLeaders, getLeagueTeams, queryPlayers, getTeams, resolveTeam, getTeamStats,
};
