import { Pager } from '../layout/Controls.jsx';
import Matchup from '../team/Matchup.jsx';
import { fmt } from '../../utils/format.js';

const GAMES_PER_PAGE = 10;

export default function GameLog({ games, page, onPage }) {
  if (!games.length) return <p className="text-sm text-slate-400">No games this season.</p>;
  const pages = Math.ceil(games.length / GAMES_PER_PAGE);
  const shown = games.slice(page * GAMES_PER_PAGE, (page + 1) * GAMES_PER_PAGE);
  const ma = (m, a) => (m == null ? '—' : `${m}-${a}`);
  const head = ['Date', 'Matchup', 'W/L', 'MIN', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG', '3P', 'FT', '+/-'];
  return (
    <div className="space-y-3">
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full whitespace-nowrap text-sm tabular-nums">
        <thead>
          <tr className="bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-300">
            {head.map((h, i) => <th key={h} className={`px-3 py-2.5 ${i < 3 ? 'text-left' : 'text-right'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody className="bg-slate-900">
          {shown.map((g) => (
            <tr key={g.game_id ?? g.date} className="border-t border-slate-800/70 hover:bg-slate-800/40">
              <td className="px-3 py-2">{g.date}</td>
              <td className="px-3 py-2 text-slate-300"><Matchup text={g.matchup} /></td>
              <td className={`px-3 py-2 font-semibold ${g.result === 'W' ? 'text-slate-100' : 'text-slate-500'}`}>{g.result ?? '—'}</td>
              <td className="px-3 py-2 text-right">{fmt(g.min, 0)}</td>
              <td className="px-3 py-2 text-right font-semibold">{fmt(g.pts, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.reb, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.ast, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.stl, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.blk, 0)}</td>
              <td className="px-3 py-2 text-right">{ma(g.fgm, g.fga)}</td>
              <td className="px-3 py-2 text-right">{ma(g.fg3m, g.fg3a)}</td>
              <td className="px-3 py-2 text-right">{ma(g.ftm, g.fta)}</td>
              <td className="px-3 py-2 text-right">{g.plus_minus == null ? '—' : g.plus_minus > 0 ? `+${g.plus_minus}` : g.plus_minus}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {pages > 1 && <Pager page={page} perPage={GAMES_PER_PAGE} total={games.length} onChange={onPage} />}
    </div>
  );
}
