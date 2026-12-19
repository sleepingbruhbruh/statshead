import { Link } from 'react-router-dom';
import TeamLogo from '../team/TeamLogo.jsx';
import PlayerHeadshot from '../player/PlayerHeadshot.jsx';
import { formatStat } from '../../utils/format.js';

function Headshot({ id, name }) {
  return (
    <div className="flex size-10 shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800">
      <PlayerHeadshot id={id} name={name} className="h-full w-full object-cover object-top" />
    </div>
  );
}

// The ranked list shown on the leaders page (and in chat answers).
export default function LeaderList({ rows, stat, perMode }) {
  return (
    <ol className="divide-y divide-slate-800">
            {rows.map((r, i) => (
              <li key={r.id}>
                <Link to={`/players/${r.id}`} className="group flex items-center gap-4 px-5 py-3 hover:bg-slate-800/50">
                  <span className="w-5 text-sm text-slate-500">{i + 1}</span>
                  <Headshot id={r.id} name={r.name} />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium text-slate-100 group-hover:text-brand-400">{r.name}</span>
                    <TeamLogo abbr={r.team} size="size-4" className="ml-1.5 align-[-2px]" />
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-slate-100">{formatStat(stat, r[stat], perMode)}</span>
                </Link>
              </li>
            ))}
          </ol>
  );
}
