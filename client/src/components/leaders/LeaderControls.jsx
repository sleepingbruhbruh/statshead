import { useSearchParams } from 'react-router-dom';
import { LEADER_MODES, seasonsSince } from '../../utils/format.js';

export const SEASONS = seasonsSince(1996);

// Leaders state lives in the URL (?mode=totals&stat=pts&season=2025-26), so the full list opens
// with the same view and the back button returns to it.
export function useLeaderParams(allowedStats) {
  const [params, setParams] = useSearchParams();
  const mode = LEADER_MODES.find((m) => m.key === params.get('mode')) || LEADER_MODES[0];
  const allowed = allowedStats?.(mode) || mode.categories.map((c) => c.key);
  const stat = allowed.includes(params.get('stat')) ? params.get('stat') : mode.categories[0].key;
  const season = SEASONS.includes(params.get('season')) ? params.get('season') : SEASONS[0];

  const update = (changes) => {
    const next = { mode: mode.key, stat, season, ...changes };
    if (changes.mode && changes.mode !== mode.key && !changes.stat) {
      // New mode: keep the stat if the new mode has it, else take its first category.
      const m = LEADER_MODES.find((x) => x.key === changes.mode);
      const keys = allowedStats?.(m) || m.categories.map((c) => c.key);
      if (!keys.includes(stat)) next.stat = m.categories[0].key;
    }
    setParams(next, { replace: true });
  };
  return { mode, stat, season, update, query: `mode=${mode.key}&stat=${stat}&season=${season}` };
}

export function ModeTabs({ mode, onChange }) {
  return (
    <div role="tablist" aria-label="Stat type" className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
      {LEADER_MODES.map((m) => (
        <button
          key={m.key}
          role="tab"
          aria-selected={mode.key === m.key}
          onClick={() => onChange(m.key)}
          className={`rounded-md px-3 py-1 text-sm ${
            mode.key === m.key ? 'bg-slate-700 font-medium text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

export function SeasonSelect({ season, onChange }) {
  return (
    <select
      value={season}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Season"
      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm"
    >
      {SEASONS.map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}
