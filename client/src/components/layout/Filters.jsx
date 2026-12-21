// Shared filter controls. One rule across the site: orange means "this filter is changing your results".
// A control sitting at its default stays neutral; set to anything else it turns orange and shows up as a chip.

const on = 'border-brand-500 bg-brand-500/10 text-brand-300';
const off = 'border-white/10 bg-slate-950 text-slate-200 hover:border-white/25';

// A few mutually exclusive choices shown side by side (scope, position). Use FilterSelect for long lists.
export function Segmented({ label, options, value, onChange, defaultValue = options[0].value, disabled = false }) {
  return (
    <div role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} className={`inline-flex rounded-lg border border-white/10 bg-slate-950 p-0.5 ${disabled ? 'opacity-50' : ''}`}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            disabled={disabled}
            className={`rounded-md px-3 py-1 text-sm transition-colors disabled:cursor-not-allowed ${
              selected
                ? value === defaultValue ? 'bg-slate-700 font-medium text-white' : 'bg-brand-500 font-semibold text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// A dropdown for a longer list. The first option is the "no filter" choice.
export function FilterSelect({ label, value, onChange, children, className = '', disabled = false }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      disabled={disabled}
      className={`rounded-lg border px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${value ? on : off} ${className}`}
    >
      {children}
    </select>
  );
}

// How the list is ordered. Not a filter, so it never turns orange or counts as one.
export function SortSelect({ value, onChange, children }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-400">
      Sort
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-white/10 bg-slate-950 px-3 py-1.5 text-sm text-slate-200 transition-colors hover:border-white/25"
      >
        {children}
      </select>
    </label>
  );
}

// The button that opens a stat-threshold panel. Orange while open or while it is filtering results.
export function FilterToggle({ open, active, onClick, children = 'Stat filter' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${open || active ? on : 'border-white/10 text-slate-300 hover:border-brand-500'}`}
    >
      {children}
    </button>
  );
}

// What is currently filtering the list. A chip with onRemove can be removed on its own; one without is locked in.
// total counts every active filter, including ones shown elsewhere, and decides when "Reset all" appears.
export function ActiveFilters({ items, onReset, total = items.length }) {
  if (!items.length && !(onReset && total > 1)) return null;
  const chip = 'flex items-center gap-1.5 rounded-full border border-brand-500/40 bg-brand-500/10 py-0.5 text-xs font-medium text-brand-300';
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {items.map((f) => (
        <li key={f.key}>
          {f.onRemove ? (
            <button
              type="button"
              onClick={f.onRemove}
              aria-label={`Remove filter: ${f.label}`}
              className={`${chip} group pl-3 pr-2 transition-colors hover:border-brand-400`}
            >
              {f.label}
              <span aria-hidden="true" className="text-sm leading-none text-brand-400 group-hover:text-white">×</span>
            </button>
          ) : (
            <span className={`${chip} px-3`}>{f.label}</span>
          )}
        </li>
      ))}
      {onReset && total > 1 && (
        <li>
          <button type="button" onClick={onReset} className="px-1 text-xs text-slate-400 underline-offset-2 hover:text-white hover:underline">
            Reset all
          </button>
        </li>
      )}
    </ul>
  );
}
