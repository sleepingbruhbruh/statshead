// SAMPLE DATA for building the UI before the backend exists.
// Numbers are illustrative only — not real NBA statistics.
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();

const PLAYERS = [
  { id: 201939, name: 'Stephen Curry', team: 'GSW', position: 'G', height: '6-2', country: 'USA' },
  { id: 2544, name: 'LeBron James', team: 'LAL', position: 'F', height: '6-9', country: 'USA' },
  { id: 203999, name: 'Nikola Jokic', team: 'DEN', position: 'C', height: '6-11', country: 'Serbia' },
  { id: 203507, name: 'Giannis Antetokounmpo', team: 'MIL', position: 'F', height: '6-11', country: 'Greece' },
  { id: 1629029, name: 'Luka Doncic', team: 'LAL', position: 'G-F', height: '6-6', country: 'Slovenia' },
  { id: 1628983, name: 'Shai Gilgeous-Alexander', team: 'OKC', position: 'G', height: '6-6', country: 'Canada' },
  { id: 1628369, name: 'Jayson Tatum', team: 'BOS', position: 'F', height: '6-8', country: 'USA' },
  { id: 203081, name: 'Damian Lillard', team: 'POR', position: 'G', height: '6-2', country: 'USA' },
];

// Deterministic pseudo-random so the sample data is stable between reloads.
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function seasonLine(id, season, rand) {
  const base = { pts: 18 + rand() * 12, reb: 4 + rand() * 8, ast: 3 + rand() * 6 };
  return {
    season,
    team: PLAYERS.find((p) => p.id === id).team,
    gp: Math.round(55 + rand() * 27),
    pts: +base.pts.toFixed(1),
    reb: +base.reb.toFixed(1),
    ast: +base.ast.toFixed(1),
    age: 24 + SEASONS.indexOf(season),
    min: +(30 + rand() * 6).toFixed(1),
    fgm: +(base.pts / 2.6).toFixed(1),
    fga: +(base.pts / 1.25).toFixed(1),
    fg3m: +(1 + rand() * 3).toFixed(1),
    fg3a: +(3.5 + rand() * 5).toFixed(1),
    ftm: +(2 + rand() * 4).toFixed(1),
    fta: +(3 + rand() * 4).toFixed(1),
    tov: +(1.5 + rand() * 2).toFixed(1),
    pf: +(1.5 + rand() * 1.5).toFixed(1),
    stl: +(0.6 + rand() * 1.2).toFixed(1),
    blk: +(0.2 + rand() * 1.2).toFixed(1),
    fg_pct: +(0.44 + rand() * 0.12).toFixed(3),
    fg3_pct: rand() > 0.1 ? +(0.3 + rand() * 0.12).toFixed(3) : null,
    ft_pct: +(0.7 + rand() * 0.22).toFixed(3),
  };
}

// Six seasons ending with the current one (season starts in October).
const SEASONS = (() => {
  const d = new Date();
  const start = d.getMonth() >= 9 ? d.getFullYear() : d.getFullYear() - 1;
  return Array.from({ length: 6 }, (_, i) => start - 5 + i).map((y) => `${y}-${String(y + 1).slice(-2)}`);
})();
function career(id) {
  const rand = seeded(id);
  return SEASONS.map((s) => seasonLine(id, s, rand));
}

// ---- Chat ----
const conversations = [];

export async function sendMessage(message, conversationId) {
  await delay(700);
  let convo = conversations.find((c) => c.id === conversationId);
  if (!convo) {
    convo = { id: String(Date.now()), title: message.slice(0, 40), messages: [], updatedAt: now() };
    conversations.unshift(convo);
  }
  const mentioned = PLAYERS.filter((p) =>
    message.toLowerCase().includes(p.name.split(' ').at(-1).toLowerCase())
  );
  let reply;
  if (mentioned.length >= 2) {
    reply = {
      role: 'assistant',
      content: `Here is a comparison of ${mentioned.map((p) => p.name).join(' and ')}. (Sample data — connect the backend for real stats.)`,
      blocks: [{ type: 'compare', ids: mentioned.map((p) => p.id).slice(0, 4) }],
    };
  } else if (mentioned.length === 1) {
    const p = mentioned[0];
    const s = career(p.id).at(-1);
    reply = {
      role: 'assistant',
      content: `${p.name} is averaging ${s.pts} PPG, ${s.reb} RPG and ${s.ast} APG in ${s.season}. (Sample data — connect the backend for real stats.)`,
      blocks: [{ type: 'player', id: p.id, season: s.season, statLine: true, career: {}, percentiles: { season: s.season } }],
    };
  } else {
    reply = {
      role: 'assistant',
      content:
        'Demo mode: I can only recognise a few sample players (Curry, James, Jokic, Antetokounmpo, Doncic, Gilgeous-Alexander, Tatum, Lillard). Start the backend and set VITE_USE_MOCK=false for real answers.',
    };
  }
  reply.lastUpdated = now();
  convo.messages.push({ role: 'user', content: message }, reply);
  convo.updatedAt = now();
  return { conversationId: convo.id, message: reply };
}

export async function listConversations() {
  await delay(100);
  return conversations.map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
}
export async function getConversation(id) {
  await delay(100);
  const c = conversations.find((x) => x.id === id);
  if (!c) throw new Error('Conversation not found');
  return c;
}
export async function deleteConversation(id) {
  const i = conversations.findIndex((c) => c.id === id);
  if (i >= 0) conversations.splice(i, 1);
  return null;
}

// ---- Players ----
export async function searchPlayers(q) {
  await delay(150);
  const t = (q || '').toLowerCase();
  return PLAYERS.filter((p) => p.name.toLowerCase().includes(t));
}
// awards: [{ award, min }] or the comma form 'name:min,name:min' the API takes; every one must be won at least min times.
const hasAwards = (id, awards) => {
  const reqs = typeof awards === 'string'
    ? awards.split(',').filter(Boolean).map((x) => ({ award: x.slice(0, x.lastIndexOf(':')), min: Number(x.slice(x.lastIndexOf(':') + 1)) }))
    : awards || [];
  return reqs.every((r) => mockAccolades(id).some((a) => a.award === r.award && (a.count ?? 1) >= r.min));
};
export async function listPlayers({ scope = 'current', position, team, award, awards, sort, page = 1, limit = 20 } = {}) {
  await delay(150);
  const rows = PLAYERS
    .map((p) => ({ id: p.id, name: p.name, team: p.team, positions: p.position.split('-'), is_active: true }))
    .filter((p) => (!position || p.positions.includes(position)) && (!team || p.team === team)
      && (!award || mockAccolades(p.id).some((a) => a.award === award)) && hasAwards(p.id, awards));
  if (sort === 'name_desc') rows.reverse();
  const pages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, pages);
  return { scope, position: position || null, team: team || null, page: current, limit, total: rows.length, pages,
    award: award || null, players: rows.slice((current - 1) * limit, current * limit) };
}
export async function getPlayer(id) {
  await delay();
  const p = PLAYERS.find((x) => x.id === Number(id));
  if (!p) throw new Error('Player not found');
  return p;
}
export async function getPlayerCareer(id) {
  await delay();
  const seasons = career(Number(id));
  const avg = (k) => {
    const vals = seasons.map((s) => s[k]).filter((v) => v != null);
    return vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(k.endsWith('_pct') ? 3 : 1) : null;
  };
  const keys = Object.keys(seasons[0]).filter((k) => !['season', 'team', 'age'].includes(k));
  const totals = Object.fromEntries(keys.map((k) => [k, avg(k)]));
  totals.gp = seasons.reduce((a, s) => a + s.gp, 0);
  return { playerId: Number(id), seasons, playoffs: [], career: totals, careerPlayoffs: null, lastUpdated: now() };
}
export async function getPlayerStats(id) {
  await delay();
  return { ...career(Number(id)).at(-1), lastUpdated: now() };
}
export async function getPlayerGames(id, season = SEASONS.at(-1)) {
  await delay();
  const rand = seeded(Number(id) + 7 + SEASONS.indexOf(season));
  const opps = ['BOS', 'MIA', 'PHX', 'NYK', 'DAL', 'SAC', 'MIN', 'CHI', 'ATL', 'HOU'];
  const count = season === SEASONS.at(-1) ? 24 : 72;
  const games = Array.from({ length: count }, (_, i) => ({
    date: new Date(Date.now() - (i + 1) * 2.5 * 86400000).toISOString().slice(0, 10),
    matchup: `${rand() > 0.5 ? 'vs' : '@'} ${opps[i % opps.length]}`,
    result: rand() > 0.45 ? 'W' : 'L',
    min: Math.round(28 + rand() * 10),
    pts: Math.round(12 + rand() * 25),
    reb: Math.round(2 + rand() * 10),
    ast: Math.round(1 + rand() * 10),
  }));
  return { playerId: Number(id), season, games, lastUpdated: now() };
}
export async function getPlayerShots(id, season = SEASONS.at(-1)) {
  await delay();
  const rand = seeded(Number(id) + 11 + SEASONS.indexOf(season));
  const shots = Array.from({ length: 900 }, () => {
    const r = rand() < 0.35 ? rand() * 80 : rand() < 0.4 ? 80 + rand() * 140 : 237 + rand() * 40;
    const a = rand() * Math.PI;
    const x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
    const zone = r < 40 ? 'Restricted Area' : r < 237 ? (r < 100 ? 'In The Paint (Non-RA)' : 'Mid-Range') : 'Above the Break 3';
    const made = rand() < (r < 40 ? 0.65 : r < 237 ? 0.43 : 0.37);
    const lg = r < 40 ? 0.65 : r < 237 ? 0.43 : 0.36;
    const lgf = r < 40 ? 0.27 : r < 100 ? 0.1 : r < 237 ? 0.25 : 0.38; // league share of attempts in this zone
    return { x, y, made, three: r >= 237, lg, fz: zone, lgf, zone, dist: Math.round(r / 10), type: r < 40 ? 'Layup Shot' : 'Jump Shot' };
  });
  const league = { 'Restricted Area': 0.66, 'In The Paint (Non-RA)': 0.44, 'Mid-Range': 0.42, 'Above the Break 3': 0.35 };
  const zones = Object.keys(league).map((zone) => {
    const z = shots.filter((s) => s.zone === zone);
    const fgm = z.filter((s) => s.made).length;
    return { zone, fga: z.length, fgm, fg_pct: z.length ? +(fgm / z.length).toFixed(3) : null, league_fg_pct: league[zone] };
  });
  return { playerId: Number(id), season, shots, zones, lastUpdated: now() };
}
export async function comparePlayers(ids) {
  await delay();
  const players = ids.map((id) => {
    const p = PLAYERS.find((x) => x.id === Number(id));
    return { id: p.id, name: p.name, ...career(p.id).at(-1) };
  });
  return { season: SEASONS.at(-1), players, missing: [], lastUpdated: now() };
}

// ---- Stats ----
const RATE_KEYS = new Set(['gp', 'age', 'fg_pct', 'fg3_pct', 'ft_pct']);
const LOWER_BETTER = new Set(['tov', 'pf', 'def_rating', 'tov_pct']);

// Sample advanced stats, derived from the per-game line.
function withAdvanced(r) {
  const rand = seeded(r.id + 7);
  return {
    ...r,
    ts_pct: +(r.pts / (2 * (r.fga + 0.44 * r.fta))).toFixed(3),
    efg_pct: +((r.fgm + 0.5 * r.fg3m) / r.fga).toFixed(3),
    usg_pct: +(0.22 + rand() * 0.12).toFixed(3),
    ast_pct: +(0.15 + rand() * 0.25).toFixed(3),
    reb_pct: +(0.07 + rand() * 0.12).toFixed(3),
    tov_pct: +(0.09 + rand() * 0.06).toFixed(3),
    off_rating: +(112 + rand() * 12).toFixed(1),
    def_rating: +(106 + rand() * 10).toFixed(1),
    pie: +(0.12 + rand() * 0.1).toFixed(3),
  };
}

export async function getLeaders({ stat, season, perMode = 'PerGame', limit = 10 }) {
  await delay();
  const rows = PLAYERS.map((p) => {
    const r = withAdvanced({ id: p.id, name: p.name, team: p.team, ...career(p.id).at(-1) });
    r.net_rating = +(r.off_rating - r.def_rating).toFixed(1);
    if (perMode === 'Totals') {
      for (const k of Object.keys(r)) {
        if (typeof r[k] === 'number' && k !== 'id' && !RATE_KEYS.has(k) && !k.endsWith('_pct') && !k.endsWith('_rating') && k !== 'pie') {
          r[k] = Math.round(r[k] * r.gp);
        }
      }
    }
    return r;
  })
    .filter((r) => r[stat] != null)
    .sort((a, b) => (LOWER_BETTER.has(stat) ? a[stat] - b[stat] : b[stat] - a[stat]));
  return { stat, season: season || SEASONS.at(-1), perMode, total: rows.length, rows: rows.slice(0, limit), lastUpdated: now() };
}

export async function queryPlayers({ conditions, limit = 25, position, team, award, awards }) {
  await delay();
  const ops = { gte: (a, b) => a >= b, gt: (a, b) => a > b, lte: (a, b) => a <= b, lt: (a, b) => a < b, eq: (a, b) => a === b };
  const all = PLAYERS.map((p) => ({ id: p.id, name: p.name, team: p.team, ...career(p.id).at(-1) }));
  const rows = all
    .filter((r) => (!position || PLAYERS.find((p) => p.id === r.id).position.split('-').includes(position))
      && (!team || r.team === team) && (!award || mockAccolades(r.id).some((a) => a.award === award)) && hasAwards(r.id, awards))
    .filter((r) => conditions.every((c) => r[c.stat] != null && ops[c.op](r[c.stat], c.value)));
  return { season: SEASONS.at(-1), conditions, total: rows.length, rows: rows.slice(0, limit), lastUpdated: now() };
}

// ---- Teams ----
const TEAMS = [
  { id: 1610612738, name: 'Boston Celtics', abbreviation: 'BOS', city: 'Boston', nickname: 'Celtics', year_founded: 1946 },
  { id: 1610612743, name: 'Denver Nuggets', abbreviation: 'DEN', city: 'Denver', nickname: 'Nuggets', year_founded: 1976 },
  { id: 1610612744, name: 'Golden State Warriors', abbreviation: 'GSW', city: 'Golden State', nickname: 'Warriors', year_founded: 1946 },
  { id: 1610612747, name: 'Los Angeles Lakers', abbreviation: 'LAL', city: 'Los Angeles', nickname: 'Lakers', year_founded: 1948 },
  { id: 1610612760, name: 'Oklahoma City Thunder', abbreviation: 'OKC', city: 'Oklahoma City', nickname: 'Thunder', year_founded: 1967 },
];
export async function getTeams() {
  await delay(100);
  return TEAMS;
}
export async function getTeamStats(id, season) {
  await delay();
  const t = TEAMS.find((x) => x.id === Number(id));
  if (!t) throw new Error('Team not found');
  const rand = seeded(t.id);
  const w = Math.round(8 + rand() * 14);
  return {
    id: t.id, name: t.name, season: season || SEASONS.at(-1), w, l: 24 - w, w_pct: +(w / 24).toFixed(3), gp: 24,
    pts: +(108 + rand() * 14).toFixed(1), reb: +(40 + rand() * 8).toFixed(1), ast: +(23 + rand() * 7).toFixed(1),
    stl: +(6 + rand() * 3).toFixed(1), blk: +(3.5 + rand() * 3).toFixed(1),
    fg_pct: +(0.44 + rand() * 0.06).toFixed(3), fg3_pct: +(0.33 + rand() * 0.06).toFixed(3), ft_pct: +(0.74 + rand() * 0.1).toFixed(3),
    off_rating: +(110 + rand() * 10).toFixed(1), def_rating: +(110 + rand() * 10).toFixed(1),
    net_rating: +(-6 + rand() * 12).toFixed(1), pace: +(97 + rand() * 5).toFixed(1),
    ranks: Object.fromEntries(['w_pct', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fg_pct', 'fg3_pct', 'ft_pct',
      'ts_pct', 'off_rating', 'def_rating', 'net_rating', 'pace'].map((k) => [k, 1 + Math.floor(rand() * 30)])),
    teams_in_league: 30,
    lastUpdated: now(),
  };
}

export async function getLeagueTeams({ season, perMode = 'PerGame' } = {}) {
  await delay();
  const rows = [];
  for (const t of TEAMS) {
    const s = await getTeamStats(t.id, season);
    const r = { id: t.id, name: t.name, team: t.abbreviation, gp: s.gp, w: s.w, l: s.l, w_pct: s.w_pct };
    for (const k of ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fg_pct', 'fg3_pct', 'ft_pct', 'off_rating', 'def_rating', 'net_rating', 'pace']) r[k] = s[k] ?? +(10 + (t.id % 7)).toFixed(1);
    r.oreb = +(r.reb * 0.25).toFixed(1); r.dreb = +(r.reb * 0.75).toFixed(1);
    r.fgm = +(r.pts / 2.2).toFixed(1); r.fga = +(r.fgm / r.fg_pct).toFixed(1);
    r.fg3m = +(r.fgm * 0.35).toFixed(1); r.fg3a = +(r.fg3m / r.fg3_pct).toFixed(1);
    r.ftm = +(r.pts * 0.17).toFixed(1); r.fta = +(r.ftm / r.ft_pct).toFixed(1);
    r.plus_minus = r.net_rating; r.ts_pct = +(r.pts / (2 * (r.fga + 0.44 * r.fta))).toFixed(3);
    r.efg_pct = +((r.fgm + 0.5 * r.fg3m) / r.fga).toFixed(3);
    r.ast_pct = 0.6; r.reb_pct = 0.5; r.oreb_pct = 0.25; r.dreb_pct = 0.75; r.tov_pct = 0.13; r.pie = 0.5;
    if (perMode === 'Totals') {
      for (const k of ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'oreb', 'dreb', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta']) r[k] = Math.round(r[k] * r.gp);
    }
    rows.push(r);
  }
  return { season: season || SEASONS.at(-1), perMode, total: rows.length, rows, lastUpdated: now() };
}

export async function getStandings(season = SEASONS.at(-1)) {
  await delay();
  const rand = seeded(SEASONS.indexOf(season) + 11);
  const rows = TEAMS.map((t, i) => {
    const w = Math.round(20 + rand() * 40);
    return {
      id: t.id, name: t.name, conference: i % 2 ? 'West' : 'East', division: 'Division',
      w, l: 82 - w, w_pct: +(w / 82).toFixed(3), home: `${Math.round(w / 2)}-${Math.round((82 - w) / 2)}`,
      road: `${Math.round(w / 2)}-${Math.round((82 - w) / 2)}`, l10: '6-4', ppg: 110, opp_ppg: 108, diff: 2, streak: 'W2', conf_record: '10-8', clinch: '',
    };
  });
  for (const conf of ['East', 'West']) {
    const group = rows.filter((r) => r.conference === conf).sort((a, b) => b.w - a.w);
    group.forEach((r, i) => { r.conf_rank = i + 1; r.conf_gb = group[0].w - r.w; });
  }
  return { season, teams: rows, lastUpdated: now() };
}

const teamOf = (id) => {
  const t = TEAMS.find((x) => x.id === Number(id));
  if (!t) throw new Error('Team not found');
  return t;
};

export async function getTeamRoster(id, season = SEASONS.at(-1)) {
  await delay();
  const t = teamOf(id);
  const rand = seeded(t.id + SEASONS.indexOf(season) + 5);
  const named = PLAYERS.filter((p) => p.team === t.abbreviation);
  const fill = ['Alex Carter', 'Jordan Hayes', 'Marcus Bell', 'Tyler Reed', 'Chris Owens', 'Devin Price',
    'Sam Ortiz', 'Noah Fields', 'Eli Brooks', 'Ryan Moss', 'Isaiah Webb', 'Cole Harper', 'Jalen Ross'];
  const players = [...named.map((p) => ({ id: p.id, name: p.name, position: p.position, height: p.height })),
    ...fill.slice(0, 15 - named.length).map((name, i) => ({ id: t.id * 100 + i, name, position: ['G', 'F', 'C', 'G-F', 'F-C'][i % 5], height: `6-${3 + (i % 9)}` }))]
    .map((p, i) => {
      const gp = Math.round(5 + rand() * 19);
      const pts = +((i < named.length ? 22 : 16 - i) + rand() * 6).toFixed(1);
      return {
        ...p, on_roster: i < 14, jersey: String(Math.floor(rand() * 45)), weight: String(Math.round(190 + rand() * 60)),
        age: Math.round(20 + rand() * 14), exp: String(Math.floor(rand() * 12)) || 'R', school: null,
        stats: { gp, min: +(10 + rand() * 25).toFixed(1), pts: Math.max(1, pts), reb: +(1 + rand() * 9).toFixed(1),
          ast: +(0.5 + rand() * 6).toFixed(1), stl: +(rand() * 1.6).toFixed(1), blk: +(rand() * 1.5).toFixed(1),
          tov: +(0.5 + rand() * 2.5).toFixed(1), fg_pct: +(0.4 + rand() * 0.15).toFixed(3),
          fg3_pct: +(0.3 + rand() * 0.12).toFixed(3), ft_pct: +(0.65 + rand() * 0.25).toFixed(3),
          plus_minus: +(-6 + rand() * 12).toFixed(1) },
      };
    });
  return { teamId: t.id, season, players, coaches: [{ id: 1, name: 'Pat Sample', type: 'Head Coach' }], lastUpdated: now() };
}

export async function getTeamGames(id, season = SEASONS.at(-1), seasonType = 'Regular Season') {
  await delay();
  const t = teamOf(id);
  const rand = seeded(t.id + SEASONS.indexOf(season) + (seasonType === 'Playoffs' ? 50 : 0));
  const count = seasonType === 'Playoffs' ? Math.floor(rand() * 3) * 6 : season === SEASONS.at(-1) ? 24 : 82;
  const opps = ['BOS', 'MIA', 'PHX', 'NYK', 'DAL', 'SAC', 'MIN', 'CHI', 'ATL', 'HOU'].filter((o) => o !== t.abbreviation);
  let w = 0, l = 0;
  const games = Array.from({ length: count }, (_, i) => {
    const poss = Math.round(96 + rand() * 8);
    const off = +(104 + rand() * 18).toFixed(1), def = +(104 + rand() * 18).toFixed(1);
    const pts = Math.round((off * poss) / 100), opp = Math.round((def * poss) / 100);
    const result = pts > opp ? 'W' : 'L';
    if (result === 'W') w += 1; else l += 1;
    const fga = Math.round(84 + rand() * 10), fg3a = Math.round(32 + rand() * 12), fta = Math.round(16 + rand() * 12);
    return {
      game_id: `${t.id}-${i}`, date: new Date(Date.now() - (count - i) * 2.2 * 86400000).toISOString().slice(0, 10),
      matchup: `${t.abbreviation} ${rand() > 0.5 ? 'vs.' : '@'} ${opps[i % opps.length]}`, result, record: `${w}-${l}`,
      pts, opp_pts: opp === pts ? opp - 1 : opp, plus_minus: pts - opp, reb: Math.round(38 + rand() * 12), ast: Math.round(20 + rand() * 10),
      stl: Math.round(4 + rand() * 6), blk: Math.round(2 + rand() * 6), tov: Math.round(9 + rand() * 8),
      fgm: Math.round(fga * (0.42 + rand() * 0.1)), fga, fg3m: Math.round(fg3a * (0.3 + rand() * 0.12)), fg3a,
      ftm: Math.round(fta * (0.7 + rand() * 0.2)), fta,
      off_rating: off, def_rating: def, net_rating: +(off - def).toFixed(1), pace: poss, poss,
    };
  }).reverse();
  return { teamId: t.id, season, seasonType, games, lastUpdated: now() };
}

// ---- Auth (not available without the backend) ----
const noAuth = async () => { throw new Error('Accounts are not available in demo mode'); };
export const register = noAuth;
export const login = noAuth;
export const me = noAuth;

export async function getPlayerPercentiles(id, season) {
  await delay();
  const rand = seeded(Number(id) + 3);
  const line = career(Number(id)).at(-1);
  const stats = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fg_pct', 'fg3_pct', 'ft_pct', 'ts_pct', 'usg_pct'].map((stat) => ({
    stat, value: line[stat] ?? +(stat === 'ts_pct' ? 0.55 + rand() * 0.1 : 0.22 + rand() * 0.12).toFixed(3),
    percentile: Math.round(30 + rand() * 69), qualified: true, poolSize: 250,
  }));
  return { playerId: Number(id), season: season || SEASONS.at(-1), minGames: 20, stats, lastUpdated: now() };
}

export async function getPlayerCareerPercentiles(id) {
  await delay();
  const rand = seeded(Number(id) + 7);
  const stats = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'min', 'fg_pct', 'fg3_pct', 'ft_pct'];
  const seasons = career(Number(id)).map((line) => ({
    season: line.season, minGames: 20, gp: line.gp,
    percentiles: Object.fromEntries(stats.map((s) => [s, Math.round(30 + rand() * 69)])),
    qualified: Object.fromEntries(stats.map((s) => [s, true])),
  }));
  return { playerId: Number(id), seasonType: 'Regular Season', seasons, lastUpdated: now() };
}

// ---- Salaries (demo numbers) ----
const MOCK_CAP = { minimum: 148465000, cap: 164961000, tax: 200428000, first_apron: 209015000, second_apron: 221686000 };

export async function getTeamPayroll(id, season = SEASONS.at(-1)) {
  const roster = await getTeamRoster(id, season);
  const rand = seeded(Number(id) + 13);
  const sizes = [0.3, 0.26, 0.15, 0.08, 0.06, 0.045, 0.03, 0.02, 0.018, 0.016, 0.015, 0.014, 0.013, 0.012];
  const players = roster.players.filter((p) => p.on_roster).slice(0, sizes.length)
    .map((p, i) => ({ id: p.id, name: p.name, salary: Math.round(195e6 * sizes[i] * (0.85 + rand() * 0.3)) }))
    .sort((a, b) => b.salary - a.salary);
  return { teamId: Number(id), season, seasonsCovered: [SEASONS.at(-1)], total: players.reduce((a, p) => a + p.salary, 0),
    cap: season === SEASONS.at(-1) ? MOCK_CAP : null, players, lastUpdated: now() };
}

// Illustrative only, like the rest of this file.
const MOCK_ACCOLADES = {
  201939: [['NBA Champion', 'Champ', 4], ['NBA Most Valuable Player', 'MVP', 2], ['NBA Finals Most Valuable Player', 'FMVP', 1], ['All-NBA', 'All-NBA', 10], ['NBA All-Star', 'All-Star', 11]],
  2544: [['NBA Champion', 'Champ', 4], ['NBA Most Valuable Player', 'MVP', 4], ['NBA Finals Most Valuable Player', 'FMVP', 4], ['All-NBA', 'All-NBA', 21], ['All-Defensive Team', 'All-Def', 6], ['NBA All-Star', 'All-Star', 22], ['NBA Rookie of the Year', 'ROY', 1]],
  203999: [['NBA Champion', 'Champ', 1], ['NBA Most Valuable Player', 'MVP', 3], ['NBA Finals Most Valuable Player', 'FMVP', 1], ['All-NBA', 'All-NBA', 8], ['NBA All-Star', 'All-Star', 8], ['All-Rookie Team', 'All-Rookie', 1]],
};
const mockAccolades = (id) => (MOCK_ACCOLADES[Number(id)] || [['NBA All-Star', 'All-Star', 3], ['All-NBA', 'All-NBA', 2]])
    .map(([award, label, count]) => ({ award, label, count,
      seasons: Array.from({ length: count }, (_, i) => {
        const y = Number(SEASONS.at(-1).slice(0, 4)) - count + 1 + i;
        return { season: `${y}-${String(y + 1).slice(-2)}` };
      }) }));
export async function getPlayerAwards(id) {
  await delay();
  return { playerId: Number(id), accolades: mockAccolades(id), lastUpdated: now() };
}

export async function getPlayerSalaries(id) {
  await delay();
  const p = PLAYERS.find((x) => x.id === Number(id));
  const rand = seeded(Number(id) + 17);
  return { playerId: Number(id), seasonsCovered: [SEASONS.at(-1)],
    salaries: p ? [{ season: SEASONS.at(-1), team: p.team, salary: Math.round(20e6 + rand() * 35e6), league_rank: Math.ceil(rand() * 40), players_ranked: 480 }] : [],
    caps: { [SEASONS.at(-1)]: 154647000 }, lastUpdated: now() };
}
