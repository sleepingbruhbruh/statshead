import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import Page, { Status } from '../components/layout/Page.jsx';
import LeaderList from '../components/leaders/LeaderList.jsx';
import { ModeTabs, SeasonSelect, useLeaderParams } from '../components/leaders/LeaderControls.jsx';
import { timeAgo } from '../utils/format.js';

export default function LeadersPage() {
  const { mode, stat, season, update, query } = useLeaderParams();
  const leaders = useAsync(
    () => api.getLeaders({ stat, season, perMode: mode.perMode, limit: 10 }),
    [stat, season, mode.perMode],
  );
  const category = mode.categories.find((c) => c.key === stat);
  const rows = leaders.data?.rows || [];

  return (
    <Page title="League leaders" subtitle="Top 10 players by statistical category. Open the full list to filter by position, team, accolades or your own per-game thresholds.">
      <div className="flex flex-wrap items-center gap-3">
        <ModeTabs mode={mode} onChange={(m) => update({ mode: m })} />
        <span className="ml-auto"><SeasonSelect season={season} onChange={(s) => update({ season: s })} /></span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {mode.categories.map((c) => (
          <button
            key={c.key}
            title={c.label}
            onClick={() => update({ stat: c.key })}
            className={`rounded-full px-4 py-1.5 text-sm ${
              stat === c.key ? 'bg-brand-500 text-slate-950' : 'border border-white/10 text-slate-300 hover:border-brand-500'
            }`}
          >
            {c.short}
          </button>
        ))}
      </div>

      <Status {...leaders} />
      {leaders.data && !leaders.loading && rows.length === 0 && (
        <p className="text-sm text-slate-400">No qualified players for {category.label} in {leaders.data.season}.</p>
      )}
      {rows.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3 text-xs font-semibold  text-slate-400">
            <span>{category.label} · {mode.label} · {leaders.data.season}</span>
            <span className="flex items-center gap-4">
              {leaders.data.lastUpdated && (
                <span className="font-normal normal-case tracking-normal text-slate-500">Updated {timeAgo(leaders.data.lastUpdated)}</span>
              )}
              <span>{category.short}</span>
            </span>
          </div>
          <LeaderList rows={rows} stat={stat} perMode={mode.perMode} />
          <Link
            to={`/leaders/full?${query}`}
            className="block border-t border-white/[0.08] px-5 py-3 text-center text-sm font-medium text-brand-400 hover:bg-slate-800/50 hover:text-brand-300"
          >
            View full leaders list{leaders.data.total ? ` (${leaders.data.total} players)` : ''} →
          </Link>
        </section>
      )}
    </Page>
  );
}
