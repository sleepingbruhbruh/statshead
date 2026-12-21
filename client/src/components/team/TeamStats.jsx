import { Link } from 'react-router-dom';
import { TEAM_LEADER_MODES, fmt, ordinal, pct, signed } from '../../utils/format.js';

const GROUPS = [
  ['Scoring', [['PPG', 'pts'], ['FG%', 'fg_pct', pct], ['3P%', 'fg3_pct', pct], ['FT%', 'ft_pct', pct], ['TS%', 'ts_pct', pct]]],
  ['Per game', [['RPG', 'reb'], ['APG', 'ast'], ['SPG', 'stl'], ['BPG', 'blk'], ['TOV', 'tov']]],
  ['Advanced', [['Off. rating', 'off_rating'], ['Def. rating', 'def_rating'], ['Net rating', 'net_rating', signed],
    ['Pace', 'pace'], ['+/-', 'plus_minus', signed]]],
];

// Where a stat is ranked across the league: the top 10 leaders page for teams, on the first table that has it as a column.
// Leaders only has regular-season numbers, so playoff stats get no link.
function leadersLink(t, stat) {
  const mode = TEAM_LEADER_MODES.find((m) => m.columns.includes(stat));
  if (!mode || !t.season || (t.season_type && t.season_type !== 'Regular Season')) return null;
  return `/leaders?type=teams&mode=${mode.key}&stat=${stat}&season=${t.season}`;
}

export default function TeamStats({ t }) {
  return (
    <div className="space-y-5">
      {GROUPS.map(([group, items]) => (
        <div key={group}>
          <h3 className="mb-2 text-xs font-semibold  text-slate-400">{group}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {items.map(([label, key, format = fmt]) => {
              const to = leadersLink(t, key);
              const Card = to ? Link : 'div';
              return (
              <Card
                key={key}
                {...(to ? { to, title: `See the league leaders in ${label}` } : {})}
                className={`block rounded-lg border border-white/[0.08] bg-slate-900 p-3 ${to ? 'transition-colors hover:border-brand-500 hover:bg-slate-800/60' : ''}`}
              >
                <div className="text-xs text-slate-400">{label}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{format(t[key])}</div>
                {t.ranks?.[key] && (
                  <div className="mt-0.5 text-xs text-slate-500">{ordinal(t.ranks[key])} in NBA</div>
                )}
              </Card>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-xs text-slate-500">
        Per-game averages. Ranks are among all {t.teams_in_league ?? 30} teams, 1st = best
        (fewest turnovers, lowest defensive rating).
      </p>
    </div>
  );
}
