import { useState } from 'react';
import { ActiveFilters, FilterSelect, FilterToggle, Segmented } from '../layout/Filters.jsx';
import { TEAM_FILTER_STATS } from '../../utils/format.js';

const CONFERENCES = [{ value: '', label: 'All' }, { value: 'East', label: 'East' }, { value: 'West', label: 'West' }];
// Seeds are by conference rank: the top six qualify directly, 7-10 play in.
const PICTURES = [
  { value: '', label: 'All' },
  { value: 'top6', label: 'Top 6' },
  { value: 'playin', label: 'Play-in' },
  { value: 'out', label: 'Outside' },
];
const PICTURE_LABELS = { top6: 'Top 6 seed', playin: 'Play-in (7–10)', out: 'Outside the top 10' };
const RECORDS = [{ value: '', label: 'All' }, { value: 'winning', label: 'Winning' }, { value: 'losing', label: 'Losing' }];
const OPS = [['gte', '≥'], ['gt', '>'], ['lte', '≤'], ['lt', '<'], ['eq', '=']];
const TEST = { gte: (a, b) => a >= b, gt: (a, b) => a > b, lte: (a, b) => a <= b, lt: (a, b) => a < b, eq: (a, b) => a === b };
const bare = 'appearance-none bg-transparent px-2 py-1 text-sm outline-none';
const statInfo = (key) => TEAM_FILTER_STATS.find((s) => s.key === key);

// Percent stats are typed as 55 (%) and compared as 0.55, the fraction the rows hold.
const toValue = (c) => (statInfo(c.stat)?.percent ? Number(c.value) / 100 : Number(c.value));
const valid = (c) => c.value !== '' && !Number.isNaN(Number(c.value));

// Filters for the full team stats page: conference, division, playoff picture, record and per-stat thresholds
// ("PPG ≥ 115 and Net rating > 3"). There are only 30 teams, so everything applies instantly in the browser.
// standings: the season's standings teams (conference, division, conf_rank per team id), or null while they load.
// Returns `test(row)` (does a team row pass?), `active` (count of filters on), and `bar` / `panel` UI to place.
export default function useTeamFilters(standings) {
  const [conference, setConference] = useState('');
  const [division, setDivision] = useState('');
  const [picture, setPicture] = useState('');
  const [record, setRecord] = useState('');
  const [conditions, setConditions] = useState([]);
  const [open, setOpen] = useState(false);

  const byId = new Map((standings || []).map((t) => [t.id, t]));
  const hasStandings = byId.size > 0;
  const divisions = [...new Set((standings || []).map((t) => t.division))].filter(Boolean).sort();
  const divisionsOf = (conf) => (standings || []).filter((t) => t.conference === conf).map((t) => t.division);
  const shownDivisions = divisions.filter((d) => !conference || divisionsOf(conference).includes(d));

  const live = conditions.filter(valid);
  const setConf = (v) => { setConference(v); if (v && division && !divisionsOf(v).includes(division)) setDivision(''); };
  const update = (i, k) => (e) => setConditions((cs) => cs.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)));
  const remove = (i) => setConditions((cs) => cs.filter((_, j) => j !== i));
  const add = () => setConditions((cs) => [...cs, { stat: cs.length ? 'net_rating' : 'w_pct', op: 'gte', value: cs.length ? '0' : '50' }]);
  const reset = () => { setConference(''); setDivision(''); setPicture(''); setRecord(''); setConditions([]); };

  const test = (row) => {
    const s = byId.get(row.id);
    if (conference && s?.conference !== conference) return false;
    if (division && s?.division !== division) return false;
    if (picture) {
      const seed = s?.conf_rank;
      if (!seed) return false;
      if (picture === 'top6' && seed > 6) return false;
      if (picture === 'playin' && (seed < 7 || seed > 10)) return false;
      if (picture === 'out' && seed <= 10) return false;
    }
    if (record === 'winning' && !(row.w_pct > 0.5)) return false;
    if (record === 'losing' && !(row.w_pct < 0.5)) return false;
    return live.every((c) => row[c.stat] != null && TEST[c.op](row[c.stat], toValue(c)));
  };

  const opLabel = (op) => OPS.find(([v]) => v === op)[1];
  const chips = [
    conference && { key: 'conf', label: `${conference}ern Conference`, onRemove: () => setConference('') },
    division && { key: 'div', label: `${division} Division`, onRemove: () => setDivision('') },
    picture && { key: 'pic', label: PICTURE_LABELS[picture], onRemove: () => setPicture('') },
    record && { key: 'rec', label: `${record === 'winning' ? 'Winning' : 'Losing'} record`, onRemove: () => setRecord('') },
    ...live.map((c) => ({
      key: `c${conditions.indexOf(c)}`,
      label: `${statInfo(c.stat).label} ${opLabel(c.op)} ${c.value}${statInfo(c.stat).percent ? '%' : ''}`,
      onRemove: () => remove(conditions.indexOf(c)),
    })),
  ].filter(Boolean);

  const bar = (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {hasStandings && (
          <>
            <Segmented label="Conference" options={CONFERENCES} value={conference} onChange={setConf} />
            <FilterSelect label="Division" value={division} onChange={setDivision}>
              <option value="">All divisions</option>
              {shownDivisions.map((d) => <option key={d} value={d}>{d}</option>)}
            </FilterSelect>
            <Segmented label="Playoff picture" options={PICTURES} value={picture} onChange={setPicture} />
          </>
        )}
        <Segmented label="Record" options={RECORDS} value={record} onChange={setRecord} />
        <FilterToggle open={open} active={live.length > 0} onClick={() => setOpen((o) => !o)} />
      </div>
      <ActiveFilters items={chips} onReset={reset} total={chips.length} />
    </div>
  );

  const panel = open ? (
    <section aria-label="Team stat filter" className="mb-4 rounded-xl border border-white/10 bg-slate-900 p-4">
      <p className="mb-3 text-sm text-slate-400">Teams that meet every condition. Percent stats are typed as a percentage, e.g. 55 for 55%.</p>
      <ul className="flex flex-wrap items-center gap-2">
        {conditions.map((c, i) => (
          <li key={i} className="flex items-center rounded-full border border-white/10 bg-slate-950 py-0.5 pl-1 pr-1 focus-within:border-brand-500">
            <select value={c.stat} onChange={update(i, 'stat')} className={`${bare} font-semibold`} aria-label={`Condition ${i + 1} stat`} name="stat">
              {TEAM_FILTER_STATS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select value={c.op} onChange={update(i, 'op')} className={`${bare} text-brand-400`} aria-label={`Condition ${i + 1} comparison`} name="op">
              {OPS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <input
              type="number" step="any" value={c.value} onChange={update(i, 'value')}
              className="w-16 bg-transparent px-1 py-1 text-right text-sm tabular-nums outline-none"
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
    </section>
  ) : null;

  return { test, active: chips.length, bar, panel };
}
