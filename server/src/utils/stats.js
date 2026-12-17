// Stat keys returned by the NBA service (see nba-service/app/utils.py).
const BASIC_STATS = [
  'gp', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'pf', 'oreb', 'dreb',
  'fgm', 'fga', 'fg_pct', 'fg3m', 'fg3a', 'fg3_pct', 'ftm', 'fta', 'ft_pct', 'plus_minus',
];
const ADVANCED_STATS = [
  'ts_pct', 'efg_pct', 'usg_pct', 'ast_pct', 'tov_pct', 'oreb_pct', 'dreb_pct', 'reb_pct',
  'off_rating', 'def_rating', 'net_rating', 'pace', 'pie',
];
const ALL_STATS = [...BASIC_STATS, ...ADVANCED_STATS, 'age'];

// Stats where a lower value is better (leaders sort ascending).
const LOWER_IS_BETTER = new Set(['tov', 'pf', 'def_rating', 'tov_pct']);

// Percentage leaders need a volume floor, like NBA.com's qualified leaders.
const VOLUME_FLOOR = { fg_pct: ['fga', 5], fg3_pct: ['fg3a', 2], ft_pct: ['fta', 2], ts_pct: ['fga', 5], efg_pct: ['fga', 5] };

module.exports = { BASIC_STATS, ADVANCED_STATS, ALL_STATS, LOWER_IS_BETTER, VOLUME_FLOOR };
