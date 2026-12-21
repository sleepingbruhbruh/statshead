import { useEffect, useState } from 'react';
import StatFilter from './StatFilter.jsx';
import { ActiveFilters, FilterSelect, FilterToggle, Segmented, SortSelect } from '../layout/Filters.jsx';
import useAsync from '../../hooks/useAsync.js';
import { api } from '../../services/api.js';
import { FILTER_STATS } from '../../utils/format.js';

const POSITIONS = [
  { value: '', label: 'All' },
  { value: 'G', label: 'Guards' },
  { value: 'F', label: 'Forwards' },
  { value: 'C', label: 'Centers' },
];
const LIST_SORTS = [
  { value: '', label: 'Last name A–Z' },
  { value: 'name_desc', label: 'Last name Z–A' },
  { value: 'debut_desc', label: 'Newest debut' },
  { value: 'debut_asc', label: 'Oldest debut' },
];
const SCOPES = [{ value: 'current', label: 'Current' }, { value: 'all', label: 'All time' }];
// Values are NBA.com award names (see nba-service/app/players.py).
const AWARDS = [
  { value: '', label: 'Any accolades' },
  { value: 'Hall of Fame Inductee', label: 'Hall of Fame' },
  { value: 'NBA Champion', label: 'NBA Champion' },
  { value: 'NBA Most Valuable Player', label: 'MVP' },
  { value: 'NBA Finals Most Valuable Player', label: 'Finals MVP' },
  { value: 'NBA Defensive Player of the Year', label: 'Defensive Player of the Year' },
  { value: 'NBA Rookie of the Year', label: 'Rookie of the Year' },
  { value: 'NBA Sixth Man of the Year', label: 'Sixth Man of the Year' },
  { value: 'NBA Most Improved Player', label: 'Most Improved Player' },
  { value: 'NBA Clutch Player of the Year', label: 'Clutch Player of the Year' },
  { value: 'All-NBA', label: 'All-NBA' },
  { value: 'All-Defensive Team', label: 'All-Defensive' },
  { value: 'NBA All-Star', label: 'All-Star' },
  { value: 'NBA All-Star Most Valuable Player', label: 'All-Star Game MVP' },
  { value: 'Conference Finals Most Valuable Player', label: 'Conference Finals MVP' },
  { value: 'NBA Cup Most Valuable Player', label: 'NBA Cup MVP' },
  { value: 'All-Rookie Team', label: 'All-Rookie' },
  { value: 'Olympic Gold Medal', label: 'Olympic gold' },
];
const stepBtn = 'flex size-6 items-center justify-center rounded-full text-base leading-none text-brand-400 transition-colors hover:bg-brand-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-brand-400';
const awardLabel = (v) => AWARDS.find((o) => o.value === v)?.label || v;

// The site's player filtering, in one place: Current / All time, position, team, accolades (each won at least N times),
// a sorter and the per-game stat filter. Used by the player list, the compare picker and the full leaders table.
//
// Tags (scope, position, team, accolades) apply as soon as they change. The stat filter only runs when Search is pressed,
// and it is searched within the current tags.
//   defaultScope  the scope that counts as "no filter" ('all' on the leaders table, which lists every player of a season)
//   showScope     the Current / All time switch; off where every player is always included (it stays at defaultScope)
//   showSort      the sorter; off where the table sorts itself
//   season, statLimit  passed to the stat filter (see StatFilter)
//   onChange      called whenever a tag or the sorter changes, e.g. to go back to page 1
// Returns the current values, the stat results (statData / statRows, sorted), and two pieces of UI to place:
// `bar` (all the controls) and `panel` (the stat filter form, when open).
export default function usePlayerFilters({ withStatFilter = false, defaultScope = 'current', showScope = true, showSort = true, season, statLimit, onChange, readUrl = false } = {}) {
  // With readUrl, a link like /players?award=NBA Champion&min=2 opens with that accolade already filtered (all-time players).
  const [initial] = useState(() => {
    if (!readUrl) return null;
    const q = new URLSearchParams(window.location.search);
    const award = q.get('award');
    return award ? { award, min: Math.max(1, Math.floor(Number(q.get('min'))) || 1) } : null;
  });
  const [scope, setScopeRaw] = useState(initial ? 'all' : defaultScope);
  const [position, setPositionRaw] = useState('');
  const [team, setTeamRaw] = useState('');
  const [awards, setAwards] = useState(initial ? [initial] : []); // [{ award, min }]: every one must have been won at least min times
  const [sort, setSortRaw] = useState('');
  const [statSort, setStatSort] = useState(''); // '', 'name' or 'stat:direction', e.g. 'pts:desc'
  const [statOpen, setStatOpen] = useState(false);
  const [statData, setStatData] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false); // small screens only
  const statActive = !!statData;
  const changed = () => onChange?.();

  const wins = (a) => Math.max(1, Math.floor(Number(a.min)) || 1);
  const awardList = awards.map((a) => ({ award: a.award, min: wins(a) }));
  const awardsParam = awardList.map((a) => `${a.award}:${a.min}`).join(',');
  const teams = useAsync(() => api.getTeams(), []);
  const teamOptions = [...(teams.data || [])].sort((a, b) => a.name.localeCompare(b.name));
  const teamName = teamOptions.find((t) => t.abbreviation === team)?.name || team;

  const setScope = (v) => { setScopeRaw(v); changed(); };
  const setPosition = (v) => { setPositionRaw(v); changed(); };
  const setTeam = (v) => { setTeamRaw(v); changed(); };
  const setSort = (v) => { setSortRaw(v); changed(); };
  const addAward = (v) => { if (v) { setAwards((as) => [...as, { award: v, min: 1 }]); changed(); } };
  const changeMin = (i, v) => { setAwards((as) => as.map((a, j) => (j === i ? { ...a, min: v } : a))); changed(); };
  const removeAward = (i) => { setAwards((as) => as.filter((_, j) => j !== i)); changed(); };
  const reset = () => { setScopeRaw(defaultScope); setPositionRaw(''); setTeamRaw(''); setAwards([]); setStatOpen(false); changed(); };

  // Stat matches come back best-first for the first condition; the sorter reorders them here, so no new search is needed.
  const statStats = [...new Set((statData?.conditions || []).map((c) => c.stat))];
  const statLabel = (k) => FILTER_STATS.find((x) => x.key === k)?.label || k;
  const [sortStat, sortDir] = statSort.split(':');
  const statRows = statData ? [...statData.rows] : null;
  if (statRows && statSort === 'name') statRows.sort((a, b) => a.name.split(' ').at(-1).localeCompare(b.name.split(' ').at(-1)) || a.name.localeCompare(b.name));
  else if (statRows && sortStat) statRows.sort((a, b) => (sortDir === 'asc' ? 1 : -1) * ((a[sortStat] ?? -Infinity) - (b[sortStat] ?? -Infinity)));
  // Leaving stat results also forgets their sort, since the stats it named are gone.
  useEffect(() => { if (!statActive) setStatSort(''); }, [statActive]);

  // Tags can change while stat results show; the results update when Search is pressed again (StatFilter flags them as out of date).
  const active = [
    scope !== defaultScope && { key: 'scope', label: scope === 'all' ? 'All time' : 'Current', onRemove: () => setScope(defaultScope) },
    position && { key: 'pos', label: POSITIONS.find((o) => o.value === position).label, onRemove: () => setPosition('') },
    team && { key: 'team', label: teamName, onRemove: () => setTeam('') },
  ].filter(Boolean);
  const count = active.length + awards.length;
  const tagFilters = { scope, ...(position && { position }), ...(team && { team }), ...(awardList.length && { awards: awardList }) };

  const bar = (
    <div className="mb-4 space-y-3">
      <button
        type="button"
        onClick={() => setFiltersOpen((o) => !o)}
        aria-expanded={filtersOpen}
        className="rounded-lg border border-white/10 px-3 py-1.5 text-sm font-semibold text-slate-200 sm:hidden"
      >
        Filters{count ? ` (${count})` : ''}
      </button>
      <div className={`${filtersOpen ? 'flex' : 'hidden'} flex-wrap items-center gap-2 sm:flex`}>
        {showScope && <Segmented label="Players to show" options={SCOPES} value={scope} onChange={setScope} defaultValue={defaultScope} />}
        <Segmented label="Position" options={POSITIONS} value={position} onChange={setPosition} />
        <FilterSelect label="Team" value={team} onChange={setTeam}>
          <option value="">All teams</option>
          {teamOptions.map((t) => <option key={t.id} value={t.abbreviation}>{t.name}</option>)}
        </FilterSelect>
        <FilterSelect label="Add accolade" value="" onChange={addAward}>
          <option value="">Add accolade</option>
          {AWARDS.filter((o) => o.value && !awards.some((a) => a.award === o.value)).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </FilterSelect>
        {showSort && (statActive ? (
          <SortSelect value={statSort} onChange={setStatSort}>
            <option value="">Best match</option>
            <option value="name">Last name A–Z</option>
            {statStats.flatMap((k) => [
              <option key={`${k}:desc`} value={`${k}:desc`}>{statLabel(k)}: high to low</option>,
              <option key={`${k}:asc`} value={`${k}:asc`}>{statLabel(k)}: low to high</option>,
            ])}
          </SortSelect>
        ) : (
          <SortSelect value={sort} onChange={setSort}>
            {LIST_SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </SortSelect>
        ))}
        {withStatFilter && <FilterToggle open={statOpen} active={statActive} onClick={() => setStatOpen((o) => !o)} />}
      </div>
      {awards.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label="Accolades">
          {awards.map((a, i) => (
            <li
              key={a.award}
              title={`Won at least ${wins(a)} ${wins(a) === 1 ? 'time' : 'times'}`}
              className="flex items-center gap-1.5 rounded-full border border-brand-500/40 bg-brand-500/10 py-0.5 pl-3 pr-1 text-sm text-brand-300 focus-within:border-brand-400"
            >
              <span className="font-medium">{awardLabel(a.award)}</span>
              <span aria-hidden="true" className="-mr-0.5 text-brand-400">×</span>
              <span className="flex items-center rounded-full bg-slate-950/60">
                <button
                  type="button" onClick={() => changeMin(i, Math.max(1, wins(a) - 1))} disabled={wins(a) <= 1}
                  className={stepBtn} aria-label={`Fewer times: ${awardLabel(a.award)}`}
                ><span aria-hidden="true">−</span></button>
                <input
                  type="number" min="1" max="99" inputMode="numeric" autoComplete="off" name={`award-min-${i}`}
                  value={a.min} onChange={(e) => changeMin(i, e.target.value)}
                  onBlur={() => changeMin(i, wins(a))}
                  aria-label={`Times won: ${awardLabel(a.award)}`}
                  className="w-8 bg-transparent text-center text-sm font-semibold tabular-nums text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button" onClick={() => changeMin(i, Math.min(99, wins(a) + 1))} disabled={wins(a) >= 99}
                  className={stepBtn} aria-label={`More times: ${awardLabel(a.award)}`}
                ><span aria-hidden="true">+</span></button>
              </span>
              <button
                type="button" onClick={() => removeAward(i)}
                className="flex size-6 items-center justify-center rounded-full text-brand-400 hover:bg-slate-800 hover:text-white"
                aria-label={`Remove accolade: ${awardLabel(a.award)}`}
              >
                <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ActiveFilters items={active} onReset={reset} total={count} />
    </div>
  );

  const panel = withStatFilter && statOpen ? (
    <div className="mb-4">
      <StatFilter showTable={false} onResults={setStatData} filters={tagFilters} season={season} limit={statLimit} />
    </div>
  ) : null;

  return {
    scope, position, team, awardList, awardsParam, sort, tagFilters,
    // true when a tag differs from "show everyone": the list or table has to be narrowed
    tagsActive: count > 0,
    statData, statActive, statRows, bar, panel,
  };
}
