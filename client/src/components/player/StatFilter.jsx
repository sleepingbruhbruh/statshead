import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import StatsTable from '../stats/StatsTable.jsx';
import { FILTER_STATS, STAT_COLUMNS, fmt, pct, recentSeasons, timeAgo } from '../../utils/format.js';
import TeamLogo from '../team/TeamLogo.jsx';

const SEASONS = recentSeasons(5);
const OPS = [['gte', '≥'], ['gt', '>'], ['lte', '≤'], ['lt', '<'], ['eq', '=']];
const field = 'rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-sm';
const bare = 'appearance-none bg-transparent px-2 py-1 text-sm outline-none';
const statInfo = (key) => FILTER_STATS.find((s) => s.key === key);

// Percent stats are typed as 40 (%) in the form and sent as 0.40, the fraction the API uses.
const toApi = (c) => ({ stat: c.stat, op: c.op, value: statInfo(c.stat)?.percent ? Number(c.value) / 100 : Number(c.value) });

// Stat thresholds ("25+ points and 5+ assists") for the player filter area.
// onActive(true) tells the parent that results are showing, so it can hide its own list.
// onResults(data | null) hands the matches to the parent; showTable = false lets the parent draw them itself.
// filters: optional { scope, position, team, award } sent with the query, so only players with those tags are searched.
// season: when given, the search uses it and the form hides its own season picker (the page owns the season).
// limit: most players to return (the API allows up to 500).
export default function StatFilter({ onActive, onResults, showTable = true, filters, season: fixedSeason, limit = 100 }) {
  const [conditions, setConditions] = useState([
    { stat: 'pts', op: 'gte', value: '25' },
    { stat: 'reb', op: 'gte', value: '5' },
    { stat: 'ast', op: 'gte', value: '5' },
  ]);
  const [chosenSeason, setSeason] = useState(SEASONS[0]);
  const season = fixedSeason ?? chosenSeason;
  const [minGames, setMinGames] = useState('10');
  const [state, setState] = useState({ data: null, loading: false, error: null });

  const update = (i, k) => (e) =>
    setConditions((cs) => cs.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)));
  const remove = (i) => setConditions((cs) => cs.filter((_, j) => j !== i));
  const add = () => setConditions((cs) => [...cs, { stat: 'stl', op: 'gte', value: '1' }]);

  const run = async (e) => {
    e.preventDefault();
    setState({ data: null, loading: true, error: null });
    try {
      const data = await api.queryPlayers({
        conditions: conditions.map(toApi), season, limit, ...filters,
        ...(minGames !== '' ? { minGames: Number(minGames) } : {}),
      });
      setState({ data, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error });
    }
  };

  // Show the filtered stats as extra columns when they are not already in the table.
  const extraColumns = [...new Set(conditions.map((c) => c.stat))]
    .filter((k) => !STAT_COLUMNS.some((c) => c.key === k))
    .map((k) => ({ key: k, label: statInfo(k)?.label || k, format: statInfo(k)?.percent ? pct : (v) => fmt(v) }));

  const { data, loading, error } = state;
  useEffect(() => { onActive?.(!!data); onResults?.(data); }, [data, onActive, onResults]);
  // If the panel closes while results show, hand the list back to the parent.
  useEffect(() => () => { onActive?.(false); onResults?.(null); }, [onActive, onResults]);
  const clear = () => setState({ data: null, loading: false, error: null });
  const valid = conditions.length > 0 && conditions.every((c) => c.value !== '' && !Number.isNaN(Number(c.value)));

  // Edits after a search leave the results as they were until Search is pressed again.
  const signature = JSON.stringify([conditions, season, minGames, filters]);
  const [ranWith, setRanWith] = useState(null);
  const stale = !!data && ranWith !== signature;

  return (
    <div className="space-y-4">
      <section aria-label="Stat filter" className="rounded-xl border border-white/10 bg-slate-900 p-4">
        <p className="mb-3 text-sm text-slate-400">Players who meet every condition, per game.</p>
        <form onSubmit={(e) => { setRanWith(signature); run(e); }} className="space-y-4">
          <ul className="flex flex-wrap items-center gap-2">
            {conditions.map((c, i) => (
              <li key={i} className="flex items-center rounded-full border border-white/10 bg-slate-950 py-0.5 pl-1 pr-1 focus-within:border-brand-500">
                <select value={c.stat} onChange={update(i, 'stat')} className={`${bare} font-semibold`} aria-label={`Condition ${i + 1} stat`} name="stat">
                  {FILTER_STATS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <select value={c.op} onChange={update(i, 'op')} className={`${bare} text-brand-400`} aria-label={`Condition ${i + 1} comparison`} name="op">
                  {OPS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
                <input
                  type="number" step="any" value={c.value} onChange={update(i, 'value')}
                  className="w-14 bg-transparent px-1 py-1 text-right text-sm tabular-nums outline-none"
                  aria-label={`Condition ${i + 1} value`} name="value" inputMode="decimal" autoComplete="off"
                />
                {statInfo(c.stat)?.percent && <span className="pr-1 text-sm text-slate-400">%</span>}
                <button
                  type="button" onClick={() => remove(i)}
                  className="flex size-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-800 hover:text-red-400"
                  aria-label={`Remove condition ${i + 1}`}
                ><span aria-hidden="true">×</span></button>
              </li>
            ))}
            {conditions.length < 8 && (
              <li>
                <button type="button" onClick={add} className="rounded-full border border-dashed border-white/20 px-3 py-1 text-sm text-slate-400 transition-colors hover:border-brand-500 hover:text-brand-300">
                  Add stat
                </button>
              </li>
            )}
          </ul>
          {conditions.length === 0 && <p className="text-sm text-slate-500">Add at least one stat to search.</p>}

          <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-3">
            {fixedSeason === undefined && (
              <select value={season} onChange={(e) => setSeason(e.target.value)} className={field} aria-label="Season" name="season">
                {SEASONS.map((s) => <option key={s}>{s}</option>)}
              </select>
            )}
            <label className="flex items-center gap-2 text-sm text-slate-400">
              Minimum games
              <input type="number" name="min-games" inputMode="numeric" autoComplete="off" min="0" value={minGames} onChange={(e) => setMinGames(e.target.value)} className={`${field} w-16 tabular-nums`} />
            </label>
            <div className="ml-auto flex items-center gap-3">
              {stale && <span className="text-xs text-brand-300">Changed. Search to update results.</span>}
              {data && (
                <button type="button" onClick={clear} className="text-sm text-slate-400 hover:text-white">Clear results</button>
              )}
              <button
                disabled={!valid || loading}
                className="rounded-lg bg-brand-500 px-5 py-1.5 text-sm font-bold text-slate-950 transition-colors hover:bg-brand-400 disabled:opacity-50"
              >
                {loading ? 'Searching…' : 'Search'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {error && <p role="alert" className="text-sm text-red-400"><span aria-hidden="true">⚠ </span>{error.message}</p>}
      {data && showTable && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-semibold text-slate-100">{data.total} player{data.total === 1 ? '' : 's'} · {data.season}</h3>
            {data.lastUpdated && <span className="text-xs text-slate-500">Updated {timeAgo(data.lastUpdated)}</span>}
          </div>
          <StatsTable
            rows={data.rows}
            columns={[...STAT_COLUMNS, ...extraColumns]}
            firstColumn={{
              label: 'Player',
              render: (r) => (
                <Link to={`/players/${r.id}`} className="hover:text-brand-400">
                  {r.name}{' '}
                  <span className="inline-flex items-center gap-1 align-middle text-slate-500"><TeamLogo abbr={r.team} size="size-4" />{r.team}</span>
                </Link>
              ),
            }}
          />
          {data.total > data.rows.length && (
            <p className="mt-3 text-xs text-slate-500">Showing the first {data.rows.length}.</p>
          )}
        </div>
      )}
    </div>
  );
}
