import { useMemo, useState } from 'react';
import {
  Bar, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { SERIES_COLORS, fmt } from '../../utils/format.js';
import { Chips } from '../layout/Controls.jsx';

const WINDOWS = [
  { key: '5', label: 'Last 5' },
  { key: '10', label: 'Last 10' },
  { key: 'all', label: 'Season to date' },
];

const signed = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`);

// Possession-weighted rating over a set of games (a plain mean would over-weight slow games).
function weighted(games, key) {
  let sum = 0, poss = 0;
  for (const g of games) {
    if (g[key] == null) continue;
    const w = g.poss || 100;
    sum += g[key] * w;
    poss += w;
  }
  return poss ? sum / poss : null;
}

function summarize(games) {
  const off = weighted(games, 'off_rating');
  const def = weighted(games, 'def_rating');
  return { off, def, net: off != null && def != null ? off - def : null };
}

function Tip({ active, payload, windowLabel }) {
  if (!active || !payload?.length) return null;
  const g = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs shadow-lg">
      <div className="font-semibold text-slate-100">Game {g.n} · {g.date}</div>
      <div className="mb-1.5 text-slate-400">{g.matchup} · {g.result} {g.pts}–{g.opp_pts}</div>
      <table className="tabular-nums text-slate-300">
        <thead>
          <tr className="text-slate-500"><th /><th className="px-2 text-right font-normal">Game</th><th className="text-right font-normal">{windowLabel}</th></tr>
        </thead>
        <tbody>
          <tr><td>ORtg</td><td className="px-2 text-right">{fmt(g.off_rating)}</td><td className="text-right">{fmt(g.off)}</td></tr>
          <tr><td>DRtg</td><td className="px-2 text-right">{fmt(g.def_rating)}</td><td className="text-right">{fmt(g.def)}</td></tr>
          <tr><td>Net</td><td className="px-2 text-right">{signed(g.net_rating)}</td><td className="text-right">{signed(g.net)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

function Tile({ label, value, sub }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500 tabular-nums">{sub}</div>}
    </div>
  );
}

const axis = { stroke: '#64748b', fontSize: 12, tickLine: false };

// games: newest first, as the API returns them.
export default function RatingTrends({ games }) {
  const [win, setWin] = useState('10');
  const windowLabel = WINDOWS.find((w) => w.key === win).label;

  const data = useMemo(() => {
    const chrono = [...games].reverse().filter((g) => g.off_rating != null);
    return chrono.map((g, i) => {
      const span = win === 'all' ? chrono.slice(0, i + 1) : chrono.slice(Math.max(0, i + 1 - Number(win)), i + 1);
      const s = summarize(span);
      return { ...g, n: i + 1, off: s.off, def: s.def, net: s.net };
    });
  }, [games, win]);

  if (data.length < 2) return <p className="text-sm text-slate-400">Trends appear after the second game.</p>;

  const season = summarize(data);
  const last10 = summarize(data.slice(-10));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile label="Offensive rating" value={fmt(season.off)} sub={`Last 10: ${fmt(last10.off)}`} />
        <Tile label="Defensive rating" value={fmt(season.def)} sub={`Last 10: ${fmt(last10.def)}`} />
        <Tile label="Net rating" value={signed(season.net)} sub={`Last 10: ${signed(last10.net)}`} />
      </div>

      <Chips items={WINDOWS} value={win} onChange={setWin} />

      <div>
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-300">Offense vs defense</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid stroke="#1e293b" vertical={false} />
            <XAxis dataKey="n" {...axis} />
            <YAxis {...axis} axisLine={false} width={44} domain={['auto', 'auto']} tickFormatter={(v) => Math.round(v)} />
            <Tooltip content={<Tip windowLabel={windowLabel} />} itemSorter={null} cursor={{ stroke: '#475569' }} />
            <Legend itemSorter={null} wrapperStyle={{ fontSize: 12 }} formatter={(name) => <span style={{ color: '#cbd5e1' }}>{name}</span>} />
            <Line dataKey="off" name="Offensive rating" stroke={SERIES_COLORS[0]} strokeWidth={2} dot={false}
              activeDot={{ r: 5, stroke: '#0f172a', strokeWidth: 2 }} isAnimationActive={false} connectNulls />
            <Line dataKey="def" name="Defensive rating" stroke={SERIES_COLORS[1]} strokeWidth={2} dot={false}
              activeDot={{ r: 5, stroke: '#0f172a', strokeWidth: 2 }} isAnimationActive={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-300">Net rating</h3>
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid stroke="#1e293b" vertical={false} />
            <XAxis dataKey="n" {...axis} />
            <YAxis {...axis} axisLine={false} width={44} tickFormatter={(v) => (v > 0 ? `+${v}` : v)} />
            <ReferenceLine y={0} stroke="#64748b" />
            <Tooltip content={<Tip windowLabel={windowLabel} />} itemSorter={null} cursor={{ fill: '#1e293b' }} />
            <Legend itemSorter={null} wrapperStyle={{ fontSize: 12 }} formatter={(name) => <span style={{ color: '#cbd5e1' }}>{name}</span>} />
            <Bar dataKey="net_rating" name="Single game" fill="#475569" radius={[2, 2, 0, 0]} isAnimationActive={false} />
            <Line dataKey="net" name={windowLabel} stroke={SERIES_COLORS[0]} strokeWidth={2} dot={false}
              activeDot={{ r: 5, stroke: '#0f172a', strokeWidth: 2 }} isAnimationActive={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-slate-500">
        Points scored (offensive) and allowed (defensive) per 100 possessions; lower defensive rating is better.
        Lines are possession-weighted averages over the {win === 'all' ? 'season so far' : `last ${win} games`} at each game.
      </p>
    </div>
  );
}
