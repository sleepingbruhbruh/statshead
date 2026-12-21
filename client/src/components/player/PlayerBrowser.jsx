import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Status } from '../layout/Page.jsx';
import TeamLogo from '../team/TeamLogo.jsx';
import PlayerHeadshot from './PlayerHeadshot.jsx';
import usePlayerFilters from './usePlayerFilters.jsx';
import useAsync from '../../hooks/useAsync.js';
import { api } from '../../services/api.js';

const PER_PAGE = 20;
const pageBtn = 'rounded-lg border border-white/10 px-3 py-1.5 hover:border-brand-500 disabled:opacity-40 disabled:hover:border-white/10';

// "2008-09" to "2014-15" -> "2008–2015"; a single season -> "2008–2009".
const seasonYears = (from, to) => `${from.slice(0, 4)}–${Number(to.slice(0, 4)) + 1}`;

// teamAbbr is the team filter, if any. For an all-time player who played for it, the row is shown as that team
// (its logo) with the years they spent there, instead of the team they are on now.
function RowContent({ p, scope, teamAbbr }) {
  const stints = p.stints?.length ? p.stints : null;
  const logoAbbr = stints ? teamAbbr : p.is_active ? p.team : null;
  return (
    <>
      <span className="flex size-9 shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800">
        <PlayerHeadshot id={p.id} name={p.name} className="h-full w-full object-cover object-top" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{p.name}</span>
        {stints && (
          <span className="block truncate text-xs tabular-nums text-slate-400">
            {stints.map((x) => seasonYears(x.from, x.to)).join(', ')}
          </span>
        )}
      </span>
      {!p.is_active && !stints && <span className="text-xs text-slate-500">No team</span>}
      <span className="text-xs text-slate-500">
        {p.positions?.join('-')}
        {scope === 'all' && p.from_year && ` · ${p.from_year}–${p.to_year}`}
      </span>
      <span className="flex size-6 shrink-0 items-center justify-center">
        {logoAbbr && <TeamLogo abbr={logoAbbr} size="size-6" />}
      </span>
    </>
  );
}

// Filterable, paged list of players.
// Without onToggle each row links to the player's page. With onToggle each row selects the player:
// selectedIds marks the rows already picked, and canAdd = false stops new picks (selection full).
// withStatFilter adds a "Stats" button that opens per-game stat thresholds. Matching players are then shown
// as the same face / name / team rows (the team dropdown still narrows them).
export default function PlayerBrowser({ onToggle, selectedIds, canAdd = true, withStatFilter = false, readUrl = false }) {
  const [page, setPage] = useState(1);
  // Changing any filter starts again from page 1.
  const f = usePlayerFilters({ withStatFilter, readUrl, onChange: () => setPage(1) });
  const { scope, team, statActive } = f;

  const list = useAsync(() => api.listPlayers({ scope, position: f.position, team, awards: f.awardsParam, sort: f.sort, page, limit: PER_PAGE }), [scope, f.position, team, f.awardsParam, f.sort, page]);
  const data = list.data;
  // The stat query was run with the same tags, so its matches already fit them. They look like list rows.
  const statData = f.statData;
  const statPlayers = f.statRows
    ?.map((r) => ({ id: r.id, name: r.name, team: r.team, is_active: true, positions: r.positions, stints: r.stints })) ?? null;

  const row = (p) => {
    if (!onToggle) {
      return (
        <Link to={`/players/${p.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-800">
          <RowContent p={p} scope={scope} teamAbbr={team} />
        </Link>
      );
    }
    const picked = selectedIds?.has(p.id);
    const disabled = !picked && !canAdd;
    return (
      <button
        type="button"
        onClick={() => onToggle(p)}
        disabled={disabled}
        aria-pressed={picked}
        title={disabled ? 'Selection is full' : picked ? 'Remove from comparison' : 'Add to comparison'}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
          picked ? 'bg-brand-500/10 ring-1 ring-brand-500/60' : 'hover:bg-slate-800'
        } disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
      >
        <RowContent p={p} scope={scope} teamAbbr={team} />
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-base font-bold leading-none ${
            picked ? 'bg-brand-500 text-slate-950' : 'border border-white/15 text-slate-300'
          }`}
        >
          {picked ? '✓' : '+'}
        </span>
      </button>
    );
  };

  return (
    <Card
      title={statActive ? `${statPlayers.length} ${statPlayers.length === 1 ? 'player matches' : 'players match'} your stats` : data ? `${data.total.toLocaleString()} players` : 'Players'}
    >
      {f.bar}
      {f.panel}
      {statActive && (
        <>
          {statPlayers.length === 0 && <p className="text-sm text-slate-400">No players match these stats and filters.</p>}
          <ul className="grid gap-1 sm:grid-cols-2">
            {statPlayers.map((p) => <li key={p.id}>{row(p)}</li>)}
          </ul>
          {statData.total > statData.rows.length && (
            <p className="mt-3 text-xs text-slate-500">Showing the top {statData.rows.length} of {statData.total} matches. Sorting reorders these.</p>
          )}
        </>
      )}
      {!statActive && <Status loading={list.loading && !data} error={list.error} />}
      {data && !statActive && (
        <>
          {data.players.length === 0 && <p className="text-sm text-slate-400">No players match these filters.</p>}
          <ul className={`grid gap-1 sm:grid-cols-2 ${list.loading ? 'opacity-50' : ''}`}>
            {data.players.map((p) => <li key={p.id}>{row(p)}</li>)}
          </ul>
          {data.pages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <button onClick={() => setPage(data.page - 1)} disabled={data.page <= 1 || list.loading} className={pageBtn}>
                ← Prev
              </button>
              <span className="text-slate-400">Page {data.page} of {data.pages}</span>
              <button onClick={() => setPage(data.page + 1)} disabled={data.page >= data.pages || list.loading} className={pageBtn}>
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
