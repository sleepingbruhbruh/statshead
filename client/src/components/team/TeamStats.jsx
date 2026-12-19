import { fmt, ordinal, pct, signed } from '../../utils/format.js';

const GROUPS = [
  ['Scoring', [['PPG', 'pts'], ['FG%', 'fg_pct', pct], ['3P%', 'fg3_pct', pct], ['FT%', 'ft_pct', pct], ['TS%', 'ts_pct', pct]]],
  ['Per game', [['RPG', 'reb'], ['APG', 'ast'], ['SPG', 'stl'], ['BPG', 'blk'], ['TOV', 'tov']]],
  ['Advanced', [['Off. rating', 'off_rating'], ['Def. rating', 'def_rating'], ['Net rating', 'net_rating', signed],
    ['Pace', 'pace'], ['+/-', 'plus_minus', signed]]],
];

export default function TeamStats({ t }) {
  return (
    <div className="space-y-5">
      {GROUPS.map(([group, items]) => (
        <div key={group}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{group}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {items.map(([label, key, format = fmt]) => (
              <div key={key} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                <div className="text-xs text-slate-400">{label}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{format(t[key])}</div>
                {t.ranks?.[key] && (
                  <div className="mt-0.5 text-xs text-slate-500">{ordinal(t.ranks[key])} in NBA</div>
                )}
              </div>
            ))}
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
