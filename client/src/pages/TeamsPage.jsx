import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import Page, { Status } from '../components/layout/Page.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';

// Directory of all 30 teams; each links to its own page (/teams/:id).
export default function TeamsPage() {
  const teams = useAsync(() => api.getTeams(), []);
  const list = [...(teams.data || [])].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Page title="Teams" subtitle="Pick a team for its roster, team stats, game logs and rating trends, season by season.">
      <Status {...teams} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {list.map((team) => (
          <li key={team.id}>
            <Link
              to={`/teams/${team.id}`}
              className="flex h-full flex-col items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 text-center transition hover:border-brand-500 hover:bg-slate-800/60"
            >
              <TeamLogo abbr={team.abbreviation} size="size-16" />
              <span>
                <span className="block text-xs uppercase tracking-wide text-slate-400">{team.city}</span>
                <span className="block font-bold">{team.nickname}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
