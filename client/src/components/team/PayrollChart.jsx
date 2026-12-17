// A team's payroll as one horizontal bar split into players (largest first), measured against the
// league's salary floor, cap, tax line and aprons, with a ranked list underneath as the table view.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PlayerHeadshot from '../player/PlayerHeadshot.jsx';
import { money, moneyShort } from '../../utils/format.js';

// Two brand oranges, alternated so neighbouring blocks stay distinct; both carry near-black text.
const FILLS = ['#f97316', '#fdba74'];
const fillOf = (i) => FILLS[i % 2];

const LINES = [
  { key: 'minimum', label: 'Floor', full: 'Salary floor', row: 'top' },
  { key: 'cap', label: 'Cap', full: 'Salary cap', row: 'bottom' },
  { key: 'tax', label: 'Tax', full: 'Luxury tax', row: 'top' },
  { key: 'first_apron', label: '1st apron', full: 'First apron', row: 'bottom' },
  { key: 'second_apron', label: '2nd apron', full: 'Second apron', row: 'top' },
];

// Where the payroll sits, from the highest threshold down.
function standing(total, cap) {
  if (!cap) return null;
  const above = [
    ['second_apron', 'above the second apron'], ['first_apron', 'above the first apron'],
    ['tax', 'over the luxury tax'], ['cap', 'over the cap'],
  ].find(([key]) => cap[key] != null && total >= cap[key]);
  if (above) return `${moneyShort(total - cap[above[0]])} ${above[1]}`;
  if (cap.minimum != null && total < cap.minimum) return `${moneyShort(cap.minimum - total)} below the salary floor`;
  return `${moneyShort(cap.cap - total)} under the cap`;
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function Segment({ p, i, left, width, px, total, active, onHover }) {
  const share = p.salary / total;
  const label = `${p.name}: ${money(p.salary)}, ${(share * 100).toFixed(1)}% of payroll`;
  const body = (
    <>
      {px >= 150 && (
        <PlayerHeadshot id={p.id} name={p.name} className="h-14 w-[76px] shrink-0 self-end object-contain object-bottom" />
      )}
      {px >= 56 && (
        <span className="min-w-0 py-2 pr-2 leading-tight">
          {px >= 110 && <span className="block truncate text-sm font-bold">{px >= 220 ? p.name : p.name.split(' ').slice(-1)[0]}</span>}
          <span className="block truncate text-xs font-semibold tabular-nums">{moneyShort(p.salary)}</span>
        </span>
      )}
    </>
  );
  const cls = `absolute inset-y-0 flex items-center gap-1 overflow-hidden rounded text-slate-950 outline-none transition-opacity
    focus-visible:ring-2 focus-visible:ring-white ${px >= 56 ? 'pl-2' : ''} ${active != null && active !== i ? 'opacity-45' : ''}
    ${active === i ? 'ring-2 ring-white' : ''}`;
  const style = { left: `${left}%`, width: `calc(${width}% - 2px)`, background: fillOf(i) };
  const events = { onMouseEnter: () => onHover(i), onMouseLeave: () => onHover(null), onFocus: () => onHover(i), onBlur: () => onHover(null) };
  return p.id ? (
    <Link to={`/players/${p.id}`} className={cls} style={style} aria-label={label} {...events}>{body}</Link>
  ) : (
    <div className={cls} style={style} aria-label={label} tabIndex={0} {...events}>{body}</div>
  );
}

export default function PayrollChart({ data }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const { players, total, cap } = data;
  const lines = cap ? LINES.filter((l) => cap[l.key] != null) : [];
  const max = Math.max(total, ...lines.map((l) => cap[l.key])) * 1.04;
  const pctOf = (v) => (v / max) * 100;
  // Payrolls run from about $5M (1980s) to $200M+, so pick the step that gives at most about 7 ticks.
  const tickStep = [1e6, 2e6, 5e6, 10e6, 25e6, 50e6].find((step) => max / step <= 7) ?? 100e6;
  const ticks = Array.from({ length: Math.floor(max / tickStep) + 1 }, (_, i) => i * tickStep);

  let run = 0;
  const segments = players.map((p) => {
    const left = pctOf(run);
    run += p.salary;
    return { p, left, width: pctOf(p.salary) };
  });
  const hovered = active != null ? players[active] : null;

  const lineLabel = (l) => (
    <div
      key={l.key}
      className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-slate-300"
      style={{ left: `${pctOf(cap[l.key])}%` }}
      title={`${l.full}: ${money(cap[l.key])}`}
    >
      {l.label}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <div>
          <div className="text-xs text-slate-400">Total payroll</div>
          <div className="text-3xl font-bold">{money(total)}</div>
        </div>
        {cap && <div className="text-sm text-slate-300">{standing(total, cap)}</div>}
      </div>

      <div ref={ref} className="relative pt-6 pb-12" role="img"
        aria-label={`Payroll ${money(total)} split across ${players.length} players${lines.map((l) => `; ${l.full.toLowerCase()} ${money(cap[l.key])}`).join('')}`}>
        {/* threshold labels, alternated above and below the bar so neighbours do not collide */}
        <div className="absolute inset-x-0 top-0 h-5">{lines.filter((l) => l.row === 'top').map(lineLabel)}</div>
        <div className="absolute inset-x-0 bottom-6 h-5">{lines.filter((l) => l.row === 'bottom').map(lineLabel)}</div>

        <div className="relative h-20" onMouseLeave={() => setActive(null)}>
          {segments.map(({ p, left, width: w }, i) => (
            <Segment key={`${p.id}-${p.name}`} p={p} i={i} left={left} width={w} px={(w / 100) * width - 2}
              total={total} active={active} onHover={setActive} />
          ))}
          {lines.map((l) => (
            <div key={l.key} className="pointer-events-none absolute -inset-y-1.5 border-l-2 border-dashed border-slate-300/80"
              style={{ left: `${pctOf(cap[l.key])}%` }} />
          ))}
          {hovered && (
            <div className="pointer-events-none absolute bottom-full z-10 mb-7 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs shadow-lg"
              style={{ left: `${Math.min(88, Math.max(12, segments[active].left + segments[active].width / 2))}%` }}>
              <div className="font-semibold text-slate-100">{hovered.name}</div>
              <div className="tabular-nums text-slate-300">{money(hovered.salary)} · {((hovered.salary / total) * 100).toFixed(1)}% of payroll</div>
            </div>
          )}
        </div>

        {/* axis */}
        <div className="absolute inset-x-0 bottom-0 h-4 border-t border-slate-800 text-[11px] tabular-nums text-slate-500">
          {ticks.map((t) => (
            <span key={t} className={`absolute top-1 ${t === 0 ? '' : '-translate-x-1/2'}`} style={{ left: `${pctOf(t)}%` }}>
              {t === 0 ? '$0' : moneyShort(t, 0)}
            </span>
          ))}
        </div>
      </div>

      {cap && (
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
          {lines.map((l) => (
            <div key={l.key}>
              <dt className="text-slate-500">{l.full}</dt>
              <dd className="font-semibold tabular-nums text-slate-200">{money(cap[l.key])}</dd>
            </div>
          ))}
        </dl>
      )}

      <ol className="gap-x-8 sm:columns-2">
        {players.map((p, i) => (
          <li key={`${p.id}-${p.name}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            className={`flex break-inside-avoid items-center gap-3 border-t border-slate-800/70 py-1.5 text-sm ${active === i ? 'bg-slate-800/40' : ''}`}>
            <span className="w-5 text-right text-xs tabular-nums text-slate-500">{i + 1}</span>
            <span className="size-3 shrink-0 rounded-sm" style={{ background: fillOf(i) }} />
            {p.id ? (
              <Link to={`/players/${p.id}`} className="min-w-0 flex-1 truncate font-medium hover:text-brand-400">{p.name}</Link>
            ) : (
              <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
            )}
            <span className="tabular-nums">{money(p.salary)}</span>
            <span className="w-12 text-right text-xs tabular-nums text-slate-500">{((p.salary / total) * 100).toFixed(1)}%</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
