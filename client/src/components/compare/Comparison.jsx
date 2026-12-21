import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import useAsync from '../../hooks/useAsync.js';
import { Status } from '../layout/Page.jsx';
import { Section } from '../layout/Controls.jsx';
import PlayerHeadshot from '../player/PlayerHeadshot.jsx';
import CareerTrends from '../player/CareerTrends.jsx';
import TeamLogo from '../team/TeamLogo.jsx';
import CompareRadar from './CompareRadar.jsx';

// players: [{ id, name, color, team?, is_active? }]
export function Avatar({ p, className = 'size-8' }) {
  return (
    <span className={`flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-gradient-to-b from-brand-600/40 to-slate-800 ${className}`}>
      <PlayerHeadshot id={p.id} name={p.name} className="h-full w-full object-cover object-top" />
    </span>
  );
}

export default function Comparison({ players, stats, height }) {
  const ids = players.map((p) => p.id);
  const key = ids.join(',');
  const careers = useAsync(() => Promise.all(ids.map((id) => api.getPlayerCareer(id))), [key]);
  const seasons = careers.data?.map((c) => c.seasons || []);


  return (
    <div className="space-y-10">
      <div className={`grid gap-3 sm:grid-cols-2 ${players.length > 2 ? 'lg:grid-cols-4' : ''}`}>
        {players.map((p) => (
          <Link
            key={p.id}
            to={`/players/${p.id}`}
            className="flex items-center gap-3 rounded-xl border border-white/[0.08] border-l-4 bg-slate-900 p-3 hover:border-slate-600"
            style={{ borderLeftColor: p.color }}
          >
            <Avatar p={p} className="size-12" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                {p.is_active === false ? 'No team' : <><TeamLogo abbr={p.team} size="size-4" />{p.team}</>}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <Section title="Career trends">
        <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
          <Status {...careers} />
          {seasons && <CareerTrends players={players} careers={seasons} initialStats={stats} height={height} />}
        </div>
      </Section>

      <Section title="Season profile">
        <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
          <Status {...careers} />
          {seasons && <CompareRadar players={players} careers={seasons} />}
        </div>
      </Section>

    </div>
  );
}

