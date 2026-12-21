import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Page, { Status } from '../components/layout/Page.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import useTeamFilters from '../components/team/useTeamFilters.jsx';
import useAsync from '../hooks/useAsync.js';
import { ModeTabs, SeasonSelect, TypeTabs } from '../components/leaders/LeaderControls.jsx';
import { LEADER_COLUMN_LABELS, LOWER_IS_BETTER, TEAM_LEADER_MODES, formatStat, rankTeams, timeAgo } from '../utils/format.js';

// Every team's stats for one season, ranked by one column. Click a column header to re-rank by it.
// `params` is the page's useLeaderParams() (the URL state shared with the leaders page).
export default function FullTeamStatsPage({ params }) {
  const { type, mode, stat, season, update, query } = params;
  const [filter, setFilter] = useState('');
  const league = useAsync(() => api.getLeagueTeams({ season, perMode: mode.perMode }), [season, mode.perMode]);
  // Conference, division and seed come from the standings; without them those filters are simply not offered.
  const standings = useAsync(() => api.getStandings(season).catch(() => null), [season]);
  const f = useTeamFilters(standings.data?.teams);

  // A new column sorts high to low; clicking the same column toggles between desc and asc.
  // dir is null until the first click, meaning the best-first order (ascending for lower-is-better stats).
  const [dir, setDir] = useState(null);
  const natural = (c) => (LOWER_IS_BETTER.has(c) ? 'asc' : 'desc');
  const shownDir = dir || natural(stat);
  const onHeader = (c) => {
    if (c !== stat) {
      update({ stat: c });
      setDir('desc');
    } else {
      setDir(shownDir === 'desc' ? 'asc' : 'desc');
    }
  };

  const rows = league.data && !league.loading ? league.data.rows : [];
  const ordered = rankTeams(rows, stat);
  if (shownDir !== natural(stat)) ordered.reverse();
  const q = filter.trim().toLowerCase();
  const matching = ordered.filter((r) => f.test(r) && (!q || r.name.toLowerCase().includes(q) || (r.team || '').toLowerCase().includes(q)));
  // # counts the rows on screen, so it renumbers with every filter and sort.
  const shown = matching.map((r, i) => ({ ...r, rank: i + 1 }));

  return (
    <Page
      title="Full team stats"
      subtitle={`Every team, ranked by ${LEADER_COLUMN_LABELS[stat]}. Click a column to sort by it, again to flip the order. Use the filters to keep only teams by conference, division, playoff picture, record or per-stat thresholds.`}
    >
      <Link to={`/leaders?${query}`} className="text-sm text-slate-400 hover:text-brand-400">← Back to leaders</Link>

      <div className="flex flex-wrap items-center gap-3">
        <TypeTabs type={type} onChange={(t) => update({ type: t })} />
        <ModeTabs mode={mode} modes={TEAM_LEADER_MODES} onChange={(m) => update({ mode: m })} />
        <input
          type="search"
          name="filter"
          autoComplete="off"
          spellCheck={false}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by team…"
          aria-label="Filter by team"
          className="w-56 rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm placeholder:text-slate-500"
        />
        <span className="ml-auto"><SeasonSelect season={season} onChange={(s) => update({ season: s })} /></span>
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900 p-4 pb-1">
        {f.bar}
        {f.panel}
      </div>

      <Status {...league} />
      {league.data && !league.loading && (
        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3 text-xs text-slate-400">
            <span className="font-semibold">
              {mode.label} · {league.data.season} · {f.active || q ? `${shown.length} of ${rows.length} teams match your filters` : `${rows.length} teams`}
            </span>
            {league.data.lastUpdated && <span className="text-slate-500">Updated {timeAgo(league.data.lastUpdated)}</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="px-3 py-2 text-left font-medium">#</th>
                  <th className="sticky left-0 bg-slate-900 px-3 py-2 text-left font-medium">Team</th>
                  {mode.columns.map((c) => (
                    <th key={c} className="px-3 py-2 text-right font-medium" aria-sort={c === stat ? (shownDir === 'asc' ? 'ascending' : 'descending') : undefined}>
                      <button
                        onClick={() => onHeader(c)}
                        title={`Rank by ${LEADER_COLUMN_LABELS[c]}`}
                        className={`whitespace-nowrap ${c === stat ? 'font-semibold text-brand-400' : 'hover:text-slate-200'}`}
                      >
                        {LEADER_COLUMN_LABELS[c]}{c === stat && (shownDir === 'asc' ? '\u00A0▲' : '\u00A0▼')}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {shown.map((r) => (
                  <tr key={r.id} className="group hover:bg-slate-800/50">
                    <td className="px-3 py-2 text-slate-500">{r.rank}</td>
                    <td className="sticky left-0 whitespace-nowrap bg-slate-900 px-3 py-2 group-hover:bg-[#162033]">
                      <Link to={`/teams/${r.id}`} className="inline-flex items-center gap-2 font-medium text-slate-100 hover:text-brand-400">
                        <TeamLogo abbr={r.team} size="size-5" />
                        {r.name}
                      </Link>
                    </td>
                    {mode.columns.map((c) => (
                      <td key={c} className={`px-3 py-2 text-right ${c === stat ? 'font-semibold text-slate-100' : 'text-slate-300'}`}>
                        {formatStat(c, r[c], mode.perMode)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && (
              <p className="px-5 py-6 text-center text-sm text-slate-400">
                {rows.length ? 'No teams match the filters.' : 'No team stats for this season.'}
              </p>
            )}
          </div>
        </section>
      )}
    </Page>
  );
}
