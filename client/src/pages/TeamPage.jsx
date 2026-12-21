import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import { Status } from '../components/layout/Page.jsx';
import { Chips, SeasonSelect, Section, Updated } from '../components/layout/Controls.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import TeamStats from '../components/team/TeamStats.jsx';
import Roster from '../components/team/Roster.jsx';
import GameLog from '../components/team/TeamGameLog.jsx';
import RatingTrends from '../components/team/RatingTrends.jsx';
import PayrollChart from '../components/team/PayrollChart.jsx';
import { currentSeason, fmt, ordinal, pct, seasonsSince, signed } from '../utils/format.js';

const REGULAR = 'Regular Season';
const SEASON_TYPES = [
  { key: REGULAR, label: 'Regular season' },
  { key: 'Playoffs', label: 'Playoffs' },
];
// League-wide team stats (and so ranks) start in 1996-97.
const FIRST_SEASON_YEAR = 1996;

const isNoData = (error) => /no statistics|not found/i.test(error?.message || '');

// ---------- Team card (left column) ----------

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-[11px]  text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-semibold text-slate-100">{children ?? '—'}</dd>
    </div>
  );
}

function TeamCard({ team, stats, standing, division, coach, season, seasons, onSeason, seasonType, onSeasonType }) {
  return (
    <aside className="overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900">
      <div className="flex h-44 items-center justify-center bg-gradient-to-b from-brand-600/40 to-slate-800">
        <TeamLogo abbr={team?.abbreviation} size="size-32" className="drop-shadow-lg" />
      </div>
      <div className="space-y-5 p-5">
        <div>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight">{team?.name ?? 'Team'}</h1>
          {stats && (
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {stats.w ?? '—'}–{stats.l ?? '—'}
              <span className="ml-2 text-sm font-normal text-slate-400">{season}</span>
            </p>
          )}
          {stats && (standing || stats.ranks?.w_pct) && (
            <p className="mt-2 text-sm text-slate-300">
              {standing && (
                <Link to={`/standings?season=${season}&team=${team?.id}`} className="hover:text-brand-400 hover:underline">
                  {ordinal(standing.conf_rank)} in {standing.conference}
                </Link>
              )}
              {standing && stats.ranks?.w_pct && <span className="text-slate-500"> · </span>}
              {stats.ranks?.w_pct && <span>{ordinal(stats.ranks.w_pct)} in NBA</span>}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          <SeasonSelect seasons={seasons} value={season} onChange={onSeason} className="w-full" />
          <Chips items={SEASON_TYPES} value={seasonType} onChange={onSeasonType} />
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/[0.08] pt-4 text-sm">
          <Field label="Win %">{stats ? pct(stats.w_pct) : null}</Field>
          <Field label="Net rating">{stats ? signed(stats.net_rating) : null}</Field>
          <Field label="Pace">{stats ? fmt(stats.pace) : null}</Field>
          <Field label="Head coach">{coach}</Field>
          <Field label="Division">{division}</Field>
          <Field label="Founded">{team?.year_founded}</Field>
        </dl>

        <Link to="/teams" className="block text-sm text-brand-400 hover:underline">← All teams</Link>
      </div>
    </aside>
  );
}


// ---------- Page ----------

export default function TeamPage() {
  const { id } = useParams();
  // A link may open a given season and type, e.g. /teams/1610612747?season=2019-20&type=playoffs.
  const [searchParams] = useSearchParams();
  const linkedSeason = searchParams.get('season');
  const linkedType = searchParams.get('type') === 'playoffs' ? 'Playoffs' : REGULAR;
  const [seasonChoice, setSeasonChoice] = useState(linkedSeason);
  const [seasonType, setSeasonType] = useState(linkedType);
  const [logPage, setLogPage] = useState(0);

  const teams = useAsync(() => api.getTeams(), []);
  const team = teams.data?.find((t) => String(t.id) === id);
  const now = currentSeason();
  const seasons = seasonsSince(Math.max(FIRST_SEASON_YEAR, team?.year_founded ?? FIRST_SEASON_YEAR));
  // A linked season the team has no stats for (before 1996-97 or its founding) falls back to now.
  const season = seasonChoice && (!team || seasons.includes(seasonChoice)) ? seasonChoice : now;
  const isCurrent = season === now;
  const typeLabel = seasonType === REGULAR ? 'regular season' : 'playoffs';

  useEffect(() => { setSeasonChoice(linkedSeason); setSeasonType(linkedType); }, [id, linkedSeason, linkedType]);
  useEffect(() => { setLogPage(0); }, [id, season, seasonType]);

  const stats = useAsync(() => api.getTeamStats(id, season, seasonType), [id, season, seasonType]);
  const roster = useAsync(() => api.getTeamRoster(id, season, seasonType), [id, season, seasonType]);
  const games = useAsync(() => api.getTeamGames(id, season, seasonType), [id, season, seasonType]);
  // Conference rank comes from the regular-season standings.
  const standings = useAsync(() => api.getStandings(season), [season]);
  const teamStanding = standings.data?.teams?.find((t) => String(t.id) === id);
  const standing = seasonType === REGULAR ? teamStanding : null;
  const payroll = useAsync(() => api.getTeamPayroll(id, season), [id, season]);
  // Rating trends are for the current regular season; reuse the game log when it is that one.
  const trendGames = useAsync(
    () => (isCurrent && seasonType !== REGULAR ? api.getTeamGames(id, season, REGULAR) : Promise.resolve(null)),
    [id, isCurrent, seasonType]
  );
  const trend = isCurrent ? (seasonType === REGULAR ? games : trendGames) : null;

  const coach = roster.data?.coaches?.find((c) => c.type === 'Head Coach')?.name;
  const unknownTeam = teams.data && !team;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      {unknownTeam ? (
        <p className="text-sm text-slate-400">No team with id {id}. <Link to="/teams" className="text-brand-400 hover:underline">See all teams</Link></p>
      ) : (
      <div className="grid gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
        <div className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <Status loading={teams.loading} error={teams.error} />
          <TeamCard
            team={team} stats={stats.data} standing={standing} division={teamStanding?.division} coach={coach}
            season={season} seasons={seasons} onSeason={setSeasonChoice}
            seasonType={seasonType} onSeasonType={setSeasonType}
          />
        </div>

        <div className="min-w-0 space-y-10">
          <Section title={`${season} team stats`} right={<Updated at={stats.data?.lastUpdated} />}>
            {isNoData(stats.error) ? (
              <p className="text-sm text-slate-400">No {typeLabel} games in {season}.</p>
            ) : (
              <Status {...stats} />
            )}
            {stats.data && <TeamStats t={stats.data} />}
          </Section>

          <Section title="Roster" right={<Updated at={roster.data?.lastUpdated} />}>
            <Status {...roster} />
            {roster.data && <Roster players={roster.data.players} isCurrent={isCurrent} />}
          </Section>

          <Section title={`${season} salary breakdown`} right={<Updated at={payroll.data?.lastUpdated} />}>
            <Status {...payroll} />
            {payroll.data && (payroll.data.players.length ? (
              <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
                <PayrollChart data={payroll.data} />
                <p className="mt-4 text-xs text-slate-500">
                  Salaries from Basketball-Reference. A player traded during the season is listed with the team they
                  ended it with, at the full salary; waived players count against the team that still pays them.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                No salary data for {season}.
                {payroll.data.seasonsCovered?.length > 0 && ` Salaries are available for ${payroll.data.seasonsCovered.at(-1)} to ${payroll.data.seasonsCovered[0]}.`}
              </p>
            ))}
          </Section>

          <Section title="Game log" right={<Updated at={games.data?.lastUpdated} />}>
            <Status {...games} />
            {games.data && (
              <>
                <p className="text-sm text-slate-400">{games.data.season} {typeLabel}, newest first</p>
                <GameLog games={games.data.games} page={logPage} onPage={setLogPage} />
              </>
            )}
          </Section>

          {isCurrent && (
            <Section title="Rating trends">
              {trend && <Status {...trend} />}
              {trend?.data && (
                <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
                  <RatingTrends games={trend.data.games} />
                </div>
              )}
            </Section>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
