import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { TREND_COLORS, currentSeason } from '../../utils/format.js';
import TeamLogo from '../team/TeamLogo.jsx';

const one = (v) => (v == null ? '—' : Number(v).toFixed(1));
const pctNum = (v) => (v == null ? '—' : (Number(v) * 100).toFixed(1)); // header carries the %
const madeAtt = (m, a) => (row) => (row[m] == null && row[a] == null ? '—' : `${one(row[m])}-${one(row[a])}`);

// key: the value compared for the rise/fall arrow. lowerBetter flips the arrow's color, not its direction.
const COLUMNS = [
  { label: 'GP', key: 'gp', show: (r) => r.gp ?? '—' },
  { label: 'MPG', key: 'min', show: (r) => one(r.min) },
  { label: 'FGM-FGA', key: 'fgm', show: madeAtt('fgm', 'fga') },
  { label: 'FG%', key: 'fg_pct', show: (r) => pctNum(r.fg_pct), digits: 3 },
  { label: '3PM-3PA', key: 'fg3m', show: madeAtt('fg3m', 'fg3a') },
  { label: '3P%', key: 'fg3_pct', show: (r) => pctNum(r.fg3_pct), digits: 3 },
  { label: 'FTM-FTA', key: 'ftm', show: madeAtt('ftm', 'fta') },
  { label: 'FT%', key: 'ft_pct', show: (r) => pctNum(r.ft_pct), digits: 3 },
  { label: 'REB', key: 'reb', show: (r) => one(r.reb) },
  { label: 'AST', key: 'ast', show: (r) => one(r.ast) },
  { label: 'STL', key: 'stl', show: (r) => one(r.stl) },
  { label: 'BLK', key: 'blk', show: (r) => one(r.blk) },
  { label: 'PF', key: 'pf', show: (r) => one(r.pf), lowerBetter: true },
  { label: 'TOV', key: 'tov', show: (r) => one(r.tov), lowerBetter: true },
  { label: 'PTS', key: 'pts', show: (r) => one(r.pts) },
];

// Compares at display precision, so a value that looks unchanged gets the flat mark.
function trend(col, cur, prev) {
  if (col.key === 'gp') return null; // games played is still accumulating mid-season
  const a = cur[col.key];
  const b = prev?.[col.key];
  if (a == null || b == null) return null;
  const digits = col.digits ?? 1;
  const diff = Number(a.toFixed(digits)) - Number(b.toFixed(digits));
  if (diff === 0) return { dir: 'flat' };
  const up = diff > 0;
  return { dir: up ? 'up' : 'down', good: up !== !!col.lowerBetter };
}

function Arrow({ t, col, prev }) {
  if (!t) return null;
  const was = `${col.show(prev)} last season`;
  if (t.dir === 'flat') {
    return <span className="ml-1 text-slate-500" title={`Same as ${was}`} aria-label={`unchanged from ${was}`}>–</span>;
  }
  return (
    <span
      className="ml-1 font-bold"
      style={{ color: t.good ? TREND_COLORS.good : TREND_COLORS.bad }}
      title={`${t.dir === 'up' ? 'Up' : 'Down'} from ${was}`}
      aria-label={`${t.dir === 'up' ? 'up' : 'down'} from ${was}`}
    >
      {t.dir === 'up' ? '↑' : '↓'}
    </span>
  );
}

// The 30 current franchises have ids 1610612737-1610612766 (relocated ones keep theirs);
// defunct teams fall outside it and have no team page.
const hasTeamPage = (teamId) => teamId >= 1610612737 && teamId <= 1610612766;

function TeamCell({ row, season, playoffs, open, onToggle }) {
  if (row.splits?.length) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
      >
        <span className={`inline-block text-[10px] transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true">▶</span>
        {row.splits.length} teams
      </button>
    );
  }
  const label = <><TeamLogo abbr={row.team} size="size-4" />{row.team ?? '—'}</>;
  if (!hasTeamPage(row.team_id)) return <span className="inline-flex items-center gap-1.5">{label}</span>;
  const params = new URLSearchParams({ season });
  if (playoffs) params.set('type', 'playoffs');
  return (
    <Link to={`/teams/${row.team_id}?${params}`} className="inline-flex items-center gap-1.5 hover:underline">
      {label}
    </Link>
  );
}

// rows: per-season lines (oldest first); a season split between teams carries the per-team lines in
// row.splits, shown under its combined line when expanded. career: career per-game line or null.
// playoffs: the rows are playoff lines, so team links open the team's playoffs for that season.
export default function SeasonTable({ rows, career, playoffs = false }) {
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (season) => setExpanded((cur) => {
    const next = new Set(cur);
    if (next.has(season)) next.delete(season); else next.add(season);
    return next;
  });
  if (!rows?.length) return <p className="p-4 text-sm text-slate-400">No games played.</p>;
  const last = rows.at(-1);
  // Arrows only on the current season, compared with the season before it.
  const prev = last.season === currentSeason() && rows.length > 1 ? rows.at(-2) : null;

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full whitespace-nowrap text-[13px] tabular-nums">
        <thead>
          <tr className="bg-slate-800 text-left text-xs font-semibold uppercase tracking-wide text-slate-300">
            <th className="px-2 py-2.5">Season</th>
            <th className="px-2 py-2.5">Team</th>
            <th className="px-2 py-2.5 text-right">Age</th>
            {COLUMNS.map((c) => <th key={c.label} className="px-2 py-2.5 text-right">{c.label}</th>)}
          </tr>
        </thead>
        <tbody className="bg-slate-900">
          {rows.map((r) => {
            const isCurrent = r === last && prev;
            const open = expanded.has(r.season);
            return (
              <Fragment key={r.season}>
                <tr className="border-t border-slate-800/70 hover:bg-slate-800/40">
                  <td className="px-2 py-2 font-semibold">{r.season}</td>
                  <td className="px-2 py-2 text-brand-400">
                    <TeamCell row={r} season={r.season} playoffs={playoffs} open={open} onToggle={() => toggle(r.season)} />
                  </td>
                  <td className="px-2 py-2 text-right">{r.age ?? '—'}</td>
                  {COLUMNS.map((c) => (
                    <td key={c.label} className="px-2 py-2 text-right">
                      {c.show(r)}
                      {isCurrent && <Arrow t={trend(c, r, prev)} col={c} prev={prev} />}
                    </td>
                  ))}
                </tr>
                {open && r.splits?.map((s, i) => (
                  <tr key={`${s.team_id ?? s.team}-${i}`} className="bg-slate-950/40 text-slate-400 hover:bg-slate-800/40">
                    <td className="py-1.5 pl-5 pr-2 text-xs">↳</td>
                    <td className="px-2 py-1.5 text-brand-400"><TeamCell row={s} season={r.season} playoffs={playoffs} /></td>
                    <td className="px-2 py-1.5 text-right">{s.age ?? '—'}</td>
                    {COLUMNS.map((c) => <td key={c.label} className="px-2 py-1.5 text-right">{c.show(s)}</td>)}
                  </tr>
                ))}
              </Fragment>
            );
          })}
          {career && (
            <tr className="border-t-2 border-brand-500/60 bg-brand-500/10 font-semibold">
              <td className="px-2 py-2.5" colSpan={2}>Career</td>
              <td className="px-2 py-2.5 text-right">—</td>
              {COLUMNS.map((c) => <td key={c.label} className="px-2 py-2.5 text-right">{c.show(career)}</td>)}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
