import { Link } from 'react-router-dom';
import TeamLogo from '../team/TeamLogo.jsx';
import { formatStat } from '../../utils/format.js';

// The ranked team list shown on the leaders page when "Teams" is selected.
export default function TeamLeaderList({ rows, stat, perMode }) {
  return (
    <ol className="divide-y divide-slate-800">
      {rows.map((r, i) => (
        <li key={r.id}>
          <Link to={`/teams/${r.id}`} className="group flex items-center gap-4 px-5 py-3 hover:bg-slate-800/50">
            <span className="w-5 text-sm text-slate-500">{i + 1}</span>
            <TeamLogo abbr={r.team} size="size-10" />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-slate-100 group-hover:text-brand-400">{r.name}</span>
              <span className="ml-2 text-xs tabular-nums text-slate-500">{r.w}-{r.l}</span>
            </span>
            <span className="text-sm font-semibold tabular-nums text-slate-100">{formatStat(stat, r[stat], perMode)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
