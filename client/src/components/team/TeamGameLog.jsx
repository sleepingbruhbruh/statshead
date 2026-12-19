import { Pager } from '../layout/Controls.jsx';
import Matchup from './Matchup.jsx';
import { fmt, signed } from '../../utils/format.js';

const GAMES_PER_PAGE = 15;

export default function TeamGameLog({ games, page, onPage }) {
  if (!games.length) return <p className="text-sm text-slate-400">No games this season.</p>;
  const shown = games.slice(page * GAMES_PER_PAGE, (page + 1) * GAMES_PER_PAGE);
  const ma = (m, a) => (m == null ? '—' : `${m}-${a}`);
  const head = ['Date', 'Matchup', 'Result', 'Record', 'REB', 'AST', 'STL', 'BLK', 'TOV', 'FG', '3P', 'FT', 'ORtg', 'DRtg', 'Net'];
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full whitespace-nowrap text-sm tabular-nums">
          <thead>
            <tr className="bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-300">
              {head.map((h, i) => <th key={h} className={`px-3 py-2.5 ${i < 4 ? 'text-left' : 'text-right'}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="bg-slate-900">
            {shown.map((g) => (
              <tr key={g.game_id ?? g.date} className="border-t border-slate-800/70 hover:bg-slate-800/40">
                <td className="px-3 py-2">{g.date}</td>
                <td className="px-3 py-2 text-slate-300"><Matchup text={g.matchup} /></td>
                <td className={`px-3 py-2 font-semibold ${g.result === 'W' ? 'text-slate-100' : 'text-slate-500'}`}>
                  {g.result ?? '—'} {g.pts ?? '—'}–{g.opp_pts ?? '—'}
                </td>
                <td className="px-3 py-2 text-slate-400">{g.record}</td>
                <td className="px-3 py-2 text-right">{fmt(g.reb, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.ast, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.stl, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.blk, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.tov, 0)}</td>
                <td className="px-3 py-2 text-right">{ma(g.fgm, g.fga)}</td>
                <td className="px-3 py-2 text-right">{ma(g.fg3m, g.fg3a)}</td>
                <td className="px-3 py-2 text-right">{ma(g.ftm, g.fta)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.off_rating)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.def_rating)}</td>
                <td className="px-3 py-2 text-right font-semibold">{signed(g.net_rating)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {games.length > GAMES_PER_PAGE && <Pager page={page} perPage={GAMES_PER_PAGE} total={games.length} onChange={onPage} />}
    </div>
  );
}
