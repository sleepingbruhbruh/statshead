import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Page, { Status } from '../components/layout/Page.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import usePlayerFilters from '../components/player/usePlayerFilters.jsx';
import useAsync from '../hooks/useAsync.js';
import { ModeTabs, SeasonSelect, TypeTabs, useLeaderParams } from '../components/leaders/LeaderControls.jsx';
import FullTeamStatsPage from './FullTeamStatsPage.jsx';
import { LEADER_COLUMN_LABELS, LOWER_IS_BETTER, formatStat, timeAgo } from '../utils/format.js';

const MAX_ROWS = 500; // the API's limit; every qualified player fits
const CACHE_MS = 5 * 60 * 1000;

// Each stat has its own qualified pool (percentages need a volume floor; season totals of counting stats
// have no games minimum), so every column is its own request. They're cached here and the whole mode is
// prefetched, so switching columns within a season shows the table instantly instead of reloading it.
const cache = new Map(); // "season|perMode|stat" -> { promise, data, at }
function loadLeaders(stat, season, perMode) {
  const key = `${season}|${perMode}|${stat}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  const entry = { at: Date.now(), data: null };
  entry.promise = api.getLeaders({ stat, season, perMode, limit: MAX_ROWS }).then((data) => (entry.data = data));
  entry.promise.catch(() => cache.delete(key)); // let a failed request be retried
  cache.set(key, entry);
  return entry;
}

// /leaders/full lists every player, or with ?type=teams every team (its own page, with team filters).
export default function FullLeadersPage() {
  const params = useLeaderParams((m) => m.columns);
  return params.type === 'teams' ? <FullTeamStatsPage params={params} /> : <FullPlayerLeaders />;
}

// Every qualified player for one stat, with the mode's other columns. Clicking a column header re-ranks by it.
function FullPlayerLeaders() {
  const { type, mode, stat, season, update, query } = useLeaderParams((m) => m.columns);
  const [filter, setFilter] = useState('');
  // The same filters as the player list, minus Current / All time: every player of the season is always listed.
  const f = usePlayerFilters({ withStatFilter: true, defaultScope: 'all', showScope: false, showSort: false, season, statLimit: 500 });
  const { statActive } = f;
  // Tags narrow the table as soon as they change: the server lists the season's players that fit them.
  const tagged = useAsync(
    () => (f.tagsActive
      ? api.queryPlayers({ conditions: [{ stat: 'gp', op: 'gte', value: 0 }], minGames: 0, season, limit: 500, ...f.tagFilters })
      : Promise.resolve(null)),
    [season, f.tagsActive, f.scope, f.position, f.team, f.awardsParam],
  );
  // Stat results were already searched within the tags, so once there are any they decide who stays; otherwise the tags do.
  const keep = statActive ? f.statData.rows : f.tagsActive ? tagged.data?.rows : null;
  const keepIds = keep ? new Set(keep.map((r) => r.id)) : null;
  const filtering = f.tagsActive && !statActive && tagged.loading;
  // A new column sorts high to low; clicking the same column toggles between desc and asc.
  // dir is null until the first click, meaning the API's order (ascending for lower-is-better stats).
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
  const key = `${season}|${mode.perMode}|${stat}`;
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const hit = cache.get(key);
  const cached = hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;
  useEffect(() => {
    if (cached) return undefined;
    let alive = true;
    loadLeaders(stat, season, mode.perMode).promise
      .then((data) => alive && setResult({ key, data, error: null }))
      .catch((error) => alive && setResult({ key, data: null, error }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const own = result.key === key ? result : {};
  const leaders = { data: cached || own.data || null, error: own.error || null };
  leaders.loading = !leaders.data && !leaders.error;

  // Once this column is in, fetch the mode's other columns in the background.
  useEffect(() => {
    if (leaders.data) mode.columns.forEach((c) => loadLeaders(c, season, mode.perMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!leaders.data, season, mode.key]);
  const rows = leaders.data?.rows || [];
  const q = filter.trim().toLowerCase();
  // Rank is the position in the full list, so it stays put while filtering.
  const ranked = rows.map((r, i) => ({ ...r, rank: i + 1 }));
  if (shownDir !== natural(stat)) ranked.reverse();
  const shown = ranked.filter((r) => (!keepIds || keepIds.has(r.id))
    && (!q || r.name.toLowerCase().includes(q) || (r.team || '').toLowerCase().includes(q)));

  return (
    <Page
      title="Full leaders list"
      subtitle={`Every qualified player, ranked by ${LEADER_COLUMN_LABELS[stat]}. Click a column to sort by it, again to flip the order. Use the filters to keep only players by position, team, accolades or per-game thresholds.`}
    >
      <Link to={`/leaders?${query}`} className="text-sm text-slate-400 hover:text-brand-400">← Back to leaders</Link>

      <div className="flex flex-wrap items-center gap-3">
        <TypeTabs type={type} onChange={(t) => update({ type: t })} />
        <ModeTabs mode={mode} onChange={(m) => update({ mode: m })} />
        <input
          type="search"
          name="filter"
          autoComplete="off"
          spellCheck={false}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by player or team…"
          aria-label="Filter by player or team"
          className="w-56 rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm placeholder:text-slate-500"
        />
        <span className="ml-auto"><SeasonSelect season={season} onChange={(s) => update({ season: s })} /></span>
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900 p-4 pb-1">
        {f.bar}
        {f.panel}
      </div>
      {tagged.error && f.tagsActive && <p role="alert" className="text-sm text-red-400"><span aria-hidden="true">⚠ </span>{tagged.error.message}</p>}

      <Status {...leaders} />
      {leaders.data && !leaders.loading && (
        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3 text-xs text-slate-400">
            <span className="font-semibold ">
              {mode.label} · {leaders.data.season} · {keepIds
                ? `${shown.length} of ${leaders.data.total ?? rows.length} players match your filters`
                : `${leaders.data.total ?? rows.length} players`}
            </span>
            <span className="text-slate-500">
              {leaders.data.minGames > 0 && `Min. ${leaders.data.minGames} games. `}
              {leaders.data.lastUpdated && `Updated ${timeAgo(leaders.data.lastUpdated)}`}
            </span>
          </div>
          <div className={`overflow-x-auto ${filtering ? 'opacity-50' : ''}`}>
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="px-3 py-2 text-left font-medium">#</th>
                  <th className="sticky left-0 bg-slate-900 px-3 py-2 text-left font-medium">Player</th>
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
                      <Link to={`/players/${r.id}`} className="font-medium text-slate-100 hover:text-brand-400">{r.name}</Link>
                      <TeamLogo abbr={r.team} size="size-4" className="ml-1.5 align-[-2px]" />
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
                {rows.length ? 'No players match the filters.' : 'No qualified players.'}
              </p>
            )}
          </div>
        </section>
      )}
    </Page>
  );
}
