import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, Legend, CartesianGrid,
} from 'recharts';
import { SERIES_COLORS, STAT_LABELS, fmt } from '../../utils/format.js';

const TOOLTIP_STYLE = { background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 12 };

// type: 'bar' | 'line'; series: data keys to plot, colored by position in SERIES_COLORS.
// percent: values are fractions (0.456) shown as 45.6%.
// names / colors: optional per-series legend names and colors (same order as series).
export default function StatChart({ type = 'bar', data, xKey, series, height = 280, percent = false, names, colors }) {
  const nameOf = (key, i) => names?.[i] ?? STAT_LABELS[key] ?? key;
  const colorOf = (i) => colors?.[i] ?? SERIES_COLORS[i];
  const Chart = type === 'line' ? LineChart : BarChart;
  const show = (v) => (percent ? (v == null ? '—' : `${(v * 100).toFixed(1)}%`) : fmt(v));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Chart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke="#1e293b" vertical={false} />
        <XAxis dataKey={xKey} stroke="#64748b" fontSize={12} tickLine={false} />
        <YAxis
          stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} width={44}
          tickFormatter={percent ? (v) => `${Math.round(v * 100)}%` : undefined}
          domain={percent ? ['auto', 'auto'] : [0, 'auto']}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={{ color: '#e2e8f0' }}
          itemStyle={{ color: '#cbd5e1' }}
          cursor={type === 'line' ? { stroke: '#475569' } : { fill: '#1e293b' }}
          formatter={(v) => show(v)}
          itemSorter={null} // keep series order (Recharts 3 sorts by name by default)
        />
        {series.length > 1 && <Legend itemSorter={null} wrapperStyle={{ fontSize: 12 }} formatter={(name) => <span style={{ color: '#cbd5e1' }}>{name}</span>} />}
        {series.map((key, i) =>
          type === 'line' ? (
            <Line
              key={key} dataKey={key} name={nameOf(key, i)} stroke={colorOf(i)} strokeWidth={2}
              dot={{ r: 4, strokeWidth: 2, stroke: '#0f172a', fill: colorOf(i) }} activeDot={{ r: 5, fill: colorOf(i) }}
              connectNulls isAnimationActive={false}
            />
          ) : (
            <Bar key={key} dataKey={key} name={nameOf(key, i)} fill={colorOf(i)} radius={[4, 4, 0, 0]} />
          )
        )}
      </Chart>
    </ResponsiveContainer>
  );
}
