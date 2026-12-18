import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Status } from '../layout/Page.jsx';
import TeamLogo from '../team/TeamLogo.jsx';
import PlayerHeadshot from './PlayerHeadshot.jsx';
import useAsync from '../../hooks/useAsync.js';
import { api } from '../../services/api.js';

const PER_PAGE = 20;
const POSITIONS = [
  { value: '', label: 'All positions' },
  { value: 'G', label: 'Guards (G)' },
  { value: 'F', label: 'Forwards (F)' },
  { value: 'C', label: 'Centers (C)' },
];
// Values are NBA.com award names (see nba-service/app/players.py).
const AWARDS = [
  { value: '', label: 'Any accolades' },
  { value: 'Hall of Fame Inductee', label: 'Hall of Fame' },
  { value: 'NBA Champion', label: 'NBA Champion' },
  { value: 'NBA Most Valuable Player', label: 'MVP' },
  { value: 'NBA Finals Most Valuable Player', label: 'Finals MVP' },
  { value: 'NBA Defensive Player of the Year', label: 'Defensive Player of the Year' },
  { value: 'NBA Rookie of the Year', label: 'Rookie of the Year' },
  { value: 'NBA Sixth Man of the Year', label: 'Sixth Man of the Year' },
  { value: 'NBA Most Improved Player', label: 'Most Improved Player' },
  { value: 'NBA Clutch Player of the Year', label: 'Clutch Player of the Year' },
  { value: 'All-NBA', label: 'All-NBA' },
  { value: 'All-Defensive Team', label: 'All-Defensive' },
  { value: 'NBA All-Star', label: 'All-Star' },
  { value: 'NBA All-Star Most Valuable Player', label: 'All-Star Game MVP' },
  { value: 'Conference Finals Most Valuable Player', label: 'Conference Finals MVP' },
  { value: 'NBA Cup Most Valuable Player', label: 'NBA Cup MVP' },
  { value: 'All-Rookie Team', label: 'All-Rookie' },
  { value: 'Olympic Gold Medal', label: 'Olympic gold' },
];
const field = 'rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm';
const pageBtn = 'rounded-lg border border-slate-700 px-3 py-1.5 hover:border-brand-500 disabled:opacity-40 disabled:hover:border-slate-700';

function RowContent({ p, scope }) {
  return (
    <>
      <span className="flex size-9 shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800">
        <PlayerHeadshot id={p.id} name={p.name} className="h-full w-full object-cover object-top" />
      </span>
      <span className="flex-1 truncate">{p.name}</span>
      {!p.is_active && <span className="text-xs text-slate-500">No team</span>}
      <span className="text-xs text-slate-500">
        {p.positions?.join('-')}
        {scope === 'all' && p.from_year && ` · ${p.from_year}–${p.to_year}`}
      </span>
      <span className="flex size-6 shrink-0 items-center justify-center">
        {p.is_active && <TeamLogo abbr={p.team} size="size-6" />}
      </span>
    </>
  );
}

// Filterable, paged list of players.
// Without onToggle each row links to the player's page. With onToggle each row selects the player:
// selectedIds marks the rows already picked, and canAdd = false stops new picks (selection full).
export default function PlayerBrowser({ onToggle, selectedIds, canAdd = true }) {
  const [scope, setScope] = useState('current');
  const [position, setPosition] = useState('');
  const [team, setTeam] = useState('');
  const [award, setAward] = useState('');
  const [page, setPage] = useState(1);

  const list = useAsync(() => api.listPlayers({ scope, position, team, award, page, limit: PER_PAGE }), [scope, position, team, award, page]);
  const teams = useAsync(() => api.getTeams(), []);
  const teamOptions = [...(teams.data || [])].sort((a, b) => a.name.localeCompare(b.name));
  const data = list.data;

  // Changing a filter starts again from page 1.
  const filter = (set) => (e) => { set(e.target.value); setPage(1); };

  const row = (p) => {
    if (!onToggle) {
      return (
        <Link to={`/players/${p.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-800">
          <RowContent p={p} scope={scope} />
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
        <RowContent p={p} scope={scope} />
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-base font-bold leading-none ${
            picked ? 'bg-brand-500 text-white' : 'border border-slate-600 text-slate-300'
          }`}
        >
          {picked ? '✓' : '+'}
        </span>
      </button>
    );
  };

  return (
    <Card
      title={data ? `${data.total.toLocaleString()} players` : 'Players'}
      right={(
        <div className="flex flex-wrap justify-end gap-2">
          <select value={scope} onChange={filter(setScope)} className={field} aria-label="Players to show">
            <option value="current">Current</option>
            <option value="all">All time</option>
          </select>
          <select value={position} onChange={filter(setPosition)} className={field} aria-label="Position">
            {POSITIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={team} onChange={filter(setTeam)} className={field} aria-label="Team">
            <option value="">All teams</option>
            {teamOptions.map((t) => <option key={t.id} value={t.abbreviation}>{t.name}</option>)}
          </select>
          <select value={award} onChange={filter(setAward)} className={field} aria-label="Accolade">
            {AWARDS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      )}
    >
      <Status loading={list.loading && !data} error={list.error} />
      {data && (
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
