import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import Page, { Status } from '../components/layout/Page.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import PlayerHeadshot from '../components/player/PlayerHeadshot.jsx';
import { ModeTabs, SeasonSelect, useLeaderParams } from '../components/leaders/LeaderControls.jsx';
import { formatStat, timeAgo } from '../utils/format.js';

function Headshot({ id, name }) {
  return (
    <div className="flex size-10 shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800">
      <PlayerHeadshot id={id} name={name} className="h-full w-full object-cover object-top" />
    </div>
  );
}

export default function LeadersPage() {
  const { mode, stat, season, update, query } = useLeaderParams();
  const leaders = useAsync(
    () => api.getLeaders({ stat, season, perMode: mode.perMode, limit: 10 }),
    [stat, season, mode.perMode],
  );
  const category = mode.categories.find((c) => c.key === stat);
  const rows = leaders.data?.rows || [];

  return (
    <Page title="League leaders" subtitle="Top 10 players by statistical category.">
      <div className="flex flex-wrap items-center gap-3">
        <ModeTabs mode={mode} onChange={(m) => update({ mode: m })} />
        <span className="ml-auto"><SeasonSelect season={season} onChange={(s) => update({ season: s })} /></span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {mode.categories.map((c) => (
          <button
            key={c.key}
            onClick={() => update({ stat: c.key })}
            className={`rounded-full px-4 py-1.5 text-sm ${
              stat === c.key ? 'bg-brand-500 text-white' : 'border border-slate-700 text-slate-300 hover:border-brand-500'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <Status {...leaders} />
      {leaders.data && !leaders.loading && rows.length === 0 && (
        <p className="text-sm text-slate-400">No qualified players for {category.label} in {leaders.data.season}.</p>
      )}
      {rows.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>{category.label} · {mode.label} · {leaders.data.season}</span>
            <span className="flex items-center gap-4">
              {leaders.data.lastUpdated && (
                <span className="font-normal normal-case tracking-normal text-slate-500">Updated {timeAgo(leaders.data.lastUpdated)}</span>
              )}
              <span>{category.short}</span>
            </span>
          </div>
          <ol className="divide-y divide-slate-800">
            {rows.map((r, i) => (
              <li key={r.id}>
                <Link to={`/players/${r.id}`} className="group flex items-center gap-4 px-5 py-3 hover:bg-slate-800/50">
                  <span className="w-5 text-sm text-slate-500">{i + 1}</span>
                  <Headshot id={r.id} name={r.name} />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium text-slate-100 group-hover:text-brand-400">{r.name}</span>
                    <TeamLogo abbr={r.team} size="size-4" className="ml-1.5 align-[-2px]" />
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-slate-100">{formatStat(stat, r[stat], mode.perMode)}</span>
                </Link>
              </li>
            ))}
          </ol>
          <Link
            to={`/leaders/full?${query}`}
            className="block border-t border-slate-800 px-5 py-3 text-center text-sm font-medium text-brand-400 hover:bg-slate-800/50 hover:text-brand-300"
          >
            View full leaders list{leaders.data.total ? ` (${leaders.data.total} players)` : ''} →
          </Link>
        </section>
      )}
    </Page>
  );
}
