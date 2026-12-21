// Building blocks shared by the player and team pages.
import { timeAgo } from '../../utils/format.js';

export function Section({ title, right, children }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Chips({ items, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist">
      {items.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold  transition-colors ${
            value === t.key ? 'bg-brand-500 text-slate-950' : 'border border-white/10 text-slate-300 hover:border-brand-500 hover:text-white'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const Updated = ({ at }) => (at ? <span className="text-xs text-slate-500">Updated {timeAgo(at)}</span> : null);

export function SeasonSelect({ seasons, value, onChange, label = 'Season', className = '' }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm transition-colors hover:border-white/25 ${className}`}
      aria-label={label}
    >
      {seasons.map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}

// Page through a list of games; page 0 holds the newest.
export function Pager({ page, perPage, total, onChange }) {
  const pages = Math.ceil(total / perPage);
  const from = page * perPage + 1;
  const to = Math.min(total, from + perPage - 1);
  const btn = 'rounded-md border border-white/10 px-3 py-1.5 text-xs font-semibold  text-slate-300 transition-colors hover:border-brand-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/10';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="text-slate-400 tabular-nums">Games {from}–{to} of {total}</span>
      <div className="flex items-center gap-2">
        <button className={btn} onClick={() => onChange(0)} disabled={page === 0} aria-label="Latest games"><span aria-hidden="true">«</span></button>
        <button className={btn} onClick={() => onChange(page - 1)} disabled={page === 0} aria-label="Newer games"><span aria-hidden="true">‹</span></button>
        <span className="px-1 text-slate-300 tabular-nums">Page {page + 1} of {pages}</span>
        <button className={btn} onClick={() => onChange(page + 1)} disabled={page >= pages - 1} aria-label="Older games"><span aria-hidden="true">›</span></button>
        <button className={btn} onClick={() => onChange(pages - 1)} disabled={page >= pages - 1} aria-label="Earliest games"><span aria-hidden="true">»</span></button>
      </div>
    </div>
  );
}
