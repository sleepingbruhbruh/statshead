// Ranked lists in chat answers: league leaders, custom stat filters and the player directory.
import { Link } from 'react-router-dom';
import LeaderList from '../leaders/LeaderList.jsx';
import PlayerHeadshot from '../player/PlayerHeadshot.jsx';
import TeamLogo from '../team/TeamLogo.jsx';
import { LEADER_COLUMN_LABELS, LEADER_MODES, formatStat } from '../../utils/format.js';

const OPS = { gte: '≥', gt: '>', lte: '≤', lt: '<', eq: '=' };
const label = (stat) => LEADER_COLUMN_LABELS[stat] ?? stat.toUpperCase();

function Panel({ title, right, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <span>{title}</span>{right}
      </div>
      {children}
    </section>
  );
}

function Face({ id, name }) {
  return (
    <span className="flex size-10 shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800">
      <PlayerHeadshot id={id} name={name} className="h-full w-full object-cover object-top" />
    </span>
  );
}

export function LeadersBlock({ block: b }) {
  const mode = LEADER_MODES.find((m) => m.perMode === b.perMode && m.categories.some((c) => c.key === b.stat))
    ?? LEADER_MODES.find((m) => m.perMode === b.perMode) ?? LEADER_MODES[0];
  const category = mode.categories.find((c) => c.key === b.stat);
  return (
    <Panel
      title={`${category?.label ?? label(b.stat)} · ${b.perMode === 'Totals' ? 'Totals' : mode.key === 'advanced' ? 'Advanced' : 'Per game'} · ${b.season}`}
      right={<span>{category?.short ?? label(b.stat)}</span>}
    >
      <LeaderList rows={b.rows} stat={b.stat} perMode={b.perMode} />
      <Link
        to={`/leaders/full?mode=${mode.key}&stat=${b.stat}&season=${b.season}`}
        className="block border-t border-slate-800 px-5 py-3 text-center text-sm font-medium text-brand-400 hover:bg-slate-800/50 hover:text-brand-300"
      >
        View full leaders list{b.total ? ` (${b.total} players)` : ''} →
      </Link>
    </Panel>
  );
}

export function QueryBlock({ block: b }) {
  const stats = ['gp', 'pts', 'reb', 'ast', ...b.conditions.map((c) => c.stat)].filter((s, i, a) => a.indexOf(s) === i).slice(0, 8);
  const cond = b.conditions.map((c) => `${label(c.stat)} ${OPS[c.op]} ${formatStat(c.stat, c.value)}`).join(' · ');
  return (
    <Panel title={`${b.total} players · ${cond} · ${b.season}`}>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm tabular-nums">
          <thead>
            <tr className="bg-slate-800/60 text-xs font-semibold uppercase tracking-wide text-slate-300">
              <th className="px-4 py-2 text-left">Player</th>
              {stats.map((s) => <th key={s} className="px-3 py-2 text-right">{label(s)}</th>)}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-800/70 hover:bg-slate-800/40">
                <td className="px-4 py-2">
                  <Link to={`/players/${r.id}`} className="flex items-center gap-3 font-medium hover:text-brand-400">
                    <Face id={r.id} name={r.name} />
                    <span>{r.name}</span><TeamLogo abbr={r.team} size="size-4" />
                  </Link>
                </td>
                {stats.map((s) => <td key={s} className="px-3 py-2 text-right">{formatStat(s, r[s])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function PlayersBlock({ block: b }) {
  return (
    <Panel title={`${b.total.toLocaleString()} players${b.title ? ` · ${b.title}` : ''}`}>
      <ul className="grid divide-slate-800 sm:grid-cols-2">
        {b.rows.map((p) => (
          <li key={p.id}>
            <Link to={`/players/${p.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-800/50">
              <Face id={p.id} name={p.name} />
              <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
              {p.is_active && <TeamLogo abbr={p.team} size="size-5" />}
              <span className="text-xs text-slate-500">{p.positions?.join('-')}</span>
            </Link>
          </li>
        ))}
      </ul>
      {b.total > b.rows.length && <p className="border-t border-slate-800 px-5 py-2 text-xs text-slate-500">Showing {b.rows.length} of {b.total}.</p>}
    </Panel>
  );
}
