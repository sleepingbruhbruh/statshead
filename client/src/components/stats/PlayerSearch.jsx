import { useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import TeamLogo from '../team/TeamLogo.jsx';

// Debounced player search box. Calls onSelect(player) when a result is picked.
export default function PlayerSearch({ onSelect, placeholder = 'Search players…', clearOnSelect = false }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      api.searchPlayers(q.trim())
        .then((r) => { setResults(r); setError(null); setOpen(true); })
        .catch(setError);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const pick = (p) => {
    onSelect(p);
    setOpen(false);
    setQ(clearOnSelect ? '' : p.name);
  };

  return (
    <div className="relative">
      <input
        type="search"
        name="player-search"
        aria-label={placeholder.replace(/…$/, '')}
        autoComplete="off"
        spellCheck={false}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-white/10 bg-slate-950 px-4 py-2.5 text-sm transition-colors"
      />
      {error && <p className="mt-1 text-xs text-red-400">⚠ {error.message}</p>}
      {open && (
        <ul aria-live="polite" className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-white/10 bg-slate-900 shadow-xl">
          {results.length === 0 && <li className="px-4 py-2 text-sm text-slate-400">No players found</li>}
          {results.map((p) => (
            <li key={p.id}>
              <button
                onMouseDown={() => pick(p)}
                className="flex w-full justify-between px-4 py-2 text-left text-sm transition-colors hover:bg-slate-800 focus-visible:bg-slate-800"
              >
                <span>{p.name}</span>
                {p.is_active === false
                  ? <span className="text-slate-500">No team</span>
                  : <span className="inline-flex items-center gap-1.5 text-slate-500"><TeamLogo abbr={p.team} size="size-4" />{p.team}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
