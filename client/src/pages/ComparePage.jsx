import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import Page, { Card, Status } from '../components/layout/Page.jsx';
import PlayerSearch from '../components/stats/PlayerSearch.jsx';
import PlayerBrowser from '../components/player/PlayerBrowser.jsx';
import PlayerHeadshot from '../components/player/PlayerHeadshot.jsx';
import CareerTrends from '../components/player/CareerTrends.jsx';
import CompareRadar from '../components/compare/CompareRadar.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import { Section } from '../components/layout/Controls.jsx';
import { SERIES_COLORS } from '../utils/format.js';

const MAX = 4;
const MIN = 2;

function Avatar({ p, className = 'size-8' }) {
  return (
    <span className={`flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800 ${className}`}>
      <PlayerHeadshot id={p.id} name={p.name} className="h-full w-full object-cover object-top" />
    </span>
  );
}

function Comparison({ players }) {
  const ids = players.map((p) => p.id);
  const key = ids.join(',');
  const careers = useAsync(() => Promise.all(ids.map((id) => api.getPlayerCareer(id))), [key]);
  const seasons = careers.data?.map((c) => c.seasons || []);


  return (
    <div className="space-y-10">
      <div className={`grid gap-3 sm:grid-cols-2 ${players.length > 2 ? 'lg:grid-cols-4' : ''}`}>
        {players.map((p) => (
          <Link
            key={p.id}
            to={`/players/${p.id}`}
            className="flex items-center gap-3 rounded-xl border border-slate-800 border-l-4 bg-slate-900 p-3 hover:border-slate-600"
            style={{ borderLeftColor: p.color }}
          >
            <Avatar p={p} className="size-12" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                {p.is_active === false ? 'No team' : <><TeamLogo abbr={p.team} size="size-4" />{p.team}</>}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <Section title="Career trends">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <Status {...careers} />
          {seasons && <CareerTrends players={players} careers={seasons} />}
        </div>
      </Section>

      <Section title="Season profile">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <Status {...careers} />
          {seasons && <CompareRadar players={players} careers={seasons} />}
        </div>
      </Section>

    </div>
  );
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState([]);
  const [compared, setCompared] = useState(null);

  // /compare?add=ID (from a player page) starts with that player selected.
  const addId = params.get('add');
  useEffect(() => {
    if (!addId) return;
    api.getPlayer(addId)
      .then((p) => setSelected((s) => (s.some((x) => x.id === p.id) ? s : [...s, p].slice(0, MAX))))
      .catch(() => {});
    setParams({}, { replace: true });
  }, [addId, setParams]);

  const selectedIds = new Set(selected.map((p) => p.id));
  const add = (p) => setSelected((s) => (s.some((x) => x.id === p.id) || s.length >= MAX ? s : [...s, p]));
  const remove = (id) => setSelected((s) => s.filter((x) => x.id !== id));
  const toggle = (p) => (selectedIds.has(p.id) ? remove(p.id) : add(p));

  const comparing = compared !== null;
  const unchanged = comparing && compared.map((p) => p.id).join(',') === selected.map((p) => p.id).join(',');
  const confirm = () => setCompared(selected.map((p, i) => ({ ...p, color: SERIES_COLORS[i] })));

  return (
    <Page title="Compare players" subtitle={`Select ${MIN}–${MAX} players with +, then confirm to compare their careers.`}>
      <div className="sticky top-0 z-20 -mx-1 rounded-xl border border-slate-800 bg-slate-900/95 p-4 shadow-lg backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-slate-300">Selected {selected.length}/{MAX}</span>
          <div className="flex flex-1 flex-wrap gap-2">
            {selected.length === 0 && <span className="text-sm text-slate-500">No players yet — press + on a player below.</span>}
            {selected.map((p, i) => (
              <span key={p.id} className="flex items-center gap-2 rounded-full border border-slate-700 py-1 pl-1 pr-2 text-sm">
                <Avatar p={p} className="size-6" />
                <span className="size-2.5 rounded-full" style={{ background: SERIES_COLORS[i] }} />
                {p.name}
                <button onClick={() => remove(p.id)} className="text-slate-500 hover:text-red-400" aria-label={`Remove ${p.name}`}>×</button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={confirm}
              disabled={selected.length < MIN || unchanged}
              title={selected.length < MIN ? `Select at least ${MIN} players` : undefined}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {unchanged ? 'Compared ✓' : comparing ? 'Update comparison' : 'Compare'}
            </button>
          </div>
        </div>
        {selected.length < MIN && (
          <p className="mt-2 text-xs text-slate-500">Select at least {MIN} players to compare.</p>
        )}
      </div>

      {comparing && <Comparison key={compared.map((p) => p.id).join(',')} players={compared} />}

      <div className="space-y-6">
        {comparing && <h2 className="pt-4 text-xl font-extrabold uppercase tracking-wide">Change players</h2>}
        <Card>
          <PlayerSearch onSelect={add} clearOnSelect placeholder={selected.length >= MAX ? 'Selection is full' : 'Add a player by name…'} />
        </Card>
        <PlayerBrowser onToggle={toggle} selectedIds={selectedIds} canAdd={selected.length < MAX} />
      </div>
    </Page>
  );
}
