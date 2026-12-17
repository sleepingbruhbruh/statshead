// Tools the AI may call (function calling). Each tool has a zod schema (validated before running
// and converted to JSON Schema for the model) and a handler that only calls predefined stats functions.
const { z } = require('zod');
const stats = require('../services/statsService');
const { ALL_STATS } = require('../utils/stats');
const { SEASON_REGEX } = require('../utils/season');

const season = z.string().regex(SEASON_REGEX).optional()
  .describe('Season like "2024-25". Omit for the current season.');
const seasonType = z.enum(['Regular Season', 'Playoffs']).optional().describe('Defaults to Regular Season.');
const playerId = z.number().int().positive().describe('NBA player id from search_players.');
const statKey = z.enum(ALL_STATS);

// Keep tool output small: the model only needs the main fields.
const KEY_FIELDS = ['id', 'name', 'team', 'gp', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov',
  'fg_pct', 'fg3_pct', 'ft_pct', 'ts_pct', 'efg_pct', 'usg_pct'];
const slim = (row, extra = []) => Object.fromEntries(
  [...KEY_FIELDS, ...extra].filter((k) => k in row).map((k) => [k, row[k]])
);

const tools = {
  search_players: {
    description: 'Find NBA players (current and historical) by name. Use this first to get a player id.',
    schema: z.object({ query: z.string().min(2).describe('Full or partial player name.') }),
    run: async ({ query }) => ({ data: await stats.searchPlayers(query, 8) }),
  },

  get_player_info: {
    description: 'Biographical info for a player: team, position, height, weight, country, draft, years active.',
    schema: z.object({ player_id: playerId }),
    run: async ({ player_id }) => ({ data: await stats.getPlayer(player_id) }),
  },

  get_player_stats: {
    description:
      'Per-game stats for one player. With career=true returns every season (regular season and playoffs) plus career averages. ' +
      'Otherwise returns one season including advanced stats (ts_pct, efg_pct, usg_pct, ast_pct, tov_pct, off_rating, def_rating, net_rating, pie).',
    schema: z.object({
      player_id: playerId,
      season,
      season_type: seasonType,
      career: z.boolean().optional().describe('true for the full career by season.'),
    }),
    run: async ({ player_id, season: s, season_type, career }) => {
      if (career) {
        const c = await stats.getCareer(player_id);
        const cols = ['season', 'team', 'gp', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'fg_pct', 'fg3_pct', 'ft_pct'];
        const pickCols = (r) => Object.fromEntries(cols.map((k) => [k, r[k] ?? null]));
        return {
          data: { ...c, seasons: c.seasons.map(pickCols), playoffs: c.playoffs.map(pickCols) },
          display: c.seasons.length > 1
            ? { chart: { type: 'line', xKey: 'season', series: ['pts', 'reb', 'ast'], data: c.seasons.map(pickCols) } }
            : undefined,
          lastUpdated: c.lastUpdated,
        };
      }
      const row = await stats.getPlayerSeasonStats(player_id, s, season_type);
      return { data: row, display: { table: { rows: [row] } }, lastUpdated: row.lastUpdated };
    },
  },

  get_player_game_logs: {
    description: 'Game-by-game box scores for a player in one season, newest first.',
    schema: z.object({
      player_id: playerId, season, season_type: seasonType,
      last_n: z.number().int().min(1).max(82).optional().describe('Only the most recent N games (default 10).'),
    }),
    run: async ({ player_id, season: s, season_type, last_n }) => {
      const g = await stats.getGames(player_id, s, season_type, last_n ?? 10);
      const cols = ['date', 'matchup', 'result', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'fgm', 'fga', 'fg3m', 'fg3a', 'plus_minus'];
      return {
        data: { ...g, games: g.games.map((x) => Object.fromEntries(cols.map((k) => [k, x[k] ?? null]))) },
        lastUpdated: g.lastUpdated,
      };
    },
  },

  compare_players: {
    description: 'Compare 2-5 players side by side for one season (per-game basic and advanced stats).',
    schema: z.object({ player_ids: z.array(playerId).min(2).max(5), season, season_type: seasonType }),
    run: async ({ player_ids, season: s, season_type }) => {
      const c = await stats.comparePlayers(player_ids, s, season_type);
      const advanced = ['off_rating', 'def_rating', 'net_rating', 'ast_pct', 'tov_pct', 'pie', 'fg3m', 'fg3a'];
      return {
        data: { ...c, players: c.players.map((p) => slim(p, advanced)) },
        display: c.players.length
          ? { table: { rows: c.players }, chart: { type: 'bar', xKey: 'name', series: ['pts', 'reb', 'ast'], data: c.players } }
          : undefined,
        lastUpdated: c.lastUpdated,
      };
    },
  },

  get_league_leaders: {
    description: 'Top players in one per-game stat for a season. Players must meet a minimum games played.',
    schema: z.object({
      stat: statKey, season, season_type: seasonType,
      limit: z.number().int().min(1).max(25).optional().describe('Default 10.'),
      min_games: z.number().int().min(0).optional().describe('Minimum games played. Default: half the season so far.'),
    }),
    run: async ({ stat, season: s, season_type, limit, min_games }) => {
      const l = await stats.getLeaders({ stat, season: s, seasonType: season_type, limit: limit ?? 10, minGames: min_games });
      return {
        data: { ...l, rows: l.rows.map((r) => slim(r, [stat])) },
        display: l.rows.length
          ? { table: { rows: l.rows }, chart: { type: 'bar', xKey: 'name', series: [stat], data: l.rows } }
          : undefined,
        lastUpdated: l.lastUpdated,
      };
    },
  },

  query_player_leaders: {
    description:
      'Find players matching several stat conditions, e.g. pts >= 25 AND reb >= 5 AND ast >= 5. ' +
      'Percentages are fractions (0.40 = 40%).',
    schema: z.object({
      conditions: z.array(z.object({
        stat: statKey,
        op: z.enum(['gte', 'gt', 'lte', 'lt', 'eq']),
        value: z.number(),
      })).min(1).max(8),
      season, season_type: seasonType,
      sort_by: statKey.optional(),
      order: z.enum(['asc', 'desc']).optional(),
      limit: z.number().int().min(1).max(50).optional().describe('Default 25.'),
      min_games: z.number().int().min(0).optional().describe('Default 1.'),
    }),
    run: async ({ conditions, season: s, season_type, sort_by, order, limit, min_games }) => {
      const q = await stats.queryPlayers({
        conditions, season: s, seasonType: season_type, sortBy: sort_by, order, limit: limit ?? 25, minGames: min_games,
      });
      const extra = conditions.map((c) => c.stat);
      return {
        data: { ...q, rows: q.rows.map((r) => slim(r, extra)) },
        display: q.rows.length ? { table: { rows: q.rows } } : undefined,
        lastUpdated: q.lastUpdated,
      };
    },
  },

  get_team_stats: {
    description: 'Per-game team stats for a season (record, basic stats, offensive/defensive/net rating, pace).',
    schema: z.object({
      team: z.string().min(2).describe('Team name, nickname, city or abbreviation, e.g. "Celtics" or "BOS".'),
      season, season_type: seasonType,
    }),
    run: async ({ team, season: s, season_type }) => {
      const t = await stats.resolveTeam(team);
      const data = await stats.getTeamStats(t.id, s, season_type);
      return { data, lastUpdated: data.lastUpdated };
    },
  },

  get_team_roster: {
    description: "A team's roster for a season with each player's per-game stats for that team, plus the coaching staff. "
      + 'Players with on_roster=false played for the team that season but are no longer on its listed roster.',
    schema: z.object({
      team: z.string().min(2).describe('Team name, nickname, city or abbreviation, e.g. "Celtics" or "BOS".'),
      season, season_type: seasonType,
    }),
    run: async ({ team, season: s, season_type }) => {
      const t = await stats.resolveTeam(team);
      const r = await stats.getTeamRoster(t.id, s, season_type);
      const rows = r.players.map((p) => ({
        id: p.id, name: p.name, position: p.position ?? null, on_roster: p.on_roster, ...(p.stats ? slim(p.stats) : {}),
      }));
      return {
        data: { team: t.name, season: r.season, coaches: r.coaches.filter((c) => c.type === 'Head Coach'), players: rows },
        display: rows.length ? { table: { rows } } : undefined,
        lastUpdated: r.lastUpdated,
      };
    },
  },

  get_player_salary: {
    description: "A player's salary by season (USD), with the team paying it and the player's league-wide salary rank. "
      + 'Only covers the seasons listed in seasons_covered. A player waived and signed elsewhere has a row per team with what that team paid; '
      + 'their salary for the season is the sum, and league_rank ranks that sum.',
    schema: z.object({ player_id: playerId }),
    run: async ({ player_id }) => {
      const r = await stats.getPlayerSalaries(player_id);
      return {
        data: { seasons_covered: r.seasonsCovered, salaries: r.salaries },
        display: r.salaries.length ? { table: { rows: r.salaries.map(({ team_id, ...row }) => row) } } : undefined, // eslint-disable-line no-unused-vars
        lastUpdated: r.lastUpdated,
      };
    },
  },

  get_team_payroll: {
    description: "A team's player salaries for a season (USD, largest first), its total payroll, and the league's "
      + 'salary floor, cap, luxury tax line and first/second aprons for that season.',
    schema: z.object({
      team: z.string().min(2).describe('Team name, nickname, city or abbreviation, e.g. "Celtics" or "BOS".'),
      season,
    }),
    run: async ({ team, season: s }) => {
      const t = await stats.resolveTeam(team);
      const r = await stats.getTeamPayroll(t.id, s);
      const rows = r.players.map((p) => ({ name: p.name, salary: p.salary }));
      return {
        data: { team: t.name, season: r.season, seasons_covered: r.seasonsCovered, total: r.total, cap: r.cap, players: rows },
        display: rows.length ? { table: { rows } } : undefined,
        lastUpdated: r.lastUpdated,
      };
    },
  },

  get_team_games: {
    description: "A team's game results for a season, newest first: score, record after the game, and offensive/defensive/net rating.",
    schema: z.object({
      team: z.string().min(2).describe('Team name, nickname, city or abbreviation, e.g. "Celtics" or "BOS".'),
      season, season_type: seasonType,
      last_n: z.number().int().min(1).max(82).optional().describe('Only the most recent N games (default 10).'),
    }),
    run: async ({ team, season: s, season_type, last_n }) => {
      const t = await stats.resolveTeam(team);
      const r = await stats.getTeamGames(t.id, s, season_type, last_n ?? 10);
      const rows = r.games.map((g) => ({
        date: g.date, matchup: g.matchup, result: g.result, pts: g.pts, opp_pts: g.opp_pts,
        record: g.record, off_rating: g.off_rating, def_rating: g.def_rating, net_rating: g.net_rating,
      }));
      return {
        data: { team: t.name, season: r.season, games: rows },
        display: rows.length ? { table: { rows } } : undefined,
        lastUpdated: r.lastUpdated,
      };
    },
  },
};

// "tools" array in the OpenAI-compatible format Groq accepts.
const definitions = Object.entries(tools).map(([name, t]) => {
  const { $schema, ...parameters } = z.toJSONSchema(t.schema); // eslint-disable-line no-unused-vars
  return { type: 'function', function: { name, description: t.description, parameters } };
});

// Validates and runs a tool call. Errors go back to the model as data, never thrown.
async function runTool(name, rawArgs) {
  const tool = tools[name];
  if (!tool) return { result: { error: `Unknown tool: ${name}` } };
  let args;
  try {
    args = JSON.parse(rawArgs || '{}');
  } catch {
    return { result: { error: 'Arguments were not valid JSON' } };
  }
  const parsed = tool.schema.safeParse(args);
  if (!parsed.success) {
    return { result: { error: 'Invalid arguments', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) } };
  }
  try {
    const out = await tool.run(parsed.data);
    return { result: out.data, display: out.display, lastUpdated: out.lastUpdated };
  } catch (err) {
    return { result: { error: err.message, status: err.status ?? 500 } };
  }
}

module.exports = { definitions, runTool };
