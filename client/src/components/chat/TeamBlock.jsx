// A team in a chat answer: the team page's header (logo, record, league rank) plus the requested sections
// (team stats, roster, salary breakdown, game log with rating trends).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import useAsync from '../../hooks/useAsync.js';
import { Status } from '../layout/Page.jsx';
import { Updated } from '../layout/Controls.jsx';
import TeamLogo from '../team/TeamLogo.jsx';
import TeamStats from '../team/TeamStats.jsx';
import Roster from '../team/Roster.jsx';
import PayrollChart from '../team/PayrollChart.jsx';
import TeamGameLog from '../team/TeamGameLog.jsx';
import RatingTrends from '../team/RatingTrends.jsx';
import { SubSection } from './PlayerBlock.jsx';
import { currentSeason, fmt, ordinal, pct, signed } from '../../utils/format.js';

const REGULAR = 'Regular Season';

function Header({ team, stats, season, seasonType }) {
  return (
    <div className="grid sm:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex h-36 items-center justify-center bg-gradient-to-b from-brand-600/40 to-slate-800 sm:h-auto">
        <TeamLogo abbr={team.abbreviation} size="size-28" className="drop-shadow-lg" />
      </div>
      <div className="space-y-3 p-5">
        <div>
          <Link to={`/teams/${team.id}?season=${season}`} className="text-2xl font-extrabold uppercase leading-tight tracking-wide hover:text-brand-400">{team.name}</Link>
          <p className="mt-1 text-sm text-slate-400">{season} {seasonType === REGULAR ? 'regular season' : 'playoffs'}</p>
        </div>
        {stats && (
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">Record</dt>
              <dd className="text-3xl font-bold tabular-nums">{stats.w ?? '—'}–{stats.l ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">Win %</dt>
              <dd className="text-xl font-semibold tabular-nums">{pct(stats.w_pct)}</dd>
              {stats.ranks?.w_pct && <dd className="text-xs text-slate-500">{ordinal(stats.ranks.w_pct)} of {stats.teams_in_league}</dd>}
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">Net rating</dt>
              <dd className="text-xl font-semibold tabular-nums">{signed(stats.net_rating)}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">Pace</dt>
              <dd className="text-xl font-semibold tabular-nums">{fmt(stats.pace)}</dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}

function RosterSection({ id, season, seasonType }) {
  const r = useAsync(() => api.getTeamRoster(id, season, seasonType), [id, season, seasonType]);
  return (
    <SubSection title={`Roster · ${season}`} right={<Updated at={r.data?.lastUpdated} />}>
      <Status {...r} />
      {r.data && <Roster players={r.data.players} isCurrent={season === currentSeason()} />}
    </SubSection>
  );
}

function PayrollSection({ id, season }) {
  const r = useAsync(() => api.getTeamPayroll(id, season), [id, season]);
  return (
    <SubSection title={`${season} salary breakdown`} right={<Updated at={r.data?.lastUpdated} />}>
      <Status {...r} />
      {r.data && (r.data.players.length ? <PayrollChart data={r.data} /> : (
        <p className="text-sm text-slate-400">
          No salary data for {season}.
          {r.data.seasonsCovered?.length > 0 && ` Salaries are available for ${r.data.seasonsCovered.at(-1)} to ${r.data.seasonsCovered[0]}.`}
        </p>
      ))}
    </SubSection>
  );
}

function GamesSection({ id, season, seasonType }) {
  const [page, setPage] = useState(0);
  const r = useAsync(() => api.getTeamGames(id, season, seasonType), [id, season, seasonType]);
  return (
    <>
      <SubSection title={`Game log · ${season}`} right={<Updated at={r.data?.lastUpdated} />}>
        <Status {...r} />
        {r.data && <TeamGameLog games={r.data.games} page={page} onPage={setPage} />}
      </SubSection>
      {r.data && r.data.games.filter((g) => g.off_rating != null).length > 1 && (
        <SubSection title="Rating trends"><RatingTrends games={r.data.games} /></SubSection>
      )}
    </>
  );
}

export default function TeamBlock({ block: b }) {
  const teams = useAsync(() => api.getTeams(), []);
  const season = b.season || currentSeason();
  const seasonType = b.seasonType || REGULAR;
  const stats = useAsync(() => api.getTeamStats(b.id, season, seasonType), [b.id, season, seasonType]);
  const team = teams.data?.find((t) => t.id === b.id);
  const onlyStats = !b.roster && !b.payroll && !b.games;

  if (!team) {
    return <div className="rounded-xl border border-slate-800 bg-slate-900 p-5"><Status {...teams} /></div>;
  }
  return (
    <article className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <Header team={team} stats={stats.data} season={season} seasonType={seasonType} />
      {onlyStats && (
        <SubSection title={`${season} team stats`} right={<Updated at={stats.data?.lastUpdated} />}>
          <Status {...stats} />
          {stats.data && <TeamStats t={stats.data} />}
        </SubSection>
      )}
      {b.roster && <RosterSection id={b.id} season={season} seasonType={seasonType} />}
      {b.payroll && <PayrollSection id={b.id} season={season} />}
      {b.games && <GamesSection id={b.id} season={season} seasonType={seasonType} />}
    </article>
  );
}
