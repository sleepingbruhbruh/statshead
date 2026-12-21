import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Tooltip } from 'recharts';
import { PERCENT_STATS, SERIES_COLORS, STAT_LABELS, fmt } from '../../utils/format.js';

const COLOR = SERIES_COLORS[0];
const showValue = (stat, v) => (v == null ? 'N/A' : PERCENT_STATS.has(stat) ? `${(v * 100).toFixed(1)}%` : fmt(v));
const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

function RadarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs shadow-lg">
      <div className="font-semibold text-slate-100">{d.label}</div>
      <div className="text-slate-300">{d.percentile == null ? 'N/A (0 on chart)' : `${ordinal(d.percentile)} percentile`}</div>
      <div className="text-slate-400">{showValue(d.stat, d.value)}{d.stat === 'tov' && ' (lower is better)'}</div>
    </div>
  );
}

// data: response of GET /players/:id/percentiles
export default function PercentileRadar({ data }) {
  const points = data.stats.map((s) => ({ ...s, label: STAT_LABELS[s.stat] || s.stat, plot: s.percentile ?? 0 }));

  return (
    <div className="space-y-6">
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={points} outerRadius="75%">
            <PolarGrid stroke="#334155" />
            <PolarAngleAxis dataKey="label" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
            <PolarRadiusAxis domain={[0, 100]} tickCount={5} tick={false} axisLine={false} />
            <Radar
              dataKey="plot" stroke={COLOR} strokeWidth={2} fill={COLOR} fillOpacity={0.25}
              dot={{ r: 4, fill: COLOR, stroke: '#0f172a', strokeWidth: 2 }} isAnimationActive={false}
            />
            <Tooltip content={<RadarTooltip />} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Breakdown list: the exact numbers behind the radar (also its accessible table view). */}
      <ul className="space-y-2.5">
        {points.map((s) => (
          <li key={s.stat} className="grid grid-cols-[3.5rem_1fr_2.5rem_4rem] items-center gap-3 text-sm">
            <span className="font-medium text-slate-300">{s.label}</span>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${s.percentile ?? 0}%`, background: COLOR }} />
            </div>
            <span className="text-right font-semibold tabular-nums text-slate-100" title="Percentile">
              {s.percentile ?? 'N/A'}
            </span>
            <span className="text-right tabular-nums text-slate-400">
              {showValue(s.stat, s.value)}
              {!s.qualified && s.percentile != null && (
                <span className="ml-1 text-amber-400" title="Below the games or volume minimum: rank is less reliable">*</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
