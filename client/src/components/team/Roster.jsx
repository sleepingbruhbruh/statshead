import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PlayerHeadshot from '../player/PlayerHeadshot.jsx';
import { fmt, pct, signed } from '../../utils/format.js';

const ROSTER_COLS = [
  { key: 'gp', label: 'GP', digits: 0 },
  { key: 'min', label: 'MIN' },
  { key: 'pts', label: 'PTS' },
  { key: 'reb', label: 'REB' },
  { key: 'ast', label: 'AST' },
  { key: 'stl', label: 'STL' },
  { key: 'blk', label: 'BLK' },
  { key: 'fg_pct', label: 'FG%', format: pct },
  { key: 'fg3_pct', label: '3P%', format: pct },
  { key: 'ft_pct', label: 'FT%', format: pct },
  { key: 'plus_minus', label: '+/-', format: signed },
];

export default function Roster({ players, isCurrent }) {
  // Clicking a header cycles: unsorted → desc → asc → unsorted (the roster's own order).
  // The jersey column starts ascending instead, since low numbers first is the natural read.
  const [sort, setSort] = useState({ key: 'pts', dir: 'desc' });
  const cycleSort = (key) => {
    const first = key === 'jersey' ? 'asc' : 'desc';
    const second = first === 'desc' ? 'asc' : 'desc';
    setSort((s) => {
      if (s?.key !== key) return { key, dir: first };
      return s.dir === first ? { key, dir: second } : null;
    });
  };
  const rows = useMemo(() => {
    if (!sort) return players;
    const value = (p) => (sort.key === 'jersey'
      ? (p.jersey === '' || p.jersey == null || Number.isNaN(Number(p.jersey)) ? null : Number(p.jersey))
      : p.stats?.[sort.key]);
    const sign = sort.dir === 'desc' ? -1 : 1;
    return [...players].sort((a, b) => {
      const av = value(a), bv = value(b);
      if (av == null) return bv == null ? 0 : 1; // missing values stay at the bottom either way
      if (bv == null) return -1;
      return sign * (av - bv);
    });
  }, [players, sort]);

  if (!players.length) return <p className="text-sm text-slate-400">No roster listed for this season.</p>;
  const former = players.some((p) => !p.on_roster);
  const th = (key, label, align = 'text-right') => {
    const active = sort?.key === key;
    return (
      <th className={`px-3 py-2.5 ${align}`} aria-sort={active ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}>
        <button onClick={() => cycleSort(key)} className={`uppercase hover:text-white ${active ? 'text-brand-400' : ''}`}>
          {label}{active && (sort.dir === 'desc' ? ' ↓' : ' ↑')}
        </button>
      </th>
    );
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full whitespace-nowrap text-sm tabular-nums">
          <thead>
            <tr className="bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-300">
              {th('jersey', '#', 'text-left')}
              <th className="px-3 py-2.5 text-left">Player</th>
              <th className="px-3 py-2.5 text-left">Pos</th>
              <th className="px-3 py-2.5 text-right">Age</th>
              <th className="px-3 py-2.5 text-left">Ht</th>
              <th className="px-3 py-2.5 text-right">Exp</th>
              {ROSTER_COLS.map((c) => th(c.key, c.label))}
            </tr>
          </thead>
          <tbody className="bg-slate-900">
            {rows.map((p) => (
              <tr key={p.id} className={`border-t border-slate-800/70 hover:bg-slate-800/40 ${p.on_roster ? '' : 'text-slate-400'}`}>
                <td className="px-3 py-1.5 text-slate-400">{p.jersey ?? ''}</td>
                <td className="px-3 py-1.5">
                  <Link to={`/players/${p.id}`} className="flex items-center gap-2 font-medium hover:text-brand-400">
                    <PlayerHeadshot id={p.id} name={p.name} className="h-8 w-11 shrink-0 object-contain object-bottom" />
                    {p.name}{!p.on_roster && <span className="text-slate-500" title="Not on the listed roster"> †</span>}
                  </Link>
                </td>
                <td className="px-3 py-1.5">{p.position ?? '—'}</td>
                <td className="px-3 py-1.5 text-right">{fmt(p.age, 0)}</td>
                <td className="px-3 py-1.5">{p.height ?? '—'}</td>
                <td className="px-3 py-1.5 text-right">{p.exp ?? '—'}</td>
                {ROSTER_COLS.map((c) => (
                  <td key={c.key} className={`px-3 py-1.5 text-right ${c.key === sort?.key ? 'font-semibold' : ''}`}>
                    {p.stats ? (c.format ? c.format(p.stats[c.key]) : fmt(p.stats[c.key], c.digits ?? 1)) : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Per-game stats with this team only. Click a stat to sort (again to flip, a third time to clear).
        {former && (isCurrent
          ? ' † Played for the team this season but is no longer on the roster.'
          : ' † Played for the team this season but is not on its listed end-of-season roster.')}
      </p>
    </div>
  );
}
