import { useMemo, useState } from 'react';
import { SERIES_COLORS, TREND_COLORS, pct } from '../../utils/format.js';

// Court geometry in NBA.com shot coordinates: tenths of a foot, hoop at (0, 0),
// baseline at y = -47.5, half-court line at y = 422.5. SVG y grows downward, so the hoop sits at the top.
const LINE = { stroke: '#475569', strokeWidth: 2, fill: 'none' };
const MADE = SERIES_COLORS[0];
const MISSED = '#64748b';
const HALF_COURT = 422.5;
const VIEW = { x: -252, y: -50, w: 504, h: 474 };

const MODES = [
  { key: 'shots', label: 'Makes & misses' },
  { key: 'heat', label: 'Heatmap (eFG+)' },
];

// ---- Heatmap: hex bins sized by share of attempts, colored by eFG+ ----
const HEX = 15; // hex radius: 1.5 ft
const FULL_SHARE = 0.01; // a hex with >= 1% of all attempts is drawn full size
// Diverging scale from the chart palette: blue below league average, gray at average, orange above.
const BELOW = SERIES_COLORS[1];
const NEUTRAL = '#52525b';
const ABOVE = SERIES_COLORS[0];
const PLUS_MIN = 50;
const PLUS_MAX = 150;

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const [ra, ga, ba] = hexRgb(a);
  const [rb, gb, bb] = hexRgb(b);
  return `rgb(${Math.round(ra + (rb - ra) * t)}, ${Math.round(ga + (gb - ga) * t)}, ${Math.round(ba + (bb - ba) * t)})`;
};
function plusColor(v) {
  if (v == null) return NEUTRAL;
  const t = (Math.min(PLUS_MAX, Math.max(PLUS_MIN, v)) - 100) / (PLUS_MAX - 100);
  return t < 0 ? mix(NEUTRAL, BELOW, -t) : mix(NEUTRAL, ABOVE, t);
}

const SQRT3 = Math.sqrt(3);
// Pointy-top hex grid: point -> center of the hex containing it.
function hexCenter(x, y) {
  const q = ((SQRT3 / 3) * x - y / 3) / HEX;
  const r = ((2 / 3) * y) / HEX;
  let rx = Math.round(q), rz = Math.round(r);
  const ry = Math.round(-q - r);
  const dx = Math.abs(rx - q), dy = Math.abs(ry - (-q - r)), dz = Math.abs(rz - r);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy <= dz) rz = -rx - ry;
  return [HEX * SQRT3 * (rx + rz / 2), HEX * 1.5 * rz];
}
const hexPath = (cx, cy, rad) =>
  `M${Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 180) * (60 * k + 30);
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }).join('L')}Z`;
const hexSize = (share) => HEX * 0.92 * Math.min(1, Math.sqrt(share / FULL_SHARE));

function binShots(shots) {
  const bins = new Map();
  for (const s of shots) {
    const [cx, cy] = hexCenter(s.x, s.y);
    const key = `${cx.toFixed(1)},${cy.toFixed(1)}`;
    const b = bins.get(key) || { cx, cy, fga: 0, fgm: 0, pts: 0, expPts: 0, expShots: 0 };
    const value = s.three ? 1.5 : 1; // eFG weight
    b.fga += 1;
    b.fgm += s.made ? 1 : 0;
    b.pts += s.made ? value : 0;
    if (s.lg != null) { b.expPts += s.lg * value; b.expShots += 1; }
    bins.set(key, b);
  }
  return [...bins.values()].map((b) => ({
    ...b,
    share: b.fga / shots.length,
    efg: b.pts / b.fga,
    lgEfg: b.expShots ? b.expPts / b.expShots : null,
    plus: b.expPts > 0 ? Math.round((100 * b.pts) / b.expPts) : null,
  }));
}

function Court() {
  return (
    <g {...LINE} pointerEvents="none">
      <rect x={-250} y={-47.5} width={500} height={470} />
      <rect x={-80} y={-47.5} width={160} height={190} />
      <rect x={-60} y={-47.5} width={120} height={190} />
      <circle cx={0} cy={142.5} r={60} />
      <path d="M -40 0 A 40 40 0 0 0 40 0" />
      <circle cx={0} cy={0} r={7.5} />
      <line x1={-30} y1={-7.5} x2={30} y2={-7.5} />
      {/* Three-point line: corner segments, then the 23.75 ft arc. */}
      <path d="M -220 -47.5 L -220 89.5 A 237.5 237.5 0 0 0 220 89.5 L 220 -47.5" />
      <path d={`M -60 ${HALF_COURT} A 60 60 0 0 1 60 ${HALF_COURT}`} />
    </g>
  );
}

function ShotLegend() {
  return (
    <div className="flex items-center gap-4 text-xs text-slate-300">
      <span className="flex items-center gap-1.5">
        <svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="4" fill={MADE} /></svg>Made
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="10" height="10" aria-hidden="true"><path d="M2 2 L8 8 M8 2 L2 8" stroke={MISSED} strokeWidth="1.5" /></svg>Missed
      </span>
    </div>
  );
}

function HeatLegend() {
  const stops = [PLUS_MIN, 75, 100, 125, PLUS_MAX];
  const sizes = [0.0025, 0.005, FULL_SHARE];
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 text-xs text-slate-400">
      <div className="min-w-[200px] flex-1">
        <div className="mb-1 text-slate-300">eFG+ <span className="text-slate-500">(100 = league average for those spots)</span></div>
        <div className="h-2.5 rounded-full" style={{ background: `linear-gradient(to right, ${stops.map(plusColor).join(', ')})` }} />
        <div className="mt-1 flex justify-between tabular-nums">
          <span>≤{PLUS_MIN}</span><span>75</span><span>100</span><span>125</span><span>≥{PLUS_MAX}</span>
        </div>
      </div>
      <div>
        <div className="mb-1 text-slate-300">Share of attempts</div>
        <div className="flex items-center gap-3">
          {sizes.map((s) => (
            <span key={s} className="flex items-center gap-1 tabular-nums">
              <svg width="20" height="20" viewBox="-15 -15 30 30" aria-hidden="true">
                <path d={hexPath(0, 0, hexSize(s))} fill="#94a3b8" />
              </svg>
              {s === FULL_SHARE ? '≥1%' : `${s * 100}%`}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// Zone FG% against league average, with arrow shape + color (never color alone).
function vsLeague(z) {
  if (z.fg_pct == null || z.league_fg_pct == null) return null;
  const diff = z.fg_pct - z.league_fg_pct;
  if (Math.abs(diff) < 0.005) return <span className="text-slate-500">=</span>;
  const up = diff > 0;
  return (
    <span className="font-bold" style={{ color: up ? TREND_COLORS.good : TREND_COLORS.bad }}>
      {up ? '↑' : '↓'} {Math.abs(diff * 100).toFixed(1)}
    </span>
  );
}

function Tip({ x, y, children }) {
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs shadow-lg"
      style={{ left: `${((x - VIEW.x) / VIEW.w) * 100}%`, top: `${((y - VIEW.y) / VIEW.h) * 100 + 3}%` }}
    >
      {children}
    </div>
  );
}

// data: response of GET /players/:id/shots
export default function ShotChart({ data }) {
  const [mode, setMode] = useState('shots');
  const [hover, setHover] = useState(null);
  const shots = useMemo(() => data.shots.filter((s) => s.y <= HALF_COURT), [data]); // backcourt heaves stay in the zone table only
  const bins = useMemo(() => (mode === 'heat' ? binShots(shots) : []), [mode, shots]);
  const made = data.shots.filter((s) => s.made).length;
  const canHeat = data.shots.some((s) => s.lg != null);

  if (!data.shots.length) return <p className="text-sm text-slate-400">No shots recorded in {data.season}.</p>;

  const changeMode = (m) => { setMode(m); setHover(null); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-slate-400">
          {made}/{data.shots.length} FG · {pct(made / data.shots.length)}
        </span>
        <select
          value={mode}
          onChange={(e) => changeMode(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm"
          aria-label="Shot chart mode"
        >
          {MODES.map((m) => (
            <option key={m.key} value={m.key} disabled={m.key === 'heat' && !canHeat}>{m.label}</option>
          ))}
        </select>
      </div>

      {mode === 'shots' ? <ShotLegend /> : <HeatLegend />}

      <div className="relative">
        <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="w-full" role="img"
          aria-label={mode === 'shots'
            ? `Shot chart, ${data.season}: ${made} made of ${data.shots.length} attempts`
            : `Shot heatmap, ${data.season}: hexagons sized by share of attempts and colored by eFG+ against league average`}
          onMouseLeave={() => setHover(null)}>
          {mode === 'heat' && (
            <>
              {bins.map((b) => (
                <path key={`${b.cx},${b.cy}`} d={hexPath(b.cx, b.cy, hexSize(b.share))} fill={plusColor(b.plus)} />
              ))}
              <Court />
              {/* Hit targets: the full hex cell, so small hexes are still easy to hover. */}
              {bins.map((b) => (
                <path key={`h${b.cx},${b.cy}`} d={hexPath(b.cx, b.cy, HEX)} fill="transparent"
                  onMouseEnter={() => setHover({ ...b, x: b.cx, y: b.cy })} />
              ))}
              {hover && <path d={hexPath(hover.cx, hover.cy, HEX)} fill="none" stroke="#e2e8f0" strokeWidth={2} pointerEvents="none" />}
            </>
          )}
          {mode === 'shots' && (
            <>
              <Court />
              {shots.map((s, i) =>
                s.made ? (
                  <circle key={i} cx={s.x} cy={s.y} r={5} fill={MADE} fillOpacity={0.8} stroke="#0f172a" strokeWidth={1} />
                ) : (
                  <path key={i} d={`M ${s.x - 4} ${s.y - 4} L ${s.x + 4} ${s.y + 4} M ${s.x + 4} ${s.y - 4} L ${s.x - 4} ${s.y + 4}`}
                    stroke={MISSED} strokeWidth={1.5} strokeOpacity={0.7} />
                )
              )}
              {/* Invisible hit targets, larger than the marks, drawn on top. */}
              {shots.map((s, i) => (
                <circle key={`h${i}`} cx={s.x} cy={s.y} r={9} fill="transparent" onMouseEnter={() => setHover(s)} />
              ))}
              {hover && <circle cx={hover.x} cy={hover.y} r={8} fill="none" stroke="#e2e8f0" strokeWidth={2} pointerEvents="none" />}
            </>
          )}
        </svg>
        {hover && mode === 'shots' && (
          <Tip x={hover.x} y={hover.y}>
            <div className="font-semibold text-slate-100">{hover.made ? 'Made' : 'Missed'}{hover.dist != null && ` · ${hover.dist} ft`}</div>
            <div className="text-slate-300">{hover.type}</div>
            <div className="text-slate-400">{hover.zone}</div>
          </Tip>
        )}
        {hover && mode === 'heat' && (
          <Tip x={hover.x} y={hover.y}>
            <div className="font-semibold text-slate-100">eFG+ {hover.plus ?? '—'}</div>
            <div className="tabular-nums text-slate-300">{hover.fgm}/{hover.fga} FG · {pct(hover.share)} of attempts</div>
            <div className="tabular-nums text-slate-400">eFG {pct(hover.efg)} · league {pct(hover.lgEfg)}</div>
          </Tip>
        )}
      </div>

      {/* Zone breakdown: the numbers behind the chart (also its accessible table view). */}
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-slate-400">
            <th className="py-1 text-left font-semibold">Zone</th>
            <th className="py-1 text-right font-semibold">FG</th>
            <th className="py-1 text-right font-semibold">FG%</th>
            <th className="py-1 text-right font-semibold" title="Percentage points above or below league average">vs Lg</th>
          </tr>
        </thead>
        <tbody>
          {data.zones.map((z) => (
            <tr key={z.zone} className="border-t border-slate-800/70">
              <td className="py-1.5 text-slate-300">{z.zone}</td>
              <td className="py-1.5 text-right text-slate-400">{z.fgm}-{z.fga}</td>
              <td className="py-1.5 text-right font-semibold text-slate-100">{pct(z.fg_pct)}</td>
              <td className="py-1.5 text-right" title={`League ${pct(z.league_fg_pct)}`}>{vsLeague(z) ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
