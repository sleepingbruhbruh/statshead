import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Page, { Card } from '../components/layout/Page.jsx';
import StatsTable from '../components/stats/StatsTable.jsx';
import { FILTER_STATS, STAT_COLUMNS, fmt, pct, recentSeasons, timeAgo } from '../utils/format.js';
import TeamLogo from '../components/team/TeamLogo.jsx';

const SEASONS = recentSeasons(5);
const OPS = [['gte', '≥'], ['gt', '>'], ['lte', '≤'], ['lt', '<'], ['eq', '=']];
const field = 'rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm';
const statInfo = (key) => FILTER_STATS.find((s) => s.key === key);

// Percent stats are typed as 40 (%) in the form and sent as 0.40, the fraction the API uses.
const toApi = (c) => ({ stat: c.stat, op: c.op, value: statInfo(c.stat)?.percent ? Number(c.value) / 100 : Number(c.value) });

export default function QueryPage() {
  const [conditions, setConditions] = useState([
    { stat: 'pts', op: 'gte', value: '25' },
    { stat: 'reb', op: 'gte', value: '5' },
    { stat: 'ast', op: 'gte', value: '5' },
  ]);
  const [season, setSeason] = useState(SEASONS[0]);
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
        conditions: conditions.map(toApi), season, limit: 50,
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
  const valid = conditions.length > 0 && conditions.every((c) => c.value !== '' && !Number.isNaN(Number(c.value)));

  return (
    <Page title="Stat filter" subtitle="Find every player who meets all of your per-game conditions.">
      <Card>
        <form onSubmit={run} className="space-y-3">
          {conditions.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <select value={c.stat} onChange={update(i, 'stat')} className={field}>
                {FILTER_STATS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <select value={c.op} onChange={update(i, 'op')} className={field}>
                {OPS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
              <input
                type="number" step="any" value={c.value} onChange={update(i, 'value')}
                className={`${field} w-24`} aria-label="Value"
              />
              {statInfo(c.stat)?.percent && <span className="text-sm text-slate-400">%</span>}
              <button type="button" onClick={() => remove(i)} className="ml-1 text-slate-500 hover:text-red-400" aria-label="Remove condition">×</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {conditions.length < 8 && (
              <button type="button" onClick={add} className="text-sm text-brand-400 hover:underline">+ Add condition</button>
            )}
            <label className="ml-auto flex items-center gap-2 text-sm text-slate-400">
              Min games
              <input type="number" min="0" value={minGames} onChange={(e) => setMinGames(e.target.value)} className={`${field} w-20`} />
            </label>
            <select value={season} onChange={(e) => setSeason(e.target.value)} className={field}>
              {SEASONS.map((s) => <option key={s}>{s}</option>)}
            </select>
            <button
              disabled={!valid || loading}
              className="rounded-lg bg-brand-500 px-4 py-1.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </form>
      </Card>

      {error && <p className="text-sm text-red-400">⚠ {error.message}</p>}
      {data && (
        <Card
          title={`${data.total} player${data.total === 1 ? '' : 's'} · ${data.season}`}
          right={data.lastUpdated && <span className="text-xs text-slate-500">Updated {timeAgo(data.lastUpdated)}</span>}
        >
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
        </Card>
      )}
    </Page>
  );
}
