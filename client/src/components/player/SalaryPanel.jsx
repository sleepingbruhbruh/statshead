// The player's salary for the season picked in the Season profile, plus the other seasons on file.
import { Link } from 'react-router-dom';
import TeamLogo from '../team/TeamLogo.jsx';
import { money, moneyShort } from '../../utils/format.js';

const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

export default function SalaryPanel({ data, season }) {
  const rows = data.salaries.filter((r) => r.season === season);
  const covered = data.seasonsCovered || [];
  // A player paid by two teams in a season (waived, then signed elsewhere) has a row for each.
  const totals = new Map();
  for (const r of data.salaries) totals.set(r.season, (totals.get(r.season) ?? 0) + r.salary);
  const others = [...totals].filter(([s]) => s !== season);
  const rank = rows[0]?.league_rank;
  const caps = data.caps || {};
  const capShare = (s, total) => (caps[s] ? `${((total / caps[s]) * 100).toFixed(1)}% of cap` : null);

  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-slate-800 bg-slate-900 px-5 py-4">
      <div>
        <div className="text-xs font-bold uppercase tracking-wide text-slate-300">{season} salary</div>
        {rows.length ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-3xl font-bold">{money(totals.get(season))}</span>
            {capShare(season, totals.get(season)) && (
              <span
                className="text-sm font-semibold tabular-nums text-slate-400"
                title={`${season} salary cap: ${money(caps[season])}`}
              >
                {capShare(season, totals.get(season))}
              </span>
            )}
            {rows.map((r) => (
              <Link key={r.team} to={`/teams/${r.team_id}?season=${season}`} className="flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-brand-400">
                <TeamLogo abbr={r.team} size="size-6" />{r.team}
                {rows.length > 1 && <span className="font-normal tabular-nums text-slate-400">{moneyShort(r.salary)}</span>}
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-slate-400">
            {covered.includes(season)
              ? `No salary listed for ${season}.`
              : covered.length ? `Salary data covers ${covered.at(-1)} to ${covered[0]}.` : 'No salary data available.'}
          </p>
        )}
        {rank != null && (
          <p className="mt-0.5 text-xs text-slate-500">{ordinal(rank)} highest in the NBA, of {rows[0].players_ranked} players</p>
        )}
      </div>
      {others.length > 0 && (
        <dl className="flex flex-wrap gap-x-5 gap-y-2 text-xs sm:ml-auto">
          {others.map(([s, total]) => (
            <div key={s}>
              <dt className="text-slate-500">{s}</dt>
              <dd className="font-semibold tabular-nums text-slate-200">
                {moneyShort(total)}
                {caps[s] && <span className="ml-1 font-normal text-slate-500">{((total / caps[s]) * 100).toFixed(0)}%</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
