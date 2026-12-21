// Unavailable stats are null (README) — show a dash, never 0.
export const fmt = (v, digits = 1) =>
  v === null || v === undefined || Number.isNaN(v) ? '—' : Number(v).toFixed(digits);

export const pct = (v) =>
  v === null || v === undefined ? '—' : `${(Number(v) * 100).toFixed(1)}%`;

export const STAT_COLUMNS = [
  { key: 'gp', label: 'GP', format: (v) => fmt(v, 0) },
  { key: 'pts', label: 'PPG' },
  { key: 'reb', label: 'RPG' },
  { key: 'ast', label: 'APG' },
  { key: 'stl', label: 'SPG' },
  { key: 'blk', label: 'BPG' },
  { key: 'fg_pct', label: 'FG%', format: pct },
  { key: 'fg3_pct', label: '3P%', format: pct },
  { key: 'ft_pct', label: 'FT%', format: pct },
];

// Leaders views. perMode is what the API is asked for (advanced stats are rates, so per-game rows carry them).
// categories: the chips on the leaders page; columns: the full leaders table.
// Every key must be in the backend's ALL_STATS.
export const LEADER_MODES = [
  {
    key: 'pergame', label: 'Per game', perMode: 'PerGame',
    categories: [
      { key: 'pts', label: 'Points', short: 'PPG' }, { key: 'reb', label: 'Rebounds', short: 'RPG' },
      { key: 'ast', label: 'Assists', short: 'APG' }, { key: 'stl', label: 'Steals', short: 'SPG' },
      { key: 'blk', label: 'Blocks', short: 'BPG' }, { key: 'fg3m', label: '3PM', short: '3PM' },
      { key: 'fg_pct', label: 'FG%', short: 'FG%' }, { key: 'fg3_pct', label: '3P%', short: '3P%' },
      { key: 'ft_pct', label: 'FT%', short: 'FT%' }, { key: 'min', label: 'Minutes', short: 'MPG' },
      { key: 'oreb', label: 'Off. rebounds', short: 'OREB' }, { key: 'dreb', label: 'Def. rebounds', short: 'DREB' },
      { key: 'fgm', label: 'FG made', short: 'FGM' }, { key: 'fga', label: 'FG attempted', short: 'FGA' }, { key: 'ftm', label: 'FT made', short: 'FTM' },
      { key: 'fg3a', label: '3PA', short: '3PA' }, { key: 'plus_minus', label: 'Plus/minus', short: '+/-' },
      { key: 'tov', label: 'Fewest turnovers', short: 'TOV' },
    ],
    columns: ['gp', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'oreb', 'dreb', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fg_pct', 'fg3_pct', 'ft_pct', 'plus_minus'],
  },
  {
    key: 'totals', label: 'Totals', perMode: 'Totals',
    categories: [
      { key: 'pts', label: 'Points', short: 'PTS' }, { key: 'reb', label: 'Rebounds', short: 'REB' },
      { key: 'ast', label: 'Assists', short: 'AST' }, { key: 'stl', label: 'Steals', short: 'STL' },
      { key: 'blk', label: 'Blocks', short: 'BLK' }, { key: 'fg3m', label: '3-pointers made', short: '3PM' },
      { key: 'ftm', label: 'Free throws made', short: 'FTM' }, { key: 'min', label: 'Minutes', short: 'MIN' },
      { key: 'fgm', label: 'Field goals made', short: 'FGM' }, { key: 'fga', label: 'Field goals attempted', short: 'FGA' },
      { key: 'fg3a', label: '3-pointers attempted', short: '3PA' }, { key: 'fta', label: 'Free throws attempted', short: 'FTA' },
      { key: 'oreb', label: 'Off. rebounds', short: 'OREB' }, { key: 'dreb', label: 'Def. rebounds', short: 'DREB' },
      { key: 'gp', label: 'Games played', short: 'GP' },
    ],
    columns: ['gp', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'oreb', 'dreb', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta'],
  },
  {
    key: 'advanced', label: 'Advanced', perMode: 'PerGame',
    categories: [
      { key: 'ts_pct', label: 'True shooting', short: 'TS%' }, { key: 'efg_pct', label: 'Effective FG%', short: 'eFG%' },
      { key: 'usg_pct', label: 'Usage', short: 'USG%' }, { key: 'pie', label: 'PIE', short: 'PIE' },
      { key: 'net_rating', label: 'Net rating', short: 'NETRTG' }, { key: 'off_rating', label: 'Off. rating', short: 'ORTG' },
      { key: 'def_rating', label: 'Def. rating', short: 'DRTG' }, { key: 'ast_pct', label: 'Assist %', short: 'AST%' },
      { key: 'reb_pct', label: 'Rebound %', short: 'REB%' },
      { key: 'oreb_pct', label: 'Off. rebound %', short: 'OREB%' }, { key: 'dreb_pct', label: 'Def. rebound %', short: 'DREB%' },
      { key: 'tov_pct', label: 'Lowest turnover %', short: 'TOV%' }, { key: 'pace', label: 'Pace', short: 'PACE' },
    ],
    columns: ['gp', 'min', 'ts_pct', 'efg_pct', 'usg_pct', 'ast_pct', 'reb_pct', 'oreb_pct', 'dreb_pct', 'tov_pct', 'pace', 'off_rating', 'def_rating', 'net_rating', 'pie'],
  },
];

// Column headers for the full leaders table.
export const LEADER_COLUMN_LABELS = {
  gp: 'GP', min: 'MIN', pts: 'PTS', reb: 'REB', ast: 'AST', stl: 'STL', blk: 'BLK', tov: 'TOV',
  oreb: 'OREB', dreb: 'DREB', fg3a: '3PA', plus_minus: '+/-', oreb_pct: 'OREB%', dreb_pct: 'DREB%', pace: 'PACE',
  fgm: 'FGM', fga: 'FGA', fg3m: '3PM', ftm: 'FTM', fta: 'FTA', fg_pct: 'FG%', fg3_pct: '3P%', ft_pct: 'FT%',
  ts_pct: 'TS%', efg_pct: 'eFG%', usg_pct: 'USG%', ast_pct: 'AST%', reb_pct: 'REB%', tov_pct: 'TOV%',
  off_rating: 'ORTG', def_rating: 'DRTG', net_rating: 'NETRTG', pie: 'PIE', w: 'W', l: 'L', w_pct: 'W%',
};

// The same three views for teams. The team tables have no usage rate, and wins and losses replace nothing in
// the per-game view: they lead each table, since a team's record is the first thing to look at.
const TEAM_RECORD = { key: 'w', label: 'Wins', short: 'W' };
const TEAM_RECORD_CATEGORIES = [TEAM_RECORD, { key: 'w_pct', label: 'Win %', short: 'W%' }];
export const TEAM_LEADER_MODES = [
  {
    key: 'pergame', label: 'Per game', perMode: 'PerGame',
    categories: [
      ...TEAM_RECORD_CATEGORIES,
      { key: 'pts', label: 'Points', short: 'PPG' }, { key: 'reb', label: 'Rebounds', short: 'RPG' },
      { key: 'ast', label: 'Assists', short: 'APG' }, { key: 'stl', label: 'Steals', short: 'SPG' },
      { key: 'blk', label: 'Blocks', short: 'BPG' }, { key: 'fg3m', label: '3PM', short: '3PM' },
      { key: 'fg_pct', label: 'FG%', short: 'FG%' }, { key: 'fg3_pct', label: '3P%', short: '3P%' },
      { key: 'ft_pct', label: 'FT%', short: 'FT%' }, { key: 'oreb', label: 'Off. rebounds', short: 'OREB' },
      { key: 'dreb', label: 'Def. rebounds', short: 'DREB' }, { key: 'plus_minus', label: 'Plus/minus', short: '+/-' },
      { key: 'tov', label: 'Fewest turnovers', short: 'TOV' },
    ],
    columns: ['gp', 'w', 'l', 'w_pct', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'oreb', 'dreb', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'fg_pct', 'fg3_pct', 'ft_pct', 'plus_minus'],
  },
  {
    key: 'totals', label: 'Totals', perMode: 'Totals',
    categories: [
      TEAM_RECORD,
      { key: 'pts', label: 'Points', short: 'PTS' }, { key: 'reb', label: 'Rebounds', short: 'REB' },
      { key: 'ast', label: 'Assists', short: 'AST' }, { key: 'stl', label: 'Steals', short: 'STL' },
      { key: 'blk', label: 'Blocks', short: 'BLK' }, { key: 'fg3m', label: '3-pointers made', short: '3PM' },
      { key: 'ftm', label: 'Free throws made', short: 'FTM' }, { key: 'fgm', label: 'Field goals made', short: 'FGM' },
      { key: 'fga', label: 'Field goals attempted', short: 'FGA' }, { key: 'fg3a', label: '3-pointers attempted', short: '3PA' },
      { key: 'fta', label: 'Free throws attempted', short: 'FTA' }, { key: 'oreb', label: 'Off. rebounds', short: 'OREB' },
      { key: 'dreb', label: 'Def. rebounds', short: 'DREB' }, { key: 'tov', label: 'Fewest turnovers', short: 'TOV' },
    ],
    columns: ['gp', 'w', 'l', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'oreb', 'dreb', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta'],
  },
  {
    key: 'advanced', label: 'Advanced', perMode: 'PerGame',
    categories: [
      { key: 'net_rating', label: 'Net rating', short: 'NETRTG' }, { key: 'off_rating', label: 'Off. rating', short: 'ORTG' },
      { key: 'def_rating', label: 'Def. rating', short: 'DRTG' }, { key: 'pace', label: 'Pace', short: 'PACE' },
      { key: 'ts_pct', label: 'True shooting', short: 'TS%' }, { key: 'efg_pct', label: 'Effective FG%', short: 'eFG%' },
      { key: 'ast_pct', label: 'Assist %', short: 'AST%' }, { key: 'reb_pct', label: 'Rebound %', short: 'REB%' },
      { key: 'oreb_pct', label: 'Off. rebound %', short: 'OREB%' }, { key: 'dreb_pct', label: 'Def. rebound %', short: 'DREB%' },
      { key: 'tov_pct', label: 'Lowest turnover %', short: 'TOV%' }, { key: 'pie', label: 'PIE', short: 'PIE' },
    ],
    columns: ['gp', 'w', 'l', 'net_rating', 'off_rating', 'def_rating', 'pace', 'ts_pct', 'efg_pct', 'ast_pct', 'reb_pct', 'oreb_pct', 'dreb_pct', 'tov_pct', 'pie'],
  },
];

// Stats the team stat filter offers (keys match the team rows).
export const TEAM_FILTER_STATS = [
  { key: 'w', label: 'Wins', integer: true }, { key: 'l', label: 'Losses', integer: true },
  { key: 'w_pct', label: 'Win %', percent: true },
  { key: 'pts', label: 'PPG' }, { key: 'reb', label: 'RPG' }, { key: 'ast', label: 'APG' },
  { key: 'stl', label: 'SPG' }, { key: 'blk', label: 'BPG' }, { key: 'tov', label: 'TOV' }, { key: 'fg3m', label: '3PM' },
  { key: 'fg_pct', label: 'FG%', percent: true }, { key: 'fg3_pct', label: '3P%', percent: true },
  { key: 'ft_pct', label: 'FT%', percent: true }, { key: 'ts_pct', label: 'TS%', percent: true },
  { key: 'efg_pct', label: 'eFG%', percent: true },
  { key: 'off_rating', label: 'Off. rating' }, { key: 'def_rating', label: 'Def. rating' },
  { key: 'net_rating', label: 'Net rating' }, { key: 'pace', label: 'Pace' }, { key: 'plus_minus', label: '+/-' },
];

// Leaders sort these ascending (same as the backend's LOWER_IS_BETTER).
export const LOWER_IS_BETTER = new Set(['tov', 'pf', 'def_rating', 'tov_pct']);

// NBA season string for a date, e.g. '2026-27'. Seasons start in October (same rule as the backend).
export const currentSeason = (d = new Date()) => {
  const start = d.getMonth() >= 9 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
};

// The current season and the n-1 before it, newest first.
export const recentSeasons = (n = 5) => {
  const start = Number(currentSeason().slice(0, 4));
  return Array.from({ length: n }, (_, i) => `${start - i}-${String(start - i + 1).slice(-2)}`);
};

// Every season from startYear (e.g. 1996 for '1996-97') to the current one, newest first.
// 1996-97 is the first season the NBA stats source has league-wide player stats for.
export const seasonsSince = (startYear = 1996) =>
  recentSeasons(Number(currentSeason().slice(0, 4)) - startYear + 1);

// Teams ranked by one stat, best first (fewest first for lower-is-better stats); teams without the stat are dropped.
export const rankTeams = (rows, stat) => {
  const dir = LOWER_IS_BETTER.has(stat) ? 1 : -1;
  return rows.filter((r) => r[stat] != null).sort((a, b) => dir * (a[stat] - b[stat]));
};

// Stats the custom filter offers (keys match the backend's ALL_STATS).
export const FILTER_STATS = [
  { key: 'pts', label: 'PPG' }, { key: 'reb', label: 'RPG' }, { key: 'ast', label: 'APG' },
  { key: 'stl', label: 'SPG' }, { key: 'blk', label: 'BPG' }, { key: 'tov', label: 'TOV' },
  { key: 'min', label: 'MIN' }, { key: 'gp', label: 'GP' }, { key: 'age', label: 'Age' },
  { key: 'fg3m', label: '3PM' },
  { key: 'fg_pct', label: 'FG%', percent: true }, { key: 'fg3_pct', label: '3P%', percent: true },
  { key: 'ft_pct', label: 'FT%', percent: true }, { key: 'ts_pct', label: 'TS%', percent: true },
  { key: 'efg_pct', label: 'eFG%', percent: true }, { key: 'usg_pct', label: 'USG%', percent: true },
  { key: 'net_rating', label: 'Net rating' }, { key: 'plus_minus', label: '+/-' },
];

// Categorical chart colors, in fixed order (never cycled). Validated as a set on the dark card
// surface (#0f172a): lightness band, chroma, colorblind and normal-vision separation, 3:1 contrast.
export const SERIES_COLORS = ['#e76624', '#338ced', '#d28e05', '#9887ef'];

// Status colors for rise/fall arrows; always paired with the arrow shape, never color alone.
export const TREND_COLORS = { good: '#0aac23', bad: '#dc3c3d' };

// Labels for stat keys used in charts.
export const STAT_LABELS = {
  pts: 'PPG', reb: 'RPG', ast: 'APG', stl: 'SPG', blk: 'BPG', tov: 'TOV', min: 'MPG',
  fg_pct: 'FG%', fg3_pct: '3P%', ft_pct: 'FT%', ts_pct: 'TS%', efg_pct: 'eFG%', usg_pct: 'USG%',
};
export const PERCENT_STATS = new Set([
  'fg_pct', 'fg3_pct', 'ft_pct', 'ts_pct', 'efg_pct', 'usg_pct', 'ast_pct', 'tov_pct', 'reb_pct', 'oreb_pct', 'dreb_pct', 'pie', 'w_pct',
]);

// Formats a stat value for display; season totals are whole numbers.
export const formatStat = (stat, v, perMode = 'PerGame') => {
  if (PERCENT_STATS.has(stat)) return pct(v);
  if (stat === 'gp' || stat === 'w' || stat === 'l' || (perMode === 'Totals' && !stat.endsWith('_rating'))) return fmt(v, 0);
  return fmt(v);
};

export const timeAgo = (iso) => {
  if (!iso) return null;
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 24 ? `${hrs} h ago` : `${Math.round(hrs / 24)} d ago`;
};

// Salaries: '$58,456,566' and the compact '$58.5M' / '$850K'.
export const money = (v) => (v == null ? '—' : `$${Math.round(v).toLocaleString('en-US')}`);
export const moneyShort = (v, digits = 1) => {
  if (v == null) return '—';
  const a = Math.abs(v);
  if (a >= 1e6) return `$${(v / 1e6).toFixed(digits)}M`;
  if (a >= 1e3) return `$${Math.round(v / 1e3)}K`;
  return `$${Math.round(v)}`;
};

export const signed = (v, digits = 1) => (v == null ? '—' : `${v > 0 ? '+' : ''}${Number(v).toFixed(digits)}`);

export const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};
