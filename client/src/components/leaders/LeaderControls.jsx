import { useSearchParams } from 'react-router-dom';
import { LEADER_MODES as PLAYER_MODES, TEAM_LEADER_MODES, seasonsSince } from '../../utils/format.js';

export const SEASONS = seasonsSince(1996);

export const LEADER_TYPES = [{ key: 'players', label: 'Players' }, { key: 'teams', label: 'Teams' }];

// Leaders state lives in the URL (?type=teams&mode=totals&stat=pts&season=2025-26), so the full list opens
// with the same view and the back button returns to it. type is 'players' (the default) or 'teams'.
export function useLeaderParams(allowedStats) {
  const [params, setParams] = useSearchParams();
  const type = params.get('type') === 'teams' ? 'teams' : 'players';
  const LEADER_MODES = type === 'teams' ? TEAM_LEADER_MODES : PLAYER_MODES;
  const mode = LEADER_MODES.find((m) => m.key === params.get('mode')) || LEADER_MODES[0];
  const allowed = allowedStats?.(mode) || mode.categories.map((c) => c.key);
  const stat = allowed.includes(params.get('stat')) ? params.get('stat') : mode.categories[0].key;
  const season = SEASONS.includes(params.get('season')) ? params.get('season') : SEASONS[0];

  const update = (changes) => {
    const next = { type, mode: mode.key, stat, season, ...changes };
    if (changes.type && changes.type !== type) {
      // Players and teams have different stats: keep the mode and the stat only where the other side has them.
      const modes = changes.type === 'teams' ? TEAM_LEADER_MODES : PLAYER_MODES;
      const m = modes.find((x) => x.key === mode.key) || modes[0];
      next.mode = m.key;
      next.stat = m.categories.some((c) => c.key === stat) ? stat : m.categories[0].key;
    } else if (changes.mode && changes.mode !== mode.key && !changes.stat) {
      // New mode: keep the stat if the new mode has it, else take its first category.
      const m = LEADER_MODES.find((x) => x.key === changes.mode);
      const keys = allowedStats?.(m) || m.categories.map((c) => c.key);
      if (!keys.includes(stat)) next.stat = m.categories[0].key;
    }
    setParams(next, { replace: true });
  };
  return { type, mode, stat, season, update, query: `${type === 'teams' ? 'type=teams&' : ''}mode=${mode.key}&stat=${stat}&season=${season}` };
}

// Players or teams.
export function TypeTabs({ type, onChange }) {
  return (
    <div role="tablist" aria-label="Leaders of" className="inline-flex rounded-lg border border-white/10 bg-slate-900 p-0.5">
      {LEADER_TYPES.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={type === t.key}
          onClick={() => onChange(t.key)}
          className={`rounded-md px-3 py-1 text-sm ${
            type === t.key ? 'bg-brand-500 font-semibold text-slate-950' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function ModeTabs({ mode, onChange, modes = PLAYER_MODES }) {
  return (
    <div role="tablist" aria-label="Stat type" className="inline-flex rounded-lg border border-white/10 bg-slate-900 p-0.5">
      {modes.map((m) => (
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
      className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm"
    >
      {SEASONS.map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}
