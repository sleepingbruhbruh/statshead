import { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../../services/api.js';
import useAsync from '../../hooks/useAsync.js';
import { PERCENT_STATS, SERIES_COLORS, STAT_LABELS, fmt } from '../../utils/format.js';
import { Chips } from '../layout/Controls.jsx';
import { Status } from '../layout/Page.jsx';

const STATS = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'min', 'fg_pct', 'fg3_pct', 'ft_pct'];
const MAX_STATS = 4; // one color (single player) or one dash pattern (several players) per stat
const DASHES = ['0', '7 4', '2 4', '12 4 2 4'];
const X_MODES = [
  { key: 'season', label: 'Season' },
  { key: 'age', label: 'Age' },
  { key: 'year', label: 'Career year' },
];
const X_LABEL = { season: 'Season', age: 'Age', year: 'Year' };
const SCALES = [
  { key: 'raw', label: 'Per game' },
  { key: 'pct', label: 'Percentile' },
];
// LeagueDashPlayerStats (the percentile pool) starts in 1996-97.
const FIRST_LEAGUE_SEASON = '1996-97';

const show = (stat, v) => (v == null ? '—' : PERCENT_STATS.has(stat) ? `${(v * 100).toFixed(1)}%` : fmt(v));
const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const xValue = (mode, row, i) => (mode === 'season' ? row.season : mode === 'age' ? row.age : i + 1);

function TrendTooltip({ active, payload, label, lines, mode, scale }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const byPlayer = lines.reduce((m, l) => m.set(l.player, [...(m.get(l.player) || []), l]), new Map());
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-slate-100">{X_LABEL[mode]} {label}</div>
      {[...byPlayer.entries()].map(([player, ls]) => (
        <div key={player} className="flex items-center gap-2 text-slate-300">
          <span className="size-2 rounded-full" style={{ background: ls[0].color }} />
          {byPlayer.size > 1 && <span className="min-w-0 flex-1 truncate">{player}</span>}
          <span className="tabular-nums">
            {ls.map((l) => {
              const raw = show(l.stat, d[l.raw]);
              if (scale === 'raw') return `${STAT_LABELS[l.stat]} ${raw}`;
              const p = d[l.key];
              return `${STAT_LABELS[l.stat]} ${p == null ? '—' : ordinal(p)}${d[l.raw] == null ? '' : ` (${raw})`}`;
            }).join(' · ')}
            {mode !== 'season' && d[`season__${ls[0].i}`] && <span className="text-slate-500"> ({d[`season__${ls[0].i}`]})</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

function DashSample({ dash, color = '#cbd5e1' }) {
  return (
    <svg width="28" height="8" aria-hidden="true">
      <line x1="1" y1="4" x2="27" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dash} />
    </svg>
  );
}

// Career per-game trends, one combined chart with a stat picker (PPG by default).
// players: [{ id, name, color }]; careers: each player's regular-season rows (oldest first), same order.
// One player: one color per stat. Several: one color per player, one dash pattern per stat.
export default function CareerTrends({ players, careers, height = 320, initialStats, initialScale = 'raw' }) {
  const [stats, setStats] = useState(initialStats?.length ? initialStats.slice(0, MAX_STATS) : ['pts']);
  const [mode, setMode] = useState('season');
  const [scale, setScale] = useState(initialScale);
  const multi = players.length > 1;
  const pctMode = scale === 'pct';

  // Fetched the first time the scale toggle is hovered/focused or percentile mode is picked;
  // useAsync keeps it while switching back and forth.
  const [wantPct, setWantPct] = useState(initialScale === 'pct');
  const ids = players.map((p) => p.id).join(',');
  const pct = useAsync(
    () => (wantPct ? Promise.all(players.map((p) => api.getPlayerCareerPercentiles(p.id))) : Promise.resolve(null)),
    [wantPct, ids]
  );
  const pickScale = (s) => { setScale(s); if (s === 'pct') setWantPct(true); };
  // Per player: season -> { pts: 87, ... }
  const pctBySeason = (pct.data || []).map((r) => new Map(r.seasons.map((s) => [s.season, s.percentiles])));

  const toggle = (stat) => setStats((cur) => {
    if (cur.includes(stat)) return cur.length > 1 ? cur.filter((s) => s !== stat) : cur;
    return cur.length < MAX_STATS ? [...cur, stat] : cur;
  });

  // Merge every player's seasons into rows keyed by the x value.
  const rows = new Map();
  careers.forEach((seasons, i) => seasons.forEach((r, n) => {
    const x = xValue(mode, r, n);
    if (x == null) return;
    const row = rows.get(x) || { x };
    row[`season__${i}`] = r.season;
    const ranks = pctBySeason[i]?.get(r.season);
    STATS.forEach((s) => {
      row[`${s}__${i}`] = r[s] ?? null;
      row[`${s}__${i}__rank`] = ranks?.[s] ?? null;
    });
    rows.set(x, row);
  }));
  const data = [...rows.values()].sort((a, b) => (a.x < b.x ? -1 : a.x > b.x ? 1 : 0));

  const lines = players.flatMap((p, i) => stats.map((stat, k) => ({
    key: pctMode ? `${stat}__${i}__rank` : `${stat}__${i}`, raw: `${stat}__${i}`, stat, i, player: p.name,
    color: multi ? p.color : SERIES_COLORS[k],
    dash: multi ? DASHES[k] : '0',
  })));
  // Percentile mode puts every stat on one 0-100 axis.
  const hasCount = pctMode || stats.some((s) => !PERCENT_STATS.has(s));
  const hasPct = !pctMode && stats.some((s) => PERCENT_STATS.has(s));
  const axisOf = (stat) => (!pctMode && PERCENT_STATS.has(stat) ? 'pct' : 'count');
  const enough = careers.some((c) => c.length > 1) || (multi && careers.filter((c) => c.length).length > 1);
  const hasLeagueSeasons = careers.some((c) => c.some((r) => r.season >= FIRST_LEAGUE_SEASON));
  const hasEarlySeasons = careers.some((c) => c.some((r) => r.season < FIRST_LEAGUE_SEASON));

  const statItems = STATS.map((s) => ({ key: s, label: STAT_LABELS[s] }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Stats to show">
          {statItems.map((t) => {
            const on = stats.includes(t.key);
            const full = !on && stats.length >= MAX_STATS;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                disabled={full}
                onClick={() => toggle(t.key)}
                title={full ? `Up to ${MAX_STATS} stats at a time` : undefined}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  on ? 'bg-brand-500 text-white' : 'border border-slate-700 text-slate-300 hover:border-brand-500'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Start the (slow) percentile fetch as soon as the pointer or focus reaches the scale toggle. */}
          <div onPointerEnter={() => setWantPct(true)} onFocus={() => setWantPct(true)}>
            <Chips items={SCALES} value={scale} onChange={pickScale} />
          </div>
          {multi && <Chips items={X_MODES} value={mode} onChange={setMode} />}
        </div>
      </div>

      {pctMode && !hasLeagueSeasons ? (
        <p className="text-sm text-slate-400">Percentiles are available from {FIRST_LEAGUE_SEASON} onward.</p>
      ) : pctMode && (pct.loading || pct.error) ? (
        <Status {...pct} />
      ) : enough ? (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <LineChart data={data} margin={{ top: 8, right: hasCount && hasPct ? 0 : 8, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="#1e293b" vertical={false} />
              <XAxis dataKey="x" stroke="#64748b" fontSize={12} tickLine={false} />
              {hasCount && (
                <YAxis
                  yAxisId="count" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} width={44}
                  domain={pctMode ? [0, 100] : [0, 'auto']} ticks={pctMode ? [0, 25, 50, 75, 100] : undefined}
                />
              )}
              {hasPct && (
                <YAxis
                  yAxisId="pct" orientation={hasCount ? 'right' : 'left'} stroke="#64748b" fontSize={12}
                  tickLine={false} axisLine={false} width={44} domain={['auto', 'auto']}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
              )}
              <Tooltip content={<TrendTooltip lines={lines} mode={mode} scale={scale} />} cursor={{ stroke: '#475569' }} />
              {lines.map((l) => (
                <Line
                  key={l.key} yAxisId={axisOf(l.stat)} dataKey={l.key} name={`${l.player} · ${STAT_LABELS[l.stat]}`}
                  stroke={l.color} strokeWidth={2} strokeDasharray={l.dash}
                  dot={{ r: 3, strokeWidth: 1.5, stroke: '#0f172a', fill: l.color }} activeDot={{ r: 5, fill: l.color }}
                  connectNulls isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300">
            {multi && players.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: p.color }} />{p.name}
              </span>
            ))}
            {(multi ? stats.length > 1 : true) && stats.map((s, k) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                <DashSample dash={multi ? DASHES[k] : '0'} color={multi ? undefined : SERIES_COLORS[k]} />
                {STAT_LABELS[s]}
              </span>
            ))}
          </div>
          {hasCount && hasPct && (
            <p className="text-xs text-slate-500">Per-game stats use the left axis, percentages the right.</p>
          )}
          {pctMode && (
            <p className="text-xs text-slate-500">
              Percentile among players with at least half the games of the season's leader (100 = best; for TOV, fewer is better).
              {hasEarlySeasons && ` Seasons before ${FIRST_LEAGUE_SEASON} have no percentile.`}
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-slate-400">Trends appear after a second season.</p>
      )}
    </div>
  );
}
