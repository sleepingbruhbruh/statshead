import { useState } from 'react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Tooltip } from 'recharts';
import useAsync from '../../hooks/useAsync.js';
import { api } from '../../services/api.js';
import { Status } from '../layout/Page.jsx';
import { PERCENT_STATS, STAT_LABELS, fmt } from '../../utils/format.js';

// LeagueDashPlayerStats (used for percentiles) starts in 1996-97.
export const FIRST_LEAGUE_SEASON = '1996-97';

const showValue = (stat, v) => (v == null ? 'N/A' : PERCENT_STATS.has(stat) ? `${(v * 100).toFixed(1)}%` : fmt(v));

function RadarTooltip({ active, payload, players }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-slate-100">{d.label}{d.stat === 'tov' && ' (lower is better)'}</div>
      {players.map((p, i) => (
        <div key={p.id} className="flex items-center gap-2 text-slate-300">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="flex-1">{p.name}</span>
          <span className="tabular-nums">{showValue(d.stat, d[`v${i}`])} · {d[`p${i}`] ?? 'N/A'}</span>
        </div>
      ))}
    </div>
  );
}

// Percentile radars of several players drawn on one chart.
// players: [{ id, name, color }]; careers: each player's regular-season rows (oldest first), same order.
export default function CompareRadar({ players, careers }) {
  // Seasons each player can be shown in, newest first.
  const playerSeasons = careers.map((rows) =>
    [...new Set(rows.map((r) => r.season))].sort().reverse()
  );
  // Each player's picked season; defaults to their latest (null: no league data at all).
  const [picked, setPicked] = useState(() => playerSeasons.map((s) => s[0] ?? null));
  const seasonFor = playerSeasons.map((s, i) => (s.includes(picked[i]) ? picked[i] : s[0] ?? null));
  const pick = (i, season) => setPicked((prev) => prev.map((v, j) => (j === i ? season : v)));

  const result = useAsync(
    () => Promise.all(players.map((p, i) => (seasonFor[i] ? api.getPlayerPercentiles(p.id, seasonFor[i]) : null))),
    [players.map((p) => p.id).join(','), seasonFor.join(',')]
  );

  const sets = result.data || [];
  const stats = sets.find(Boolean)?.stats.map((s) => s.stat) || [];
  const points = stats.map((stat) => {
    const row = { stat, label: STAT_LABELS[stat] || stat };
    sets.forEach((set, i) => {
      const s = set?.stats.find((x) => x.stat === stat);
      row[`p${i}`] = s?.percentile ?? null;
      row[`v${i}`] = s?.value ?? null;
      row[`q${i}`] = s?.qualified;
      row[`plot${i}`] = s?.percentile ?? 0;
    });
    return row;
  });
  const shown = players.map((p, i) => ({ ...p, i })).filter((p) => sets[p.i]);
  const absent = players.filter((_, i) => result.data && !sets[i]);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <h3 className="text-sm font-bold  text-slate-300">Percentile vs league</h3>
        <div className="flex flex-wrap gap-3">
          {players.map((p, i) => (
            <label key={p.id} className="flex items-center gap-2 text-sm text-slate-300">
              <span className="size-2.5 rounded-full" style={{ background: p.color }} />
              <span>{p.name}</span>
              {playerSeasons[i].length ? (
                <select
                  value={seasonFor[i]}
                  onChange={(e) => pick(i, e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-sm"
                  aria-label={`${p.name} percentile season`}
                >
                  {playerSeasons[i].map((s) => <option key={s}>{s}</option>)}
                </select>
              ) : (
                <span className="text-xs text-slate-500">no data since {FIRST_LEAGUE_SEASON}</span>
              )}
            </label>
          ))}
        </div>
      </div>

      <Status {...result} />
      {absent.length > 0 && (
        <p className="text-xs text-amber-300">No league data for {absent.map((p) => p.name).join(', ')}.</p>
      )}

      {points.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={points} outerRadius="75%">
                <PolarGrid stroke="#334155" />
                <PolarAngleAxis dataKey="label" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <PolarRadiusAxis domain={[0, 100]} tickCount={5} tick={false} axisLine={false} />
                {shown.map((p) => (
                  <Radar
                    key={p.id} name={p.name} dataKey={`plot${p.i}`} stroke={p.color} strokeWidth={2}
                    fill={p.color} fillOpacity={0.12}
                    dot={{ r: 3, fill: p.color, stroke: '#0f172a', strokeWidth: 1.5 }} isAnimationActive={false}
                  />
                ))}
                <Tooltip content={<RadarTooltip players={players} />} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* The numbers behind the radar: percentile (value) per player; the best percentile per stat is bold. */}
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm tabular-nums">
              <thead>
                <tr className="text-xs  text-slate-400">
                  <th className="px-2 py-1.5 text-left font-semibold">Stat</th>
                  {shown.map((p) => (
                    <th key={p.id} className="px-2 py-1.5 text-right font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: p.color }} />
                        {p.name.split(' ').at(-1)}
                      </span>
                      <div className="text-[10px] font-normal normal-case text-slate-500">{sets[p.i].season}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {points.map((r) => {
                  const best = Math.max(...shown.map((p) => r[`p${p.i}`] ?? -1));
                  // Raw best is separate from percentile best (fewer turnovers is better).
                  const vals = shown.map((p) => r[`v${p.i}`]).filter((x) => x != null);
                  const bestRaw = vals.length ? (r.stat === 'tov' ? Math.min(...vals) : Math.max(...vals)) : null;
                  return (
                    <tr key={r.stat} className="border-t border-white/[0.08]">
                      <td className="px-2 py-1.5 font-medium text-slate-300">{r.label}</td>
                      {shown.map((p) => {
                        const v = r[`p${p.i}`];
                        const raw = r[`v${p.i}`];
                        return (
                          <td key={p.id} className="px-2 py-1.5 text-right">
                            <span className={raw != null && raw === bestRaw && shown.length > 1 ? 'font-bold text-slate-50' : 'text-slate-300'}>
                              {showValue(r.stat, r[`v${p.i}`])}
                            </span>
                            <span className={`ml-1.5 text-xs ${v != null && v === best && shown.length > 1 ? 'font-bold text-slate-50' : 'text-slate-500'}`}>
                              ({v ?? 'N/A'})
                              {r[`q${p.i}`] === false && v != null && <span className="ml-0.5 text-amber-400" title="Below the games or volume minimum">*</span>}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">
              Per-game value, with the percentile among players that season in parentheses (100 = best; for TOV, fewer is better).
              Bold marks the best raw value and the best percentile of the group, separately. * below the games or shot-volume minimum.
            </p>
            {shown.some((p) => sets[p.i].noLeagueData) && (
              <p className="mt-1 text-xs text-slate-500">
                Note: percentile data only exists from {FIRST_LEAGUE_SEASON} onward, so seasons before that show N/A (0 on the chart).
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
